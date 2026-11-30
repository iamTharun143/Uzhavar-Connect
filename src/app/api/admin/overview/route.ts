import { requireUser } from "@/server/auth";
import { db } from "@/server/db";
import { endpoint } from "@/server/http";
import { middleman } from "@/server/pricing";

export const GET = endpoint(async ()=>{
  await requireUser("ADMIN");
  const [verifiedFarmers,pendingKyc,openDisputes,active,settled] = await Promise.all([
    db.user.count({where:{role:"FARMER",kycStatus:"VERIFIED"}}),
    db.user.count({where:{role:"FARMER",kycStatus:"PENDING",kycSubmittedAt:{not:null}}}),
    db.dispute.count({where:{status:"OPEN"}}),
    db.escrowTransaction.aggregate({where:{status:{in:["HELD","DISPUTED"]}},_sum:{totalHeldAmount:true}}),
    db.escrowTransaction.findMany({
      where:{status:{in:["RELEASED","REFUNDED"]}},orderBy:{releasedAt:"desc"},select:{
        status:true,farmerNetAmount:true,farmerPaidAmount:true,refundedAmount:true,totalHeldAmount:true,releasedAt:true,upiReference:true,
        farmer:{select:{name:true}},order:{select:{orderCode:true,items:{select:{retailComparePricePerKg:true,quantityKg:true}}}},
      },
    }),
  ]);
  let savedMargin = 0,farm = 0,paid = 0;
  for (const row of settled) {
    const payout = row.farmerPaidAmount??row.farmerNetAmount;
    farm+=payout;
    paid+=row.totalHeldAmount-row.refundedAmount;
    const measured = row.order.items.every(item=>item.retailComparePricePerKg!=null);
    if (measured && row.status==="RELEASED") savedMargin+=Math.max(0,payout-row.order.items.reduce((sum,item)=>sum+middleman(item.retailComparePricePerKg!,item.quantityKg),0));
  }
  return {verifiedFarmers,pendingKyc,openDisputes,savedMargin,activeEscrow:active._sum.totalHeldAmount??0,
    payoutRatio:paid?Math.round(farm/paid*100):0,audit:settled.slice(0,40).map(row=>({
      orderCode:row.order.orderCode,farmer:row.farmer.name,payout:row.farmerPaidAmount??row.farmerNetAmount,
      refund:row.refundedAmount,reference:row.upiReference,releasedAt:row.releasedAt,status:row.status,
    }))};
});
