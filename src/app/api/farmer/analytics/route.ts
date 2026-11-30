import { requireUser } from "@/server/auth";
import { db } from "@/server/db";
import { endpoint } from "@/server/http";
import { middleman } from "@/server/pricing";
export const GET = endpoint(async ()=>{
  const user = await requireUser("FARMER");
  const [orders,stock,ledger] = await Promise.all([
    db.order.findMany({where:{farmerId:user.id},include:{items:true,escrow:true}}),
    db.produceListing.aggregate({where:{farmerId:user.id,status:{not:"SOLD_OUT"}},_sum:{availableKg:true}}),
    db.walletLedger.findMany({where:{userId:user.id},include:{order:{select:{orderCode:true}}},orderBy:{createdAt:"desc"},take:50}),
  ]);
  const dayKey = (date:Date) => new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(date);
  const series = Array.from({length:7},(_,index)=>({day:dayKey(new Date(Date.now()-(6-index)*86400000)),direct:0,middleman:0}));
  let directEarnings = 0;
  let middlemanEarnings = 0;
  let escrowHeld = 0;
  for (const order of orders) {
    if (order.escrow?.status==="HELD" || order.escrow?.status==="DISPUTED") escrowHeld += order.farmerPayoutAmount;
    if (order.escrow?.status!=="RELEASED") continue;
    const comparison = order.items.reduce((sum,item)=>sum+middleman(item.retailComparePricePerKg??item.unitPrice,item.quantityKg),0);
    const payout = order.escrow.farmerPaidAmount??order.farmerPayoutAmount;
    directEarnings += payout;
    middlemanEarnings += comparison;
    const day = series.find(point=>point.day===dayKey(order.escrow?.releasedAt??order.createdAt));
    if (day) {
      day.direct += payout;
      day.middleman += comparison;
    }
  }
  return {directEarnings,middlemanEarnings,extraEarnings:directEarnings-middlemanEarnings,escrowHeld,liveStock:stock._sum.availableKg??0,walletBalance:user.walletBalance,series,ledger};
});
