import { randomUUID } from "node:crypto";
import type { OrderType, Prisma, ProduceListing } from "@prisma/client";
import { ApiError } from "./auth";
import { split } from "./pricing";
import { notifyOrder } from "./notifications";

export type OrderLine = {listingId?:string;cropName:string;quantityKg:number;farm:number;transit:number;platform:number;retailComparePricePerKg?:number|null};
type Party = {id:string;district:string};
const code = (prefix:string) => prefix+"-"+randomUUID().slice(0,8).toUpperCase();

export function stockFor(kg:number) {
  return kg===0?"SOLD_OUT":kg<20?"LOW_STOCK":"IN_STOCK";
}
export function listingLine(listing:ProduceListing,quantityKg:number,transit=listing.logisticsFeePerKg):OrderLine {
  return {listingId:listing.id,cropName:listing.cropName,quantityKg,farm:listing.farmerPricePerKg,transit,platform:listing.platformFeePerKg,retailComparePricePerKg:listing.retailComparePricePerKg};
}
export async function reserveStock(tx:Prisma.TransactionClient,listing:ProduceListing,quantity:number) {
  if (listing.status==="SOLD_OUT" || listing.availableKg<quantity) throw new ApiError(409,listing.cropName+" has insufficient stock");
  const remaining = listing.availableKg-quantity;
  const updated = await tx.produceListing.updateMany({where:{id:listing.id,availableKg:listing.availableKg,status:listing.status},data:{availableKg:remaining,status:stockFor(remaining)}});
  if (!updated.count) throw new ApiError(409,"Stock changed. Refresh and try again.");
}
export async function createOrder(tx:Prisma.TransactionClient,input:{buyer:Party;farmer:Party;lines:OrderLine[];type:OrderType;address:string;groupPoolId?:string;pickupAfter?:Date;basketDispatchId?:string;scheduledFor?:Date;bulkLotId?:string}) {
  const {farmer,buyer,lines,type,address} = input;
  const kg = lines.reduce((sum,line)=>sum+line.quantityKg,0);
  const totals = lines.reduce((sum,line)=>{
    const amounts = split(line.farm,line.transit,line.platform,line.quantityKg);
    return {
      totalAmount:sum.totalAmount+amounts.totalAmount,
      farmerPayoutAmount:sum.farmerPayoutAmount+amounts.farmerPayoutAmount,
      logisticsAmount:sum.logisticsAmount+amounts.logisticsAmount,
      platformFeeAmount:sum.platformFeeAmount+amounts.platformFeeAmount,
    };
  },{totalAmount:0,farmerPayoutAmount:0,logisticsAmount:0,platformFeeAmount:0});
  const route = {originDistrict:farmer.district,destinationDistrict:buyer.district};
  // A group pool reserves its own run so pickup cannot precede the cutoff.
  const existing = await tx.logisticsRun.findFirst({
    where:{...route,status:"ASSIGNED",groupPoolId:input.groupPoolId??null,scheduledFor:input.scheduledFor??null},
    orderBy:{pickupTime:"asc"}
  });
  const driver = existing ? null : await tx.user.findFirst({where:{role:"LOGISTICS",district:{in:[farmer.district,buyer.district]}},orderBy:{createdAt:"asc"}})
    ?? (existing ? null : await tx.user.findFirst({where:{role:"LOGISTICS"},orderBy:{createdAt:"asc"}}));
  const run = existing
    ? await tx.logisticsRun.update({where:{id:existing.id,status:"ASSIGNED"},data:{totalWeightKg:{increment:kg}}})
    : await tx.logisticsRun.create({data:{...route,driverId:driver?.id,groupPoolId:input.groupPoolId,runCode:code("RUN"),originCluster:farmer.district+" Cluster",destinationHub:buyer.district+" Hub",batchQrCode:code("BATCH"),scheduledFor:input.scheduledFor,pickupTime:input.pickupAfter??new Date(Date.now()+6*3600000),totalWeightKg:kg}});
  const order = await tx.order.create({data:{
    ...totals,orderCode:code("UZH-"+new Date().getFullYear()),
    buyerId:buyer.id,farmerId:farmer.id,orderType:type,deliveryAddress:address,logisticsRunId:run.id,basketDispatchId:input.basketDispatchId,bulkLotId:input.bulkLotId,
    items:{create:lines.map(line=>({listingId:line.listingId,cropName:line.cropName,quantityKg:line.quantityKg,unitPrice:line.farm+line.transit+line.platform,retailComparePricePerKg:line.retailComparePricePerKg}))},
    escrow:{create:{buyerId:buyer.id,farmerId:farmer.id,totalHeldAmount:totals.totalAmount,farmerNetAmount:totals.farmerPayoutAmount,logisticsNetAmount:totals.logisticsAmount,upiReference:code("UPI-UZH")}},
  },include:{items:true,escrow:true,logisticsRun:{select:{runCode:true,batchQrCode:true}}}});
  await notifyOrder(tx,order);
  return order;
}
