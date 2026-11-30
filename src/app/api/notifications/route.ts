import { requireUser } from "@/server/auth";
import { db } from "@/server/db";
import { endpoint } from "@/server/http";

export const GET = endpoint(async ()=>{
  const user = await requireUser();
  const [unread,alerts,dispatches] = await Promise.all([
    db.notificationLog.count({where:{userId:user.id,channel:"IN_APP",read:false}}),
    db.notificationLog.findMany({where:{userId:user.id,channel:"IN_APP"},orderBy:{createdAt:"desc"},take:60}),
    db.notificationLog.findMany({where:{userId:user.id,channel:{not:"IN_APP"}},orderBy:{createdAt:"desc"},take:60}),
  ]);
  return {unread,alerts,dispatches};
});
