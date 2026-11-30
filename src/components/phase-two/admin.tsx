"use client";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck,ClipboardCheck,Scale,ShieldCheck } from "lucide-react";
import { useState } from "react";
import { calendar,humanize,inr } from "@/lib/format";
import { disputeReasons,kycReviewSchema,resolveSchema } from "@/lib/phase-two";
import { upgrade,type AdminDispute,type Kyc } from "@/lib/phase-two-api";
import { Empty,field,KPI,Message,Modal,PageIntro,QueryNotice,readForm,useLocale,useWrite } from "../shared";
import { AnimatedNumber,SharedTabBar,TactileButton } from "../motion/primitives";
import { EscrowReleaseEffect } from "../motion/settlement";
import { useSystemEvent } from "../motion/events";

const tabs = [
  ["kyc","Farmer KYC queue","விவசாயி KYC வரிசை"],
  ["disputes","Escrow disputes","பிணை புகார்கள்"],
  ["audit","Supply chain audit","விநியோக தணிக்கை"],
] as const;

export function AdminDesk() {
  const {t} = useLocale();
  const [tab,setTab] = useState<typeof tabs[number][0]>("kyc");
  const [review,setReview] = useState<{row:Kyc;approve:boolean}|null>(null);
  const [resolve,setResolve] = useState<AdminDispute|null>(null);
  const [payout,setPayout] = useState<{id:string;amount:number}|null>(null);
  const overview = useQuery({queryKey:["admin-overview"],queryFn:upgrade.overview});
  const kyc = useQuery({queryKey:["admin-kyc"],queryFn:upgrade.applications,enabled:tab==="kyc"});
  const disputes = useQuery({queryKey:["admin-disputes"],queryFn:upgrade.disputes,enabled:tab==="disputes"});
  const stats = overview.data;
  return <div className="stack phase-page">
    <PageIntro label={t("Platform operations","தள செயல்பாடுகள்")} title={t("Admin desk","நிர்வாக மேசை")}/>
    {payout&&<div className="panel settlement-summary"><strong>{t("Farmer payout","விவசாயி வரவு")}</strong><EscrowReleaseEffect key={payout.id} balance={payout.amount} settlement/></div>}
    <QueryNotice loading={overview.isPending} error={overview.error}/>
    {stats&&<div className="kpis">
      <KPI label={t("Verified farmers","சரிபார்க்கப்பட்ட விவசாயிகள்")} value={String(stats.verifiedFarmers)} icon={<BadgeCheck size={20}/>} accent/>
      <KPI label={t("Pending KYC","நிலுவை KYC")} value={String(stats.pendingKyc)} icon={<ClipboardCheck size={20}/>}/>
      <KPI label={t("Open disputes","திறந்த புகார்கள்")} value={String(stats.openDisputes)} icon={<Scale size={20}/>}/>
      <KPI label={t("Active escrow","செயலில் பிணைத் தொகை")} value={<AnimatedNumber value={stats.activeEscrow} prefix="₹"/>} icon={<ShieldCheck size={20}/>}/>
    </div>}
    <div className="phase-tabs"><SharedTabBar label={t("Admin views","நிர்வாகப் பார்வைகள்")} value={tab} onChange={setTab} options={tabs.map(([value,en,ta])=>({value,label:t(en,ta)}))}/>
      {stats&&<span className="tag">{t("Estimated margin saved","மதிப்பிட்ட இடைத்தரகு சேமிப்பு")} · {inr(stats.savedMargin)}</span>}
    </div>
    {tab==="kyc"&&<section className="panel">
      <div className="section-head"><h2>{t("Farmer verification","விவசாயி சரிபார்ப்பு")}</h2><span className="tag amber">{stats?.pendingKyc??0} {t("pending","நிலுவை")}</span></div>
      <QueryNotice loading={kyc.isPending} error={kyc.error}/>
      {kyc.data?.applications.length===0&&<Empty>{t("Queue is clear","வரிசை காலியாக உள்ளது")}</Empty>}
      {!!kyc.data?.applications.length&&<div className="table-scroll kyc-matrix"><table><thead><tr>{[
        ["Applicant","விண்ணப்பதாரர்"],["Village","கிராமம்"],["Patta reference","பட்டா எண்"],["Submitted","சமர்ப்பித்த நேரம்"],["Actions","செயல்கள்"],
      ].map(([en,ta])=><th key={en}>{t(en,ta)}</th>)}</tr></thead><tbody>{kyc.data.applications.map(row=><tr key={row.id}>
        <td><strong>{row.name}</strong>{row.kycReviewNote&&<span className="tag terra flag-badge" title={row.kycReviewNote}>{t("Flagged for review","மதிப்பாய்வுக்குக் குறிக்கப்பட்டது")}</span>}</td>
        <td>{row.village??"—"}<small>{row.district}</small></td><td data-label={t("Patta reference","பட்டா எண்")}><code>{row.landParcelId??"—"}</code></td><td data-label={t("Submitted","சமர்ப்பிக்கப்பட்டது")}>{calendar(row.kycSubmittedAt)}</td>
        <td><div className="inline-actions"><button className="button secondary compact" onClick={()=>setReview({row,approve:true})}>{t("Approve","ஏற்க")}</button><button className="chip" onClick={()=>setReview({row,approve:false})}>{t("Reject","நிராகரி")}</button></div></td>
      </tr>)}</tbody></table></div>}
    </section>}
    {tab==="disputes"&&<section className="panel">
      <div className="section-head"><h2>{t("Escrow review","பிணை மதிப்பாய்வு")}</h2><span className="tag terra">{stats?.openDisputes??0} {t("open","திறந்தவை")}</span></div>
      <QueryNotice loading={disputes.isPending} error={disputes.error}/>
      {disputes.data?.disputes.length===0&&<Empty>{t("No open disputes","திறந்த புகார்கள் இல்லை")}</Empty>}
      <div className="admin-dispute-list">{disputes.data?.disputes.map(row=><article key={row.id} className="admin-dispute">
        {row.photoUrl&&<img className="evidence-thumb" src={row.photoUrl} width={90} height={70} alt={t("Buyer evidence","வாங்குபவர் ஆதாரம்")}/>}
        <div><strong>{row.order.orderCode}</strong><p>{t(disputeReasons[row.reason][0],disputeReasons[row.reason][1])} · {row.raisedBy.name}</p><p className="muted">{row.evidenceNote}</p></div>
        <div className="rescue-price"><span>{t("Escrow frozen","பிணை முடக்கம்")}</span><strong>{inr(row.order.escrow?.totalHeldAmount??0)}</strong></div>
        <button className="button primary compact" onClick={()=>setResolve(row)}>{t("Resolve","தீர்க்க")}</button>
      </article>)}</div>
    </section>}
    {tab==="audit"&&<section className="panel">
      <div className="section-head"><h2>{t("Recent settlements","சமீபத்திய தீர்வுகள்")}</h2><span className="tag">{t("Farmer payout ratio","விவசாயி வரவு விகிதம்")} · {stats?.payoutRatio??0}%</span></div>
      {stats?.audit.length===0&&<Empty>{t("No settlements","தீர்வுகள் இல்லை")}</Empty>}
      {!!stats?.audit.length&&<div className="table-scroll"><table><thead><tr>{[
        ["Order","ஆர்டர்"],["Farmer","விவசாயி"],["Payout","வரவு"],["Refund","திருப்பம்"],["UPI reference","UPI எண்"],["Settled","தீர்வு"],
      ].map(([en,ta])=><th key={en}>{t(en,ta)}</th>)}</tr></thead><tbody>{stats.audit.map(row=><tr key={row.orderCode}>
        <td><strong>{row.orderCode}</strong><small>{row.status==="REFUNDED"?t("Refunded","திருப்பப்பட்டது"):t("Released","விடுவிக்கப்பட்டது")}</small></td><td>{row.farmer}</td><td>{inr(row.payout)}</td><td>{inr(row.refund)}</td>
        <td><code>{row.reference}</code></td><td>{row.releasedAt?calendar(row.releasedAt):"—"}</td>
      </tr>)}</tbody></table></div>}
    </section>}
    {review&&<KycDecision {...review} onClose={()=>setReview(null)}/>}
    {resolve&&<Resolve row={resolve} onClose={()=>setResolve(null)} onPaid={amount=>setPayout({id:resolve.id,amount})}/>}
  </div>;
}
function KycDecision({row,approve,onClose}:{row:Kyc;approve:boolean;onClose:()=>void}) {
  const {t} = useLocale();
  const [error,setError] = useState("");
  const save = useWrite((input:Parameters<typeof upgrade.review>[1])=>upgrade.review(row.id,input),onClose);
  const title = approve?t("Approve farmer","விவசாயியை ஏற்க"):t("Reject application","விண்ணப்பத்தை நிராகரி");
  return <Modal title={title} onClose={onClose}>
    <div className="detail-row"><strong>{row.name}</strong><code>{row.landParcelId}</code></div>
    {row.kycReviewNote&&<span className="tag terra">{row.kycReviewNote}</span>}
    <form className="form-stack" onSubmit={event=>readForm(event,kycReviewSchema,data=>({status:approve?"VERIFIED":"REJECTED",reason:field(data,"note")}),value=>save.mutate(value),setError)}>
      <label>{t("Review reason","மதிப்பாய்வு காரணம்")}<textarea name="note" required minLength={3} maxLength={400}/></label>
      <Message error={error||save.error}/><button className="button primary" disabled={save.isPending}>{title}</button>
    </form>
  </Modal>;
}

function Resolve({row,onClose,onPaid}:{row:AdminDispute;onClose:()=>void;onPaid:(amount:number)=>void}) {
  const {t} = useLocale();
  const [choice,setChoice] = useState("RESOLVED_FARMER");
  const [refund,setRefund] = useState(0);
  const [error,setError] = useState("");
  const emit=useSystemEvent();
  const save = useWrite((input:Parameters<typeof upgrade.resolve>[1])=>upgrade.resolve(row.id,input),result=>{
    if(result.farmerPaidAmount>0) onPaid(result.farmerPaidAmount);
    emit({title:["Dispute settled","புகார் தீர்க்கப்பட்டது"],detail:[
      row.order.orderCode+" · "+inr(result.farmerPaidAmount)+" paid · "+inr(result.refundAmount)+" refunded",
      row.order.orderCode+" · "+inr(result.farmerPaidAmount)+" வரவு · "+inr(result.refundAmount)+" திருப்பம்",
    ]});
    onClose();
  });
  const held = row.order.escrow?.totalHeldAmount??0;
  const back = choice==="RESOLVED_REFUND"?held:choice==="RESOLVED_PARTIAL"?Math.min(held,Math.max(0,refund)):0;
  return <Modal title={t("Resolve dispute","புகாரைத் தீர்க்க")} onClose={onClose}>
    <div className="detail-row"><strong>{row.order.orderCode}</strong><span className="tag terra">{inr(held)} {t("held","பிணையில்")}</span></div>
    <p>{row.evidenceNote}</p>
    {row.photoUrl&&<img className="evidence-large" src={row.photoUrl} alt={t("Buyer evidence","வாங்குபவர் ஆதாரம்")}/>}
    <form className="form-stack" onSubmit={event=>readForm(event,resolveSchema,data=>({status:choice,resolutionNote:field(data,"note"),refundAmount:choice==="RESOLVED_PARTIAL"?refund:undefined}),value=>save.mutate(value),setError)}>
      <label>{t("Decision","முடிவு")}<select aria-label={t("Decision","முடிவு")} value={choice} onChange={event=>setChoice(event.target.value)}>
        <option value="RESOLVED_FARMER">{t("Release to farmer","விவசாயிக்கு விடுவி")}</option>
        <option value="RESOLVED_PARTIAL">{t("Partial split","பகிர்ந்தளி")}</option>
        <option value="RESOLVED_REFUND">{t("Full refund","முழுத் திருப்பம்")}</option>
      </select></label>
      {choice==="RESOLVED_PARTIAL"&&<label>{t("Refund amount ₹","திருப்பத் தொகை ₹")}<input type="number" min={1} max={held-1} required value={refund||""} onChange={event=>setRefund(Number(event.target.value))}/></label>}
      <div className="detail-row"><span>{t("Farmer payout","விவசாயி வரவு")} <strong><AnimatedNumber value={held-back} prefix="₹"/></strong></span><span>{t("Buyer refund","வாங்குபவர் திருப்பம்")} <strong><AnimatedNumber value={back} prefix="₹"/></strong></span></div>
      <label>{t("Resolution note","தீர்வு குறிப்பு")}<textarea name="note" required minLength={3} maxLength={700}/></label>
      <Message error={error||save.error}/><TactileButton type="submit" className="button primary" disabled={save.isPending}>{t("Confirm resolution","தீர்வை உறுதிசெய்")}</TactileButton>
    </form>
  </Modal>;
}
