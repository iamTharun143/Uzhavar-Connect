"use client";

import { motion,useReducedMotion } from "framer-motion";
import { SlidersHorizontal } from "lucide-react";
import { useId,useState } from "react";
import { useLocale } from "../shared";
import { AnimatedNumber,SharedTabBar } from "./primitives";

export type PriceScenario = {id:string;cropName:string;tamilName:string;farm:number;transit:number;platform:number;retail:number|null};
const quick=["5","25","100","500"] as const;
const colors=["var(--green)","var(--amber)","#a9b79d","var(--terra)"] as const;

export function SimulatorStrip({scenarios}:{scenarios:PriceScenario[]}) {
  const {t}=useLocale();
  if(!scenarios.some(item=>item.retail && item.retail>0)) return null;
  return <details className="panel simulator-strip">
    <summary><SlidersHorizontal size={17}/>{t("Fair-price simulator","நியாய விலை கணிப்பான்")}</summary>
    <PriceSimulator scenarios={scenarios}/>
  </details>;
}
export function PriceSimulator({scenarios}:{scenarios:PriceScenario[]}) {
  const {t}=useLocale();
  const [selected,setSelected]=useState("");
  const [kg,setKg]=useState(1);
  const id=useId();
  const eligible=scenarios.filter(item=>item.retail && item.retail>0);
  const scenario=eligible.find(item=>item.id===selected)??eligible[0];
  if(!scenario || scenario.retail===null) return null;
  const direct=(scenario.farm+scenario.transit+scenario.platform)*kg;
  const retail=scenario.retail*kg;
  const farmGate=Math.round(retail*.4);
  // Both bars use the same scale. The logarithmic zoom keeps a 1 kg split legible.
  const filled=.22+.78*Math.log(kg)/Math.log(500);
  const max=Math.max(direct,retail,1)/filled;
  const buyerSavings=retail-direct;
  const farmerGain=scenario.farm*kg-farmGate;
  return <section className="price-simulator" aria-label={t("Fair-price simulator","நியாய விலை கணிப்பான்")}>
    {eligible.length>1&&<label>{t("Crop","பயிர்")}<select value={scenario.id} aria-label={t("Simulator crop","கணிப்பான் பயிர்")} onChange={event=>setSelected(event.target.value)}>
      {eligible.map(item=><option key={item.id} value={item.id}>{t(item.cropName,item.tamilName)}</option>)}
    </select></label>}
    <div className="detail-row"><label htmlFor={id}>{t("Quantity","அளவு")}</label><strong><AnimatedNumber value={kg} suffix={t(" kg"," கிலோ")}/></strong></div>
    <input id={id} className="simulator-range" type="range" min={1} max={500} value={kg} onChange={event=>setKg(+event.target.value)} aria-valuetext={kg+" kg"}/>
    <SharedTabBar label={t("Quick weights","விரைவு எடைகள்")} value={String(kg)} options={quick.map(value=>({value,label:value+" kg"}))} onChange={value=>setKg(+value)}/>
    <div className="simulator-bars">
      <Comparison title="Uzhavar Connect" total={direct} max={max} parts={[
        [t("Farmer","விவசாயி"),scenario.farm*kg,0],[t("Transit","போக்குவரத்து"),scenario.transit*kg,1],[t("Platform","தளம்"),scenario.platform*kg,2],
      ]}/>
      <Comparison title={t("Traditional market","பாரம்பரிய சந்தை")} total={retail} max={max} parts={[
        [t("Farm gate","பண்ணை விலை"),farmGate,0],[t("Market markups","சந்தை கூடுதல்"),retail-farmGate,3],
      ]}/>
    </div>
    <div className="simulator-impact">
      <div><small>{farmerGain>=0?t("Extra to farmer","விவசாயிக்குக் கூடுதல்"):t("Less to farmer","விவசாயிக்குக் குறைவு")}</small><strong className={farmerGain<0?"negative":undefined}><AnimatedNumber value={farmerGain} prefix="₹"/></strong></div>
      <div><small>{buyerSavings>=0?t("Buyer savings","வாங்குபவர் சேமிப்பு"):t("Additional buyer cost","வாங்குபவருக்குக் கூடுதல் செலவு")}</small><strong className={buyerSavings<0?"negative":undefined}><AnimatedNumber value={buyerSavings} prefix="₹"/></strong></div>
    </div>
  </section>;
}
function Comparison({title,total,max,parts}:{title:string;total:number;max:number;parts:[string,number,number][]}) {
  const reduced=useReducedMotion();
  let start=0;
  return <div className="price-comparison">
    <div className="price-comparison-title"><strong>{title}</strong><AnimatedNumber value={total} prefix="₹"/></div>
    <svg viewBox="0 0 100 8" preserveAspectRatio="none" className="comparison-track" aria-hidden="true">
      <rect width="100" height="8" fill="#eeeae2"/>
      {parts.map(([label,amount,color])=>{
        const x=start/max*100;
        start+=amount;
        return <motion.rect key={label} width={100} height={8} fill={colors[color]} style={{originX:0}} initial={false}
          animate={{x:x+"%",scaleX:amount/max}} transition={reduced?{duration:0}:{duration:.2,ease:"easeOut"}}/>;
      })}
    </svg>
    <ul>{parts.map(([label,amount,color])=><li key={label}><i style={{background:colors[color]}}/><span>{label}</span><AnimatedNumber value={amount} prefix="₹"/></li>)}</ul>
  </div>;
}
