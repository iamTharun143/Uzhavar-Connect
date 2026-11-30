import { requireUser } from "@/server/auth";
import { db } from "@/server/db";
import { endpoint } from "@/server/http";
export const GET = endpoint(async ()=>{
  const user = await requireUser("LOGISTICS");
  const [runs,ledger] = await Promise.all([
    db.logisticsRun.findMany({where:{OR:[{driverId:user.id},{driverId:null,status:"ASSIGNED"}]},include:{orders:{select:{id:true,orderCode:true,deliveryAddress:true,status:true,items:true,farmer:{select:{name:true,village:true}}}}},orderBy:[{status:"asc"},{pickupTime:"asc"}]}),
    db.walletLedger.findMany({where:{userId:user.id},orderBy:{createdAt:"desc"},take:50}),
  ]);
  return {runs,ledger,walletBalance:user.walletBalance};
});
