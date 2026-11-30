import { requireUser } from "@/server/auth";
import { db } from "@/server/db";
import { endpoint } from "@/server/http";

export const GET = endpoint(async ()=>{
  await requireUser("ADMIN");
  const applications = await db.user.findMany({
    where:{role:"FARMER",kycStatus:"PENDING",kycSubmittedAt:{not:null}},
    select:{id:true,name:true,village:true,district:true,landParcelId:true,kycSubmittedAt:true,kycReviewNote:true},
    orderBy:{kycSubmittedAt:"asc"},
  });
  return {applications};
});
