import { kycReviewSchema } from "@/lib/phase-two";
import { ApiError,requireUser } from "@/server/auth";
import { db } from "@/server/db";
import { endpoint,payload } from "@/server/http";
import { notify } from "@/server/notifications";

export const PATCH = endpoint<{userId:string}>(async (req,{userId})=>{
  await requireUser("ADMIN");
  const {status,reason} = await payload(req,kycReviewSchema);
  return db.$transaction(async tx=>{
    const changed = await tx.user.updateMany({where:{id:userId,role:"FARMER",kycStatus:"PENDING",kycSubmittedAt:{not:null}},data:{
      kycStatus:status,verified:status==="VERIFIED",kycReviewedAt:new Date(),kycReviewNote:reason,
    }});
    if (!changed.count) throw new ApiError(409,"There is no pending application to review");
    const approved = status==="VERIFIED";
    await notify(tx,userId,approved?["Farm verified","பண்ணை சரிபார்க்கப்பட்டது"]:["Verification declined","சரிபார்ப்பு நிராகரிக்கப்பட்டது"],
      approved?["You can publish produce and bulk lots.","விளைபொருட்களையும் மொத்தத் தொகுதிகளையும் பதிவிடலாம்."]:
        ["Open your farm workspace for the review details.","மதிப்பாய்வு விவரங்களுக்கு பண்ணைப் பணியிடத்தைத் திறக்கவும்."],undefined,"SMS");
    return {id:userId,kycStatus:status};
  });
});
