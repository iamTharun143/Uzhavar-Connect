"use client";

import { motion,useReducedMotion } from "framer-motion";
import { Building2,House,Sprout,Truck } from "lucide-react";
import { useState } from "react";
import { calendar } from "@/lib/format";
import { useLocale } from "../shared";
import { TactileButton } from "./primitives";

export type RouteRun = {status:string;originCluster:string;destinationHub:string;pickupTime:string;pickedUpAt?:string|null;deliveredAt?:string|null};
const track="M12 18 C65 18 65 31 104 31 S157 12 197 12 S249 24 288 24";
const points=[[12,18],[104,31],[197,12],[288,24]];

export function SupplyRouteTracker({run,doorstep}:{run:RouteRun;doorstep?:string}) {
  const {t}=useLocale();
  const reduced=useReducedMotion();
  const stage=run.status==="DELIVERED"?3:run.status==="PICKED_UP"?1:0;
  const [selection,setSelection]=useState<number|null>(null);
  const selected=selection??stage;
  const nodes=[
    {icon:Sprout,label:t("Farm cluster","பண்ணை மையம்"),detail:run.originCluster,time:run.pickupTime,status:t("Pickup scheduled","பெறுதல் திட்டம்")},
    {icon:Truck,label:t("Pooled pickup","கூட்டு பெறுதல்"),detail:run.originCluster,time:run.pickedUpAt,status:stage>=1?t("Pickup recorded","பெறுதல் பதிவானது"):t("Pickup pending","பெறுதல் நிலுவை")},
    {icon:Building2,label:t("City hub","நகர மையம்"),detail:run.destinationHub,time:null,status:stage===3?t("Stop on route","வழித்தட நிறுத்தம்"):stage===1?t("In transit","போக்குவரத்தில்"):t("Hub pending","மையம் நிலுவை")},
    {icon:House,label:t("Doorstep","வீட்டு வாசல்"),detail:doorstep??run.destinationHub,time:run.deliveredAt,status:stage===3?t("Delivery recorded","விநியோகம் பதிவானது"):t("Delivery pending","விநியோகம் நிலுவை")},
  ];
  const checkpoint=nodes[selected];
  return <section className="supply-route" aria-label={t("Supply route","விநியோக வழித்தடம்")} data-route-stage={stage}>
    <svg viewBox="0 0 300 44" preserveAspectRatio="none" className="supply-track" aria-hidden="true">
      <path d={track} fill="none" stroke="#d9dfd1" strokeWidth="1.8" vectorEffect="non-scaling-stroke"/>
      <motion.path d={track} fill="none" stroke="#397455" strokeWidth="2.4" strokeLinecap="round" initial={false}
        animate={{pathLength:stage===3?1:stage===1?.5:.035}} transition={{duration:reduced?0:.26}}/>
      {points.map(([x,y],index)=><circle key={index} cx={x} cy={y} r={index===stage?4.6:3} fill={index<=stage?"#317053":"#aebcab"}/>)}
      {stage===1&&!reduced&&<motion.circle cx={points[1][0]} cy={points[1][1]} r="6" fill="none" stroke="#397455" strokeWidth="1.3"
        style={{transformOrigin:"center",transformBox:"fill-box"}} animate={{scale:[1,1.9],opacity:[.75,0]}} transition={{duration:1.25,repeat:Infinity,repeatDelay:.35}}/>}
    </svg>
    <div className="supply-nodes">{nodes.map(({icon:Icon,label},index)=><TactileButton key={label} className="route-node" aria-current={index===stage?"step":undefined}
      aria-pressed={selected===index} onClick={()=>setSelection(index)}><Icon size={15}/><span>{label}</span></TactileButton>)}</div>
    <div className="route-checkpoint" aria-live="polite"><strong>{checkpoint.detail}</strong><span>{checkpoint.time?calendar(checkpoint.time)+" IST":checkpoint.status}</span></div>
  </section>;
}
