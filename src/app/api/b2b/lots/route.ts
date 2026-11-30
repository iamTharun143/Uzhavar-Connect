import { bulkSchema } from "@/lib/schemas";
import { requireUser,requireVerifiedFarmer } from "@/server/auth";
import { db } from "@/server/db";
import { endpoint,payload } from "@/server/http";
export const GET = endpoint(async ()=>{
  const user = await requireUser("FARMER","B2B_BUYER");
  return {lots:await db.bulkLot.findMany({where:{
    ...(user.role==="FARMER"?{farmerId:user.id}:{OR:[{status:"OPEN",expiresAt:{gt:new Date()},farmer:{kycStatus:"VERIFIED"}},{highestBidderId:user.id},{messages:{some:{buyerId:user.id}}}]}),
  },include:{farmer:{select:{name:true,village:true,district:true,verified:true}},bids:{select:{id:true,bidPricePerKg:true,createdAt:true},orderBy:{createdAt:"desc"}}},orderBy:{expiresAt:"asc"}})};
});
export const POST = endpoint(async req=>{
  const user = await requireVerifiedFarmer();
  const input = await payload(req,bulkSchema);
  return db.bulkLot.create({data:{...input,farmerId:user.id,expiresAt:new Date(input.expiresAt),harvestedAt:new Date(input.harvestedAt)}});
});
