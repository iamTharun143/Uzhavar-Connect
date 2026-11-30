"use client";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck,ShieldAlert } from "lucide-react";
import { useState } from "react";
import { kycApplySchema } from "@/lib/phase-two";
import { upgrade } from "@/lib/phase-two-api";
import type { Profile } from "@/lib/api-client";
import { field,Message,Modal,readForm,useLocale,useWrite } from "../shared";

export function useFarmerKyc(initial:Profile) {
  const query = useQuery({queryKey:["farmer-kyc"],queryFn:upgrade.kyc,initialData:{user:initial}});
  return query.data.user;
}
export function VerificationBanner({user}:{user:Profile}) {
  const {t} = useLocale();
  const [open,setOpen] = useState(false);
  const [error,setError] = useState("");
  const apply = useWrite(upgrade.apply,()=>setOpen(false));
  if (user.kycStatus==="VERIFIED") return null;
  const waiting = user.kycStatus==="PENDING" && !!user.kycSubmittedAt;
  const rejected = user.kycStatus==="REJECTED";
  return <>
    <section className={"panel verification-banner "+(rejected?"rescue":"")} aria-label={t("Farmer verification","விவசாயி சரிபார்ப்பு")}>
      {rejected?<ShieldAlert size={22}/>:<BadgeCheck size={22}/>}
      <div><strong>{rejected?t("Verification declined","சரிபார்ப்பு நிராகரிக்கப்பட்டது"):waiting?t("Verification pending","சரிபார்ப்பு நிலுவையில்"):t("Verification required","சரிபார்ப்பு தேவை")}</strong><p className="muted">{rejected?user.kycReviewNote:t("Verified farmers can publish","சரிபார்க்கப்பட்ட விவசாயிகள் பதிவிடலாம்")}</p></div>
      {!waiting&&<button className="button secondary compact" onClick={()=>setOpen(true)}>{t("Submit land details","நில விவரங்களைச் சமர்ப்பி")}</button>}
    </section>
    {open&&<Modal title={t("Verify your farm","பண்ணையைச் சரிபார்")} onClose={()=>setOpen(false)}>
      <form className="form-stack" onSubmit={event=>readForm(event,kycApplySchema,data=>({landParcelId:field(data,"parcel"),village:field(data,"village")}),value=>apply.mutate(value),setError)}>
        <label>{t("Patta / Chitta reference","பட்டா / சிட்டா எண்")}<input name="parcel" required maxLength={80} defaultValue={user.landParcelId??""}/></label>
        <label>{t("Farm village","பண்ணை கிராமம்")}<input name="village" required maxLength={80} defaultValue={user.village??""}/></label>
        <Message error={error||apply.error}/><button className="button primary" disabled={apply.isPending}>{t("Submit for review","மதிப்பாய்வுக்கு அனுப்பு")}</button>
      </form>
    </Modal>}
  </>;
}
