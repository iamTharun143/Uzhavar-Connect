"use client";

import { QueryClient, QueryClientProvider, useMutation, useQueryClient } from "@tanstack/react-query";
import { Leaf, Sprout, X } from "lucide-react";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { deadline } from "@/lib/format";
import { MotionConfig } from "framer-motion";

export function Providers({children}:{children:ReactNode}) {
  const [client] = useState(()=>new QueryClient({defaultOptions:{queries:{staleTime:10000,refetchInterval:20000,retry:false}}}));
  return <QueryClientProvider client={client}><MotionConfig reducedMotion="user">{children}</MotionConfig></QueryClientProvider>;
}
export function useWrite<T,R>(action:(input:T)=>Promise<R>,onSuccess?:(result:R)=>void) {
  const client = useQueryClient();
  return useMutation({mutationFn:action,onSuccess:async result=>{
    await client.invalidateQueries();
    onSuccess?.(result);
  }});
}
export function Brand({light=false}:{light?:boolean}) {
  return <div className={"brand"+(light?" brand-light":"")}><span className="brand-mark"><Sprout size={23} strokeWidth={1.7}/></span><span>Uzhavar Connect<small lang="ta">உழவர் இணைப்பு</small></span></div>;
}
const Language = createContext({t:(en:string,_ta:string)=>en,tamil:false,toggle:()=>{}});
export function Locale({children}:{children:ReactNode}) {
  const [tamil,setTamil] = useState(false);
  useEffect(()=>{setTamil(localStorage.getItem("uzhavar-language")==="ta");},[]);
  function toggle() {
    const next = !tamil;
    localStorage.setItem("uzhavar-language",next?"ta":"en");
    setTamil(next);
  }
  return <Language.Provider value={{t:(en,ta)=>tamil?ta:en,tamil,toggle}}><div lang={tamil?"ta":"en"}>{children}</div></Language.Provider>;
}
export const useLocale = () => useContext(Language);
export function Countdown({until}:{until:string}) {
  const [label,setLabel] = useState(()=>deadline(until));
  useEffect(()=>{
    const update = () => setLabel(deadline(until));
    update();
    const timer = setInterval(update,15000);
    return ()=>clearInterval(timer);
  },[until]);
  return <span>{label}</span>;
}
export function ProduceImage({src,name}:{src?:string|null;name:string}) {
  const [failed,setFailed] = useState<string|null>(null);
  return <img className="produce-image" alt={name} src={src && failed!==src?src:"/images/produce-fallback.svg"} onError={()=>setFailed(src??"")} loading="lazy"/>;
}
export function PageIntro({label,title,aside,children}:{label?:string;title:string;aside?:ReactNode;children?:ReactNode}) {
  return <div className="page-intro"><div>{label&&<p className="eyebrow">{label}</p>}<h1>{title}</h1>{children}</div>{aside}</div>;
}
export function Message({error}:{error?:unknown}) {
  if (!error) return null;
  return <p role="alert" className="error">{error instanceof Error?error.message:String(error)}</p>;
}
export function Empty({children}:{children:ReactNode}) {
  return <div className="empty"><Leaf size={22}/>{children}</div>;
}
export function QueryNotice({loading,error}:{loading:boolean;error:unknown}) {
  const {t} = useLocale();
  return loading?<p className="loading" role="status">{t("Loading…","ஏற்றுகிறது…")}</p>:<Message error={error}/>;
}
export function Modal({title,children,onClose,drawer=false}:{title:string;children:ReactNode;onClose:()=>void;drawer?:boolean}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const dialog = ref.current;
    dialog?.showModal();
    return ()=>{dialog?.close();};
  },[]);
  return <dialog className={drawer?"dialog drawer":"dialog"} ref={ref} aria-label={title}
    onCancel={event=>{event.preventDefault();onClose();}}
    onClick={event=>{if(event.target===event.currentTarget)onClose();}}>
    <div className="dialog-inner"><div className="dialog-heading"><h2>{title}</h2><button className="icon-button" onClick={onClose} aria-label="Close"><X size={20}/></button></div>{children}</div>
  </dialog>;
}
export function KPI({label,value,icon,accent=false}:{label:string;value:ReactNode;icon:ReactNode;accent?:boolean}) {
  return <div className={"kpi"+(accent?" kpi-accent":"")}><div className="kpi-icon">{icon}</div><span>{label}</span><strong>{value}</strong></div>;
}
export function field(data:FormData,key:string) {
  return String(data.get(key)??"");
}
export function readForm<T>(event:React.FormEvent<HTMLFormElement>,schema:{parse:(input:unknown)=>T},data:(values:FormData)=>unknown,onValue:(value:T)=>void,onError:(message:string)=>void) {
  event.preventDefault();
  onError("");
  try { onValue(schema.parse(data(new FormData(event.currentTarget)))); }
  catch (error) {
    if (error && typeof error==="object" && "issues" in error && Array.isArray(error.issues)) onError(error.issues.map(issue=>issue.message).join(". "));
    else onError(error instanceof Error?error.message:"Check the form and try again");
  }
}
