import { subscriptionPatchSchema } from "@/lib/phase-two";
import { ApiError,requireUser } from "@/server/auth";
import { db } from "@/server/db";
import { endpoint,payload } from "@/server/http";
import { nextBasketDate } from "@/server/subscriptions";

export const PATCH = endpoint<{id:string}>(async (req,{id})=>{
  const user = await requireUser("CONSUMER");
  const input = await payload(req,subscriptionPatchSchema);
  return db.$transaction(async tx=>{
    const sub = await tx.basketSubscription.findFirst({where:{id,buyerId:user.id}});
    if (!sub) throw new ApiError(404,"Subscription not found");
    const reschedule = (input.deliveryDay && input.deliveryDay!==sub.deliveryDay) || (input.status==="ACTIVE" && sub.status==="PAUSED");
    const last = reschedule ? await tx.basketDispatch.findFirst({where:{subscriptionId:id},orderBy:{scheduledFor:"desc"},select:{scheduledFor:true}}) : null;
    const from = new Date(Math.max(Date.now(),last?.scheduledFor.getTime()??0));
    return tx.basketSubscription.update({where:{id,buyerId:user.id},data:{...input,nextDeliveryAt:reschedule?nextBasketDate(input.deliveryDay??sub.deliveryDay,from):undefined}});
  });
});
