"use client";

import { AnimatePresence,motion,useReducedMotion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import { Check,X } from "lucide-react";
import { createContext,useCallback,useContext,useEffect,useRef,useState,type ReactNode } from "react";
import { upgrade } from "@/lib/phase-two-api";
import { useLocale } from "../shared";

type Copy=readonly [string,string];
type EventInput={title:Copy;detail?:Copy;additional?:Copy};
type FlowEvent=EventInput&{id:number};
const EventContext=createContext<(event:EventInput)=>void>(()=>{});
export const useSystemEvent=()=>useContext(EventContext);

export function SystemEvents({children}:{children:ReactNode}) {
  const counter=useRef(0);
  const [queue,setQueue]=useState<FlowEvent[]>([]);
  const push=useCallback((event:EventInput)=>{
    const id=++counter.current;
    setQueue(current=>[...current.slice(-3),{...event,id}]);
  },[]);
  const dismiss=useCallback((id:number)=>setQueue(current=>current.filter(event=>event.id!==id)),[]);
  const notifications=useQuery({queryKey:["notifications"],queryFn:upgrade.notifications,refetchInterval:8000});
  const known=useRef<Set<string>|null>(null);
  useEffect(()=>{
    const rows=notifications.data?.alerts;
    if(!rows) return;
    if(known.current===null){known.current=new Set(rows.map(row=>row.id));return;}
    const seen=known.current;
    const fresh=rows.filter(row=>!seen.has(row.id));
    for(const row of fresh.reverse()) {
      const dispatch=notifications.data?.dispatches.find(entry=>entry.relatedOrderId===row.relatedOrderId&&entry.titleEn===row.titleEn&&
        Math.abs(Date.parse(entry.createdAt)-Date.parse(row.createdAt))<5000);
      const additional:Copy|undefined=dispatch?[dispatch.channel==="SMS"?"Tamil SMS logged":"Tamil WhatsApp logged",dispatch.channel==="SMS"?"தமிழ் SMS பதிவு":"தமிழ் WhatsApp பதிவு"]:undefined;
      push({title:[row.titleEn,row.titleTa],detail:[row.bodyEn,row.bodyTa],additional});
    }
    for(const row of rows) seen.add(row.id);
    if(seen.size>240) known.current=new Set(rows.map(row=>row.id));
  },[notifications.data,push]);

  return <EventContext.Provider value={push}>{children}<div className="flow-toasts">
    <AnimatePresence initial={false} mode="wait">{queue[0]&&<SystemEventToast key={queue[0].id} event={queue[0]} onDismiss={dismiss}/>}</AnimatePresence>
  </div></EventContext.Provider>;
}

export function SystemEventToast({event,onDismiss}:{event:FlowEvent;onDismiss:(id:number)=>void}) {
  const {t}=useLocale();
  const reduced=useReducedMotion();
  useEffect(()=>{
    const timer=setTimeout(()=>onDismiss(event.id),3000);
    return ()=>clearTimeout(timer);
  },[event.id,onDismiss]);
  return <motion.div className="flow-toast" data-system-event initial={reduced?{opacity:0}:{opacity:0,x:16,y:5}} animate={{opacity:1,x:0,y:0}}
    exit={reduced?{opacity:0}:{opacity:0,x:12}} transition={{duration:reduced?0:.18,ease:"easeOut"}}>
    <span className="flow-check"><Check size={17}/></span>
    <div role="status"><strong>{t(...event.title)}</strong>{event.detail&&<p>{t(...event.detail)}</p>}{event.additional&&<small>{t(...event.additional)}</small>}</div>
    <button type="button" className="flow-close" aria-label={t("Dismiss notification","அறிவிப்பை மூடு")} onClick={()=>onDismiss(event.id)}><X size={15}/></button>
    <motion.span aria-hidden="true" className="flow-progress" initial={{scaleX:1}} animate={{scaleX:reduced?1:0}} transition={{duration:reduced?0:3,ease:"linear"}}/>
  </motion.div>;
}
