"use client";

import { motion,useReducedMotion } from "framer-motion";
import { useEffect,useRef,useState } from "react";
import type { Lot } from "@/lib/api-client";
import { AnimatedNumber,useStagger } from "./primitives";

export function rankLots(rows:Lot[]) {
  return [...rows].sort((a,b)=>Number(b.status==="OPEN")-Number(a.status==="OPEN")
    || (b.bids[0]?.createdAt??"").localeCompare(a.bids[0]?.createdAt??""));
}
export function BidRow({index,children}:{index:number;children:React.ReactNode}) {
  const stagger=useStagger(index);
  const reduced=useReducedMotion();
  return <motion.tr {...stagger} layout={reduced?false:"position"}>{children}</motion.tr>;
}
export function LiveBid({value}:{value:number|null}) {
  const previous=useRef(value);
  const [pulse,setPulse]=useState(0);
  const reduced=useReducedMotion();
  useEffect(()=>{
    if(previous.current!==value&&value!==null&&!reduced) setPulse(count=>count+1);
    previous.current=value;
  },[value,reduced]);
  return <span className="live-bid" data-live-bid={value??undefined}>
    {pulse>0&&!reduced&&<motion.span className="live-bid-highlight" key={pulse} aria-hidden="true" initial={{opacity:1}} animate={{opacity:0}} transition={{duration:.9}}/>}
    <strong>{value===null?"—":<AnimatedNumber value={value} prefix="₹"/>}</strong>
  </span>;
}
