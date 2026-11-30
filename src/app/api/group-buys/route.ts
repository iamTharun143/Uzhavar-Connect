import { requireUser } from "@/server/auth";
import { db } from "@/server/db";
import { endpoint } from "@/server/http";
export const GET = endpoint(async ()=>{
  const user = await requireUser("CONSUMER");
  return {pools:await db.groupBuyPool.findMany({where:{city:user.district,status:{in:["OPEN","TARGET_MET"]},cutoffAt:{gt:new Date()},listing:{farmer:{kycStatus:"VERIFIED"}}},include:{listing:{include:{farmer:{select:{name:true,verified:true}}}}},orderBy:{cutoffAt:"asc"}})};
});
