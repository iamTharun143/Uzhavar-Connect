import { lotMessageSchema } from "@/lib/phase-two";
import { ApiError,requireUser,type Viewer } from "@/server/auth";
import { db } from "@/server/db";
import { endpoint,payload } from "@/server/http";
import { notify } from "@/server/notifications";
import type { Prisma } from "@prisma/client";

async function lotFor(tx:Pick<Prisma.TransactionClient,"bulkLot">,user:Viewer,id:string) {
  const lot = await tx.bulkLot.findFirst({where:{id,...(user.role==="FARMER"?{farmerId:user.id}:{OR:[{status:"OPEN",expiresAt:{gt:new Date()}},{highestBidderId:user.id},{messages:{some:{buyerId:user.id}}}]})},
    select:{id:true,farmerId:true,cropName:true,tamilName:true},
  });
  if (!lot) throw new ApiError(404,"Lot not found");
  return lot;
}
const include = {sender:{select:{name:true}},buyer:{select:{name:true}}} as const;
export const GET = endpoint<{id:string}>(async (_req,{id})=>{
  const user = await requireUser("FARMER","B2B_BUYER");
  await lotFor(db,user,id);
  const rows = await db.lotMessage.findMany({where:{lotId:id,buyerId:user.role==="B2B_BUYER"?user.id:undefined},include,orderBy:[{createdAt:"desc"},{id:"desc"}],take:100});
  return {viewerId:user.id,messages:rows.reverse()};
});
export const POST = endpoint<{id:string}>(async (req,{id})=>{
  const user = await requireUser("FARMER","B2B_BUYER");
  const input = await payload(req,lotMessageSchema);
  return db.$transaction(async tx=>{
    const lot = await lotFor(tx,user,id);
    const buyerId = user.role==="B2B_BUYER"?user.id:input.buyerId;
    if (!buyerId || (user.role==="FARMER" && !(await tx.lotMessage.findFirst({where:{lotId:id,buyerId},select:{id:true}})))) {
      throw new ApiError(404,"Select an existing inquiry");
    }
    const result = await tx.lotMessage.create({data:{lotId:id,senderId:user.id,buyerId,message:input.message},include});
    await notify(tx,user.role==="FARMER"?buyerId:lot.farmerId,["New lot message","புதிய மொத்தச் செய்தி"],[lot.cropName,lot.tamilName],undefined,user.role==="FARMER"?"SMS":"WHATSAPP");
    return result;
  });
});
