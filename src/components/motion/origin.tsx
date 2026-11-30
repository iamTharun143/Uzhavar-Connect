"use client";

import { motion,useInView,useMotionValue,useReducedMotion,useSpring,useTransform } from "framer-motion";
import { BadgeCheck,MapPin,Sprout } from "lucide-react";
import { useRef,type PointerEvent } from "react";
import { calendar } from "@/lib/format";
import { useLocale } from "../shared";
import { tactileSpring } from "./primitives";

export function OriginPassCard({name,village,verified,patta,harvestedAt,freshness,crop}:{name:string;village:string;verified:boolean;patta?:boolean;harvestedAt?:string|null;freshness?:number|null;crop?:string}) {
  const {t}=useLocale();
  const reduced=useReducedMotion();
  const box=useRef<HTMLDivElement>(null);
  const x=useMotionValue(0),y=useMotionValue(0);
  const sx=useSpring(x,tactileSpring),sy=useSpring(y,tactileSpring);
  const rotateX=useTransform(sy,[-1,1],[6,-6],{clamp:true});
  const rotateY=useTransform(sx,[-1,1],[-6,6],{clamp:true});
  const sheen=useTransform(sx,[-1,1],["-28%","28%"],{clamp:true});
  const glow=useSpring(0,tactileSpring);
  function move(event:PointerEvent<HTMLDivElement>) {
    if(reduced||!box.current) return;
    const bounds=box.current.getBoundingClientRect();
    x.set(Math.min(1,Math.max(-1,(event.clientX-bounds.left)/bounds.width*2-1)));
    y.set(Math.min(1,Math.max(-1,(event.clientY-bounds.top)/bounds.height*2-1)));
    glow.set(1);
  }
  function reset(){x.set(0);y.set(0);glow.set(0);}
  return <div className="origin-perspective" ref={box} onPointerMove={move} onPointerLeave={reset} onPointerUp={reset} onPointerCancel={reset}>
    <motion.article className="origin-pass" data-origin-pass style={reduced?undefined:{rotateX,rotateY}}>
      {!reduced&&<motion.div className="origin-sheen" aria-hidden="true" style={{x:sheen,opacity:glow}}/>}
      <div className="origin-heading"><div className="inline-actions"><Sprout size={17}/><span>{t("Origin pass","பிறப்பிடச் சான்று")}</span></div>
        {verified&&<span className="tag"><BadgeCheck size={14}/>{patta?t("Patta KYC verified","பட்டா KYC சரிபார்க்கப்பட்டது"):t("Verified farmer","சரிபார்க்கப்பட்ட விவசாயி")}</span>}</div>
      <h3>{name}</h3><p className="inline-actions"><MapPin size={14}/>{village}</p>
      <dl>
        {crop&&<div><dt>{t("Produce","விளைபொருள்")}</dt><dd>{crop}</dd></div>}
        {harvestedAt&&<div><dt>{t("Harvested","அறுவடை")}</dt><dd>{calendar(harvestedAt)} IST</dd></div>}
        {freshness!=null&&<div><dt>{t("Freshness","புத்துணர்ச்சி")}</dt><dd>{freshness}/100</dd></div>}
      </dl>
    </motion.article>
  </div>;
}
export function ScanOverlay({scanning=false,verified=false}:{scanning?:boolean;verified?:boolean}) {
  const reduced=useReducedMotion();
  const layer=useRef<HTMLSpanElement>(null);
  const visible=useInView(layer);
  return <span ref={layer} className="scan-overlay" aria-hidden="true" data-scan-state={verified?"verified":scanning?"scanning":"idle"}>
    {scanning&&visible&&!verified&&!reduced&&<motion.span className="scan-beam" initial={{y:"0%"}} animate={{y:"97%"}} transition={{duration:1.5,ease:"linear",repeat:Infinity,repeatType:"reverse"}}/>}
    {verified&&<span className="scan-confirm"><motion.svg viewBox="0 0 30 30" width="30" height="30" initial={reduced?false:{scale:.84,opacity:0}} animate={{scale:1,opacity:1}} transition={tactileSpring}>
      <circle cx="15" cy="15" r="14" fill="var(--green)"/>
      <motion.path d="m8 15 5 5 9-10" fill="none" stroke="white" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" initial={{pathLength:reduced?1:0}} animate={{pathLength:1}} transition={{duration:reduced?0:.24}}/>
    </motion.svg></span>}
  </span>;
}
