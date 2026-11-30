"use client";

import { AnimatePresence,motion,useReducedMotion } from "framer-motion";
import { Check,LockKeyhole } from "lucide-react";
import { useEffect,useRef,useState } from "react";
import { useLocale } from "../shared";
import { AnimatedNumber,tactileSpring } from "./primitives";

const grains=Array.from({length:18},(_,index)=>{
  const angle=index*2*Math.PI/18;
  const distance=24+(index%5)*8;
  return {x:Math.cos(angle)*distance,y:Math.sin(angle)*distance,rotation:index*47,color:["#1B4332","#C98A2B","#B85C38"][index%3]};
});

export function EscrowReleaseEffect({balance,settlement=false}:{balance:number;settlement?:boolean}) {
  const {t}=useLocale();
  const reduced=useReducedMotion();
  const last=useRef(balance);
  const [burst,setBurst]=useState(0);
  const [active,setActive]=useState(false);
  useEffect(()=>{
    const gain=balance>last.current;
    last.current=balance;
    if(!gain&&!settlement) return;
    setActive(true);
    if(!reduced) setBurst(id=>id+1);
  },[balance,settlement,reduced]);
  useEffect(()=>{
    if(!burst) return;
    const timer=setTimeout(()=>setBurst(0),760);
    return ()=>clearTimeout(timer);
  },[burst]);
  return <span className="escrow-release" data-escrow-release={active?"released":"idle"}>
    {(settlement||active)&&<VaultBadge released={active} label={active?t("Released to farmer","விவசாயிக்கு விடுவிக்கப்பட்டது"):t("Escrow held","பிணையில் உள்ளது")}/>}
    <span className="wallet-grain-anchor">
      <AnimatedNumber value={balance} prefix="₹" startAt={settlement?0:undefined}/>
      {!reduced&&burst>0&&<svg key={burst} className="harvest-grains" viewBox="-80 -80 160 160" aria-hidden="true">
        {grains.map((grain,index)=><motion.ellipse key={index} cx={0} cy={0} rx={index%2?2.1:1.45} ry={index%2?1.15:3}
          fill={grain.color} initial={{opacity:0,x:0,y:0,rotate:0,scale:.8}} animate={{opacity:[0,1,.85,0],x:grain.x,y:grain.y,rotate:grain.rotation,scale:[.8,1,.72,.3]}}
          transition={{duration:.64,delay:index%3*.035,ease:"easeOut"}}/>)}
      </svg>}
    </span>
  </span>;
}

export function VaultBadge({released,frozen=false,refunded=false,label}:{released:boolean;frozen?:boolean;refunded?:boolean;label:string}) {
  const reduced=useReducedMotion();
  const Icon=released||refunded?Check:LockKeyhole;
  return <span className={"tag vault-badge "+(frozen?"terra":released||refunded?"":"amber")} data-vault-state={released?"released":frozen?"frozen":refunded?"refunded":"held"}>
    <span className="vault-icon"><AnimatePresence initial={false} mode="popLayout">
      <motion.span key={released||refunded?"check":"lock"} initial={reduced?false:{scale:.75,opacity:0}} animate={{scale:1,opacity:1}}
        exit={reduced?undefined:{scale:.75,opacity:0}} transition={tactileSpring}><Icon size={14}/></motion.span>
    </AnimatePresence></span>{label}
  </span>;
}
