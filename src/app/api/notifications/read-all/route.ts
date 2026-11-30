import { requireUser } from "@/server/auth";
import { db } from "@/server/db";
import { endpoint } from "@/server/http";

export const PATCH = endpoint(async ()=>{
  const user = await requireUser();
  return db.notificationLog.updateMany({where:{userId:user.id,read:false},data:{read:true}});
});
