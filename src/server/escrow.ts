import type { LedgerType, Prisma } from "@prisma/client";
import type { z } from "zod";
import type { disputeSchema,resolveSchema } from "@/lib/phase-two";
import { inr } from "@/lib/format";
import { ApiError,type Viewer } from "./auth";
import { db } from "./db";
import { notify } from "./notifications";
import { asPhotoUrl,normalizePhoto,photoBytes } from "./quality";

export async function creditWallet(tx:Prisma.TransactionClient,entry:{userId:string;orderId:string;amount:number;type:LedgerType;note:string}) {
  if (entry.amount===0) return;
  await tx.walletLedger.create({data:entry});
  await tx.user.update({where:{id:entry.userId},data:{walletBalance:{increment:entry.amount}}});
}

export async function raiseDispute(user:Viewer,orderId:string,input:z.infer<typeof disputeSchema>) {
  const photoUrl = input.photoUrl ? asPhotoUrl(await normalizePhoto(photoBytes(input.photoUrl))) : undefined;
  return db.$transaction(async tx=>{
    const order = await tx.order.findFirst({where:{id:orderId,buyerId:user.id},include:{escrow:true,dispute:{select:{id:true}}}});
    if (!order) throw new ApiError(404,"Order not found");
    if (order.dispute || !order.escrow || order.escrow.status!=="HELD") throw new ApiError(409,"Only orders with held escrow can be disputed");
    await tx.escrowTransaction.update({where:{id:order.escrow.id,status:"HELD"},data:{status:"DISPUTED"}});
    const dispute = await tx.dispute.create({data:{orderId,raisedById:user.id,reason:input.reason,evidenceNote:input.evidenceNote,photoUrl},select:{id:true,status:true,createdAt:true}});
    const admins = await tx.user.findMany({where:{role:"ADMIN"},select:{id:true}});
    for (const recipient of [{id:order.farmerId},...admins]) {
      await notify(tx,recipient.id,["Escrow frozen","பிணைத் தொகை முடக்கம்"],
        [order.orderCode+" · Issue under review",order.orderCode+" · புகார் பரிசீலனையில்"],order.id,recipient.id===order.farmerId?"WHATSAPP":undefined);
    }
    return dispute;
  });
}

export function resolveDispute(adminId:string,id:string,input:z.infer<typeof resolveSchema>) {
  return db.$transaction(async tx=>{
    const dispute = await tx.dispute.findUnique({where:{id},include:{order:{include:{escrow:true}}}});
    if (!dispute) throw new ApiError(404,"Dispute not found");
    const {order} = dispute;
    const escrow = order.escrow;
    if (dispute.status!=="OPEN" || !escrow || escrow.status!=="DISPUTED") throw new ApiError(409,"Dispute is already settled");
    const refund = input.status==="RESOLVED_REFUND"?escrow.totalHeldAmount:input.status==="RESOLVED_PARTIAL"?input.refundAmount??0:0;
    if (input.status==="RESOLVED_PARTIAL" && (refund<=0 || refund>=escrow.totalHeldAmount)) {
      throw new ApiError(422,"Enter a refund greater than zero and less than the held amount");
    }
    const payout = escrow.totalHeldAmount-refund;
    const resolvedAt = new Date();
    const result = await tx.dispute.update({where:{id,status:"OPEN"},data:{
      status:input.status,resolutionNote:input.resolutionNote,refundAmount:refund,resolvedById:adminId,resolvedAt,
    },select:{id:true,status:true,refundAmount:true,resolvedAt:true}});
    await tx.escrowTransaction.update({where:{id:escrow.id,status:"DISPUTED"},data:{
      status:payout?"RELEASED":"REFUNDED",releasedAt:resolvedAt,farmerPaidAmount:payout,logisticsPaidAmount:0,refundedAmount:refund,
    }});
    await creditWallet(tx,{userId:order.farmerId,orderId:order.id,amount:payout,type:"ESCROW_RELEASE",note:escrow.upiReference});
    await creditWallet(tx,{userId:order.buyerId,orderId:order.id,amount:refund,type:"DISPUTE_REFUND",note:escrow.upiReference});
    await notify(tx,order.farmerId,["Dispute resolved","புகார் தீர்க்கப்பட்டது"],
      [order.orderCode+" · "+inr(payout)+" credited",order.orderCode+" · "+inr(payout)+" வரவு"],order.id,"WHATSAPP");
    await notify(tx,order.buyerId,["Dispute resolved","புகார் தீர்க்கப்பட்டது"],
      [order.orderCode+" · "+inr(refund)+" refunded",order.orderCode+" · "+inr(refund)+" திருப்பம்"],order.id,"SMS");
    return {...result,farmerPaidAmount:payout};
  });
}
