import type { z } from "zod";
import type { acceptSchema, bidSchema, checkoutSchema, joinSchema, runSchema } from "@/lib/schemas";
import { ApiError, type Viewer } from "./auth";
import { db } from "./db";
import { createOrder, listingLine, reserveStock, type OrderLine } from "./orders";
import { fees } from "./pricing";
import { notify } from "./notifications";
import { creditWallet } from "./escrow";
import { inr } from "@/lib/format";

export const orderInclude = {
  items:true,
  escrow:{select:{status:true,releasedAt:true,upiReference:true,farmerPaidAmount:true,logisticsPaidAmount:true,refundedAmount:true}},
  logisticsRun:{select:{runCode:true,batchQrCode:true,status:true,originCluster:true,destinationHub:true,pickupTime:true,pickedUpAt:true,deliveredAt:true}},
  farmer:{select:{name:true,village:true,district:true,kycStatus:true}},
  buyer:{select:{name:true,district:true}},
  dispute:{select:{status:true,reason:true,resolutionNote:true,refundAmount:true}},
} as const;

export function checkout(user:Viewer,input:z.infer<typeof checkoutSchema>) {
  return db.$transaction(async tx=>{
    const groups = new Map<string,{farmer:{id:string;district:string};lines:OrderLine[]}>();
    for (const item of input.items) {
      const listing = await tx.produceListing.findUnique({where:{id:item.listingId,farmer:{kycStatus:"VERIFIED"}},include:{farmer:{select:{id:true,district:true}}}});
      if (!listing) throw new ApiError(404,"Crop listing was removed");
      await reserveStock(tx,listing,item.quantityKg);
      const group = groups.get(listing.farmerId) ?? {farmer:listing.farmer,lines:[]};
      group.lines.push(listingLine(listing,item.quantityKg));
      groups.set(listing.farmerId,group);
    }
    const orders = [];
    for (const group of groups.values()) {
      orders.push(await createOrder(tx,{...group,buyer:user,type:input.weeklyBasket?"WEEKLY_BASKET":"DIRECT",address:input.deliveryAddress}));
    }
    return {orders};
  },{timeout:15000});
}
export function joinPool(user:Viewer,id:string,input:z.infer<typeof joinSchema>) {
  return db.$transaction(async tx=>{
    const pool = await tx.groupBuyPool.findUnique({where:{id,listing:{farmer:{kycStatus:"VERIFIED"}}},include:{listing:true}});
    if (!pool) throw new ApiError(404,"Pool not found");
    if (pool.city !== user.district) throw new ApiError(403,"Choose a pool in your district");
    if (pool.status!=="OPEN" || pool.cutoffAt<=new Date()) throw new ApiError(409,"This pool is closed");
    const currentKg = pool.currentKg+input.quantityKg;
    if (currentKg>pool.targetKg) throw new ApiError(409,"Quantity exceeds the remaining pool capacity");
    await reserveStock(tx,pool.listing,input.quantityKg);
    const updated = await tx.groupBuyPool.update({where:{id,status:"OPEN",currentKg:pool.currentKg},data:{currentKg,status:currentKg===pool.targetKg?"TARGET_MET":"OPEN"}});
    const order = await createOrder(tx,{buyer:user,farmer:{id:pool.listing.farmerId,district:pool.listing.district},type:"GROUP_BUY",address:input.deliveryAddress,
      lines:[listingLine(pool.listing,input.quantityKg,pool.discountedLogisticsPerKg)],pickupAfter:pool.cutoffAt,groupPoolId:pool.id});
    await tx.groupBuyContribution.create({data:{poolId:id,buyerId:user.id,quantityKg:input.quantityKg,totalAmount:order.totalAmount,orderId:order.id}});
    return {pool:updated,order};
  });
}
export function bidOnLot(user:Viewer,id:string,input:z.infer<typeof bidSchema>) {
  return db.$transaction(async tx=>{
    const lot = await tx.bulkLot.findUnique({where:{id,farmer:{kycStatus:"VERIFIED"}}});
    if (!lot) throw new ApiError(404,"Bulk lot not found");
    if (lot.status!=="OPEN" || lot.expiresAt<=new Date() || lot.isSurplusRescue) throw new ApiError(409,"This lot is unavailable for bidding");
    if (input.bidPricePerKg<lot.floorPricePerKg || input.bidPricePerKg<=(lot.currentHighestBidPerKg??0)) {
      throw new ApiError(409,"Bid at or above the floor and above the current bid");
    }
    const next = await tx.bulkLot.update({where:{id,status:"OPEN",currentHighestBidPerKg:lot.currentHighestBidPerKg},data:{currentHighestBidPerKg:input.bidPricePerKg,highestBidderId:user.id}});
    await tx.bulkBid.create({data:{lotId:id,buyerId:user.id,bidPricePerKg:input.bidPricePerKg,deliveryAddress:input.deliveryAddress}});
    const bidPrice = inr(input.bidPricePerKg);
    await notify(tx,lot.farmerId,["New bulk bid","புதிய மொத்த ஏலம்"],[lot.cropName+" · "+bidPrice+"/kg",lot.tamilName+" · "+bidPrice+"/கிலோ"],undefined,"WHATSAPP");
    return next;
  });
}
export function acceptLot(user:Viewer,id:string,input:z.infer<typeof acceptSchema>) {
  return db.$transaction(async tx=>{
    const lot = await tx.bulkLot.findUnique({where:{id,farmer:{kycStatus:"VERIFIED"}},include:{farmer:{select:{id:true,district:true}},highestBidder:{select:{id:true,district:true,village:true}}}});
    if (!lot) throw new ApiError(404,"Bulk lot not found");
    const rescue = user.role==="B2B_BUYER" && lot.isSurplusRescue;
    if (!rescue && (user.role!=="FARMER" || user.id!==lot.farmerId)) throw new ApiError(403,"Only the listing farmer can accept a bid");
    if (lot.status!=="OPEN" || lot.expiresAt<=new Date()) throw new ApiError(409,"This lot is no longer open");
    const buyer = rescue ? user : lot.highestBidder;
    const perKg = rescue ? lot.floorPricePerKg : lot.currentHighestBidPerKg;
    if (!buyer || !perKg) throw new ApiError(409,"The lot has no eligible bid");
    if (rescue && !input.deliveryAddress) throw new ApiError(400,"Enter a delivery address");
    const bid = rescue ? null : await tx.bulkBid.findFirst({where:{lotId:id,buyerId:buyer.id,bidPricePerKg:perKg},select:{deliveryAddress:true}});
    const comparisons = await tx.mandiBenchmark.findMany({where:{cropName:lot.cropName},orderBy:{updatedAt:"desc"},select:{district:true,cityRetailRatePerKg:true}});
    const retailComparePricePerKg = (comparisons.find(rate=>rate.district===lot.farmer.district)??comparisons[0])?.cityRetailRatePerKg;
    const next = await tx.bulkLot.update({where:{id,status:"OPEN",currentHighestBidPerKg:lot.currentHighestBidPerKg},data:{status:"ACCEPTED",highestBidderId:buyer.id}});
    const deliveryAddress = (rescue?input.deliveryAddress:bid?.deliveryAddress)??[buyer.village,buyer.district].filter(Boolean).join(", ");
    const order = await createOrder(tx,{buyer,farmer:lot.farmer,type:rescue?"SURPLUS_RESCUE":"B2B_BID",address:deliveryAddress,bulkLotId:lot.id,
      lines:[{cropName:lot.cropName,quantityKg:lot.quantityKg,farm:perKg,transit:fees.logisticsFeePerKg,platform:fees.platformFeePerKg,retailComparePricePerKg}]});
    if (!rescue) await notify(tx,buyer.id,["Bulk bid accepted","மொத்த ஏலம் ஏற்கப்பட்டது"],[order.orderCode+" · "+inr(perKg)+"/kg",order.orderCode+" · "+inr(perKg)+"/கிலோ"],order.id,"SMS");
    return {lot:next,order};
  });
}
export function advanceRun(user:Viewer,id:string,input:z.infer<typeof runSchema>) {
  return db.$transaction(async tx=>{
    const run = await tx.logisticsRun.findUnique({where:{id},include:{orders:{include:{escrow:true,contribution:{select:{poolId:true,pool:{select:{cutoffAt:true,status:true}}}}}}}});
    if (!run || (run.driverId && run.driverId!==user.id)) throw new ApiError(404,"Run not found");
    if (input.batchQrCode !== run.batchQrCode) throw new ApiError(422,"The batch code does not match");
    if (run.status===input.status) return {...run,farmerPaidAmount:0,releasedOrders:0};
    const required = input.status==="PICKED_UP"?"ASSIGNED":"PICKED_UP";
    if (run.status!==required || (input.status==="DELIVERED" && run.driverId!==user.id)) throw new ApiError(409,"Complete the preceding run step first");
    if (input.status==="PICKED_UP" && run.orders.some(order=>order.contribution?.pool.status==="OPEN" && order.contribution.pool.cutoffAt>new Date())) {
      throw new ApiError(409,"Pickup opens when the pool reaches its target or cutoff");
    }
    if (input.status==="PICKED_UP" && run.scheduledFor && run.scheduledFor>new Date()) throw new ApiError(409,"This basket run is scheduled for later");
    const now = new Date();
    const next = await tx.logisticsRun.update({where:{id,status:required,driverId:run.driverId},data:{
      status:input.status,driverId:user.id,...(input.status==="PICKED_UP"?{pickedUpAt:now}:{deliveredAt:now}),
    }});
    await tx.order.updateMany({where:{logisticsRunId:id},data:{status:input.status==="PICKED_UP"?"IN_TRANSIT":"DELIVERED"}});
    if (input.status==="PICKED_UP") {
      const poolIds = run.orders.flatMap(order=>order.contribution?[order.contribution.poolId]:[]);
      await tx.groupBuyPool.updateMany({where:{id:{in:poolIds}},data:{status:"DISPATCHED"}});
      for (const order of run.orders) {
        const body:[string,string] = [order.orderCode+" · "+run.runCode,order.orderCode+" · "+run.runCode];
        await notify(tx,order.farmerId,["Harvest picked up","அறுவடை பெறப்பட்டது"],body,order.id,"SMS");
        await notify(tx,order.buyerId,["Order picked up","ஆர்டர் பெறப்பட்டது"],body,order.id);
      }
      return {...next,farmerPaidAmount:0,releasedOrders:0};
    }
    let farmerPaidAmount=0;
    let releasedOrders=0;
    for (const order of run.orders) {
      const escrow = order.escrow;
      await notify(tx,order.buyerId,["Order delivered","ஆர்டர் வழங்கப்பட்டது"],[order.orderCode,order.orderCode],order.id);
      if (!escrow || escrow.status!=="HELD") {
        await notify(tx,order.farmerId,["Order delivered","ஆர்டர் வழங்கப்பட்டது"],[order.orderCode,order.orderCode],order.id);
        continue;
      }
      await tx.escrowTransaction.update({where:{id:escrow.id,status:"HELD"},data:{status:"RELEASED",releasedAt:now,farmerPaidAmount:escrow.farmerNetAmount,logisticsPaidAmount:escrow.logisticsNetAmount}});
      const payouts = [
        {userId:escrow.farmerId,amount:escrow.farmerNetAmount,type:"ESCROW_RELEASE" as const},
        {userId:user.id,amount:escrow.logisticsNetAmount,type:"LOGISTICS_PAYOUT" as const},
      ];
      for (const payout of payouts) {
        await creditWallet(tx,{...payout,orderId:order.id,note:escrow.upiReference});
      }
      const amount = inr(escrow.farmerNetAmount);
      farmerPaidAmount+=escrow.farmerNetAmount;
      releasedOrders++;
      await notify(tx,order.farmerId,["Farm payout credited","விவசாயி வரவு"],[order.orderCode+" · "+amount+" credited",order.orderCode+" · "+amount+" வரவு"],order.id,"WHATSAPP");
    }
    return {...next,farmerPaidAmount,releasedOrders};
  },{timeout:15000});
}
