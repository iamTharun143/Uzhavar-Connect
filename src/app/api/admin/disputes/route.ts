import { requireUser } from "@/server/auth";
import { db } from "@/server/db";
import { endpoint } from "@/server/http";

export const GET = endpoint(async ()=>{
  await requireUser("ADMIN");
  const disputes = await db.dispute.findMany({where:{status:"OPEN"},orderBy:{createdAt:"asc"},select:{
    id:true,reason:true,evidenceNote:true,photoUrl:true,createdAt:true,raisedBy:{select:{name:true}},
    order:{select:{orderCode:true,escrow:{select:{totalHeldAmount:true}},farmer:{select:{name:true}}}},
  }});
  return {disputes};
});
