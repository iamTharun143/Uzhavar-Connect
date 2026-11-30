"use client";
import { useQuery } from "@tanstack/react-query";
import { Truck } from "lucide-react";
import { calendar,humanize,inr,kilograms } from "@/lib/format";
import { upgrade } from "@/lib/phase-two-api";
import { PageIntro,QueryNotice,useLocale } from "../shared";
import { OriginPassCard } from "../motion/origin";
import { BatchQr } from "../qr";

export function TracePage({code}:{code:string}) {
  const {t} = useLocale();
  const query = useQuery({queryKey:["trace",code],queryFn:()=>upgrade.trace(code)});
  const trace = query.data;
  const run = trace?.run;
  const step = run?.status==="DELIVERED"?2:run?.status==="PICKED_UP"?1:0;
  return <div className="stack phase-page">
    <PageIntro label={t("Farm-to-fork record","பண்ணையிலிருந்து உணவு வரை")} title={t("Batch traceability","தொகுதி தடமறிதல்")} aside={<span className="tag neutral trace-code">{code}</span>}/>
    <QueryNotice loading={query.isPending} error={query.error}/>
    {run&&<section className="panel stack">
      <div className="detail-row"><h2 className="inline-actions"><Truck size={20}/>{t("Pooled logistics","கூட்டு போக்குவரத்து")}</h2><span className="tag">{run.runCode}</span></div>
      <p className="run-route">{run.originCluster} <span>→</span> {run.destinationHub}</p>
      <ol className="timeline">{[
        [t("Assigned","ஒதுக்கப்பட்டது"),run.pickupTime],
        [t("Picked up","பெறப்பட்டது"),run.pickedUpAt],
        [t("Delivered","வழங்கப்பட்டது"),run.deliveredAt],
      ].map(([label,date],index)=><li className={step>=index?"done":""} key={label}>{label}{date&&<small className="block">{calendar(date)} IST</small>}</li>)}</ol>
    </section>}
    {trace?.rows.map((row,index)=>{
      const first=row.items[0];
      const harvest=first&&"harvestedAt" in first?first.harvestedAt:null;
      const freshness=first&&"quality" in first?first.quality?.freshnessScore:null;
      return <article key={"orderCode" in row?row.orderCode:index} className="panel trace-panel">
      <div className="trace-pass-grid">
        <OriginPassCard name={row.farmer.name} village={[row.farmer.village,row.farmer.district].filter(Boolean).join(", ")}
          verified={row.farmer.verified} patta={row.farmer.pattaVerified} harvestedAt={harvest} freshness={freshness} crop={first?.cropName}/>
        <BatchQr value={"orderCode" in row?row.orderCode:code} scanning showCode={false}/>
      </div>
      {"orderCode" in row&&<small>{row.orderCode}</small>}
      <div className="table-scroll"><table><thead><tr><th>{t("Produce","விளைபொருள்")}</th><th>{t("Weight","எடை")}</th><th>{t("Harvested","அறுவடை")}</th><th>{t("Quality grade","தரம்")}</th></tr></thead>
        <tbody>{row.items.map((item,i)=>{
          const quality = "quality" in item?item.quality:null;
          const tamil = "tamilName" in item ? item.tamilName??item.cropName : item.cropName;
          return <tr key={i}><td><strong>{t(item.cropName,tamil)}</strong>{tamil!==item.cropName&&<small>{t(tamil,item.cropName)}</small>}</td>
            <td>{kilograms(item.quantityKg)}</td><td>{"harvestedAt" in item&&item.harvestedAt?calendar(item.harvestedAt)+" IST":"—"}</td>
            <td>{"grade" in item&&item.grade?<span className="tag">{t(humanize(item.grade),"தரம் "+item.grade.slice(-1))}{quality&&" · "+quality.freshnessScore+"/100"}</span>:"—"}</td>
          </tr>;
        })}</tbody></table></div>
      <RupeeBreakdown {...row} perKg={trace.kind==="listing"}/>
    </article>;})}
  </div>;
}
export function RupeeBreakdown({farm,transit,platform,refund,total,perKg=false}:{farm:number;transit:number;platform:number;refund:number;total:number;perKg?:boolean}) {
  const {t} = useLocale();
  const parts = [
    [t("Farmer","விவசாயி"),farm],[t("Transit","போக்குவரத்து"),transit],
    [t("Platform","தளம்"),platform],...(refund?[[t("Refund","திருப்பம்"),refund] as const]:[]),
  ] as const;
  return <section className="rupee-detail">
    <div className="detail-row"><h3>{t("Rupee split","ரூபாய் பங்கு")}</h3><strong>{inr(total)}{perKg?t("/kg","/கிலோ"):""}</strong></div>
    <div className="split-bar" aria-hidden="true">{parts.map(([label,amount])=><span key={label} style={{flex:amount}}/>)}</div>
    <dl>{parts.map(([label,amount])=><div key={label}><dt>{label}</dt><dd>{inr(amount)}</dd></div>)}</dl>
  </section>;
}
