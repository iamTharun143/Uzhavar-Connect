"use client";
import { useQuery } from "@tanstack/react-query";
import { Plus,TrendingDown,TrendingUp } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { kilograms } from "@/lib/format";
import { cities } from "@/lib/phase-two";
import { upgrade } from "@/lib/phase-two-api";
import { Empty,PageIntro,QueryNotice,useLocale } from "../shared";
import { SharedTabBar } from "../motion/primitives";

const status:Record<string,{label:[string,string];tone:string}> = {
  CRITICAL_SHORTAGE:{label:["Critical shortage","கடுமையான பற்றாக்குறை"],tone:"terra"},
  HIGH_DEMAND:{label:["High demand","அதிக தேவை"],tone:"amber"},
  BALANCED:{label:["Balanced","சமநிலை"],tone:""},
  SURPLUS_RISK:{label:["Surplus risk","உபரி அபாயம்"],tone:"neutral"},
};
const cityTamil = {Chennai:"சென்னை",Coimbatore:"கோயம்புத்தூர்",Madurai:"மதுரை"};
export function DemandPlanner({canList}:{canList:boolean}) {
  const {t} = useLocale();
  const [city,setCity] = useState("");
  const query = useQuery({queryKey:["demand",city],queryFn:()=>upgrade.demand(city)});
  return <div className="stack phase-page"><PageIntro label={t("Crop planner","பயிர் திட்டம்")} title={t("City demand","நகர தேவை")}/>
    <SharedTabBar label={t("City filters","நகர வடிகட்டிகள்")} value={city} onChange={setCity} options={[{value:"",label:t("All cities","அனைத்து நகரங்கள்")},...cities.map(value=>({value,label:t(value,cityTamil[value])}))]}/>
    <section className="panel"><div className="section-head"><h2>{t("Demand matrix","தேவை அட்டவணை")}</h2><span className="tag neutral">{t("7-day trend","7 நாள் போக்கு")}</span></div>
      <QueryNotice loading={query.isPending} error={query.error}/>
      {query.data?.signals.length===0&&<Empty>{t("No demand signals","தேவை தரவு இல்லை")}</Empty>}
      {!!query.data?.signals.length&&<div className="table-scroll mobile-matrix"><table><thead><tr>
        {[
          ["Crop / city","பயிர் / நகரம்"],["Demand score","தேவை மதிப்பெண்"],["Active farm supply","நடப்பு பண்ணை இருப்பு"],
          ["Supply gap","இருப்பு இடைவெளி"],["7-day price","7 நாள் விலை"],["Action","செயல்"],
        ].map(([en,ta])=><th key={en}>{t(en,ta)}</th>)}
      </tr></thead><tbody>{query.data.signals.map(row=>{
        const badge = status[row.demandStatus]??status.BALANCED;
        const trend = row.priceTrendPct;
        return <tr key={row.id}>
          <td><strong>{t(row.cropName,row.tamilName)}</strong><small>{t(row.tamilName,row.cropName)} · {t(row.city,cityTamil[row.city as keyof typeof cityTamil]??row.city)}</small></td>
          <td><div className="demand-score"><meter value={row.demandIndex} min={0} max={100} aria-label={t("Demand score","தேவை மதிப்பெண்")}/><strong>{row.demandIndex}</strong></div></td>
          <td data-label={t("Farm supply","பண்ணை இருப்பு")}>{kilograms(row.activeSupplyKg)}</td>
          <td><span className={"tag "+badge.tone}>{t(...badge.label)}</span><small>{kilograms(Math.abs(row.deficitKg))} {row.deficitKg>0?t("short","பற்றாக்குறை"):row.deficitKg<0?t("surplus","உபரி"):t("gap","இடைவெளி")}</small></td>
          <td><span className={"trend "+(trend<0?"falling":"")}>{trend<0?<TrendingDown size={15}/>:<TrendingUp size={15}/>} {trend>0?"+":""}{trend}%</span></td>
          <td>{canList&&<Link className="button secondary compact" href={"/farmer?crop="+encodeURIComponent(row.cropName)}><Plus size={14}/>{t("List this crop","பயிரைப் பதிவிடு")}</Link>}</td>
        </tr>;
      })}</tbody></table></div>}
    </section>
  </div>;
}
