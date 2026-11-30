import type { NotificationChannel, Prisma } from "@prisma/client";
import { inr } from "@/lib/format";

type Pair = [string,string];
export async function notify(
  tx:Prisma.TransactionClient,userId:string,title:Pair,body:Pair,
  relatedOrderId?:string,channel?:Exclude<NotificationChannel,"IN_APP">,
) {
  const channels:NotificationChannel[] = channel?["IN_APP",channel]:["IN_APP"];
  await tx.notificationLog.createMany({data:channels.map(value=>({
    userId,channel:value,titleEn:title[0],titleTa:title[1],bodyEn:body[0],bodyTa:body[1],relatedOrderId,
  }))});
}
export function notifyOrder(tx:Prisma.TransactionClient,order:{id:string;orderCode:string;farmerId:string;buyerId:string;orderType:string;totalAmount:number}) {
  const label:Pair = order.orderType==="GROUP_BUY"?["Group buy joined","குழு கொள்முதல் பதிவு"]:order.orderType==="WEEKLY_BASKET"?["Weekly basket order","வாராந்திர கூடை ஆர்டர்"]:["New farm order","புதிய பண்ணை ஆர்டர்"];
  const body:Pair = [order.orderCode+" · "+inr(order.totalAmount)+" held",order.orderCode+" · "+inr(order.totalAmount)+" பிணையில்"];
  return Promise.all([
    notify(tx,order.farmerId,label,body,order.id,"WHATSAPP"),
    notify(tx,order.buyerId,["Order confirmed","ஆர்டர் உறுதியானது"],body,order.id),
  ]);
}
