import { checkoutSchema } from "@/lib/schemas";
import { requireUser } from "@/server/auth";
import { db } from "@/server/db";
import { endpoint,payload } from "@/server/http";
import { checkout,orderInclude } from "@/server/trade";
export const GET = endpoint(async ()=>{
  const user = await requireUser("FARMER","CONSUMER","B2B_BUYER");
  const where = user.role==="FARMER"?{farmerId:user.id}:{buyerId:user.id};
  return {orders:await db.order.findMany({where,include:orderInclude,orderBy:{createdAt:"desc"}})};
});
export const POST = endpoint(async req=>{
  const user = await requireUser("CONSUMER","B2B_BUYER");
  return checkout(user,await payload(req,checkoutSchema));
});
