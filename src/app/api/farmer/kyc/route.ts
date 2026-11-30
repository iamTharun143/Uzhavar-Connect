import { kycApplySchema } from "@/lib/phase-two";
import { ApiError,profile,requireUser } from "@/server/auth";
import { db } from "@/server/db";
import { endpoint,payload } from "@/server/http";

export const GET = endpoint(async ()=>({user:await requireUser("FARMER")}));
export const POST = endpoint(async req=>{
  const farmer = await requireUser("FARMER");
  const input = await payload(req,kycApplySchema);
  if (farmer.kycStatus==="VERIFIED" || (farmer.kycStatus==="PENDING" && farmer.kycSubmittedAt)) throw new ApiError(409,"Verification is already on file");
  const user = await db.user.update({where:{id:farmer.id,kycStatus:farmer.kycStatus,kycSubmittedAt:farmer.kycSubmittedAt},data:{
    ...input,kycStatus:"PENDING",kycSubmittedAt:new Date(),kycReviewedAt:null,kycReviewNote:null,
  },select:profile});
  return {user};
});
