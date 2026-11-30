"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Boxes, Camera, IndianRupee, QrCode, Truck } from "lucide-react";
import { useEffect,useRef,useState } from "react";
import { api,type Run } from "@/lib/api-client";
import { calendar,humanize,inr,kilograms } from "@/lib/format";
import { runSchema } from "@/lib/schemas";
import { BatchQr } from "./qr";
import { Empty,KPI,Message,Modal,PageIntro,QueryNotice,readForm,useLocale,useWrite } from "./shared";
import { AnimatedNumber,InteractiveCard,SharedTabBar,StaggerGrid,TactileButton } from "./motion/primitives";
import { EscrowReleaseEffect } from "./motion/settlement";
import { SupplyRouteTracker } from "./motion/route";
import { useSystemEvent } from "./motion/events";
import { ScanOverlay } from "./motion/origin";
import { useReducedMotion } from "framer-motion";

type Detector = {detect:(video:HTMLVideoElement)=>Promise<{rawValue:string}[]>};
type Constructor = new (options:{formats:string[]})=>Detector;
type RunResult = Awaited<ReturnType<typeof api.advance>>;
export function Logistics() {
  const {t} = useLocale();
  const query = useQuery({queryKey:["runs"],queryFn:api.runs});
  const [selection,setSelection] = useState<{run:Run;action:boolean}|null>(null);
  const [notice,setNotice] = useState("");
  const [payout,setPayout] = useState<{id:string;amount:number}|null>(null);
  const [filter,setFilter] = useState<"all"|"active"|"delivered">("all");
  const emit=useSystemEvent();
  const data = query.data;
  const active = data?.runs.filter(run=>run.status!=="DELIVERED")??[];
  const date = new Intl.DateTimeFormat("en-IN",{timeZone:"Asia/Kolkata",dateStyle:"short"});
  const today = date.format(new Date());
  const earnings = data?.ledger.filter(item=>date.format(new Date(item.createdAt))===today).reduce((sum,item)=>sum+item.amount,0)??0;
  const weight = active.reduce((sum,run)=>sum+run.totalWeightKg,0);
  const visible = filter==="all"?data?.runs??[]:filter==="active"?active:data?.runs.filter(run=>run.status==="DELIVERED")??[];
  function finish(result:RunResult) {
    const released=result.releasedOrders>0;
    setSelection(null);
    setNotice(result.status==="PICKED_UP"?"Pickup confirmed":released?"Delivered · Escrow released":"Delivery confirmed");
    if(released) setPayout({id:result.id,amount:result.farmerPaidAmount});
    emit({title:result.status==="PICKED_UP"?["Pooled pickup verified","கூட்டு பெறுதல் சரிபார்க்கப்பட்டது"]:
      released?["Escrow released","பிணை விடுவிக்கப்பட்டது"]:["Delivery confirmed","விநியோகம் உறுதியானது"],
      detail:[result.runCode+(released?" · "+inr(result.farmerPaidAmount)+" to farmers":""),result.runCode+(released?" · விவசாயிகளுக்கு "+inr(result.farmerPaidAmount):"")]});
  }
  return <div className="stack"><PageIntro label={t("Logistics partner","போக்குவரத்து கூட்டாளர்")} title={t("Dispatch","அனுப்புதல்")}/>
    {notice&&<p className="notice" role="status">{notice}</p>}
    {payout&&<div className="panel settlement-summary"><strong>{t("Farmer payout","விவசாயி வரவு")}</strong><EscrowReleaseEffect key={payout.id} balance={payout.amount} settlement/></div>}
    <QueryNotice loading={query.isPending} error={query.error}/>
    {data&&<div className="kpis"><KPI accent label="Today's earnings" value={<AnimatedNumber value={earnings} prefix="₹"/>} icon={<IndianRupee size={20}/>}/><KPI label="Active runs" value={<AnimatedNumber value={active.length}/>} icon={<Truck size={20}/>}/><KPI label="Pooled weight" value={<AnimatedNumber value={weight} suffix=" kg"/>} icon={<Boxes size={20}/>}/><KPI label="Wallet balance" value={<AnimatedNumber value={data.walletBalance} prefix="₹"/>} icon={<IndianRupee size={20}/>}/></div>}
    {data?.runs.length===0&&<Empty>No dispatch runs assigned.</Empty>}
    {!!data?.runs.length&&<SharedTabBar label={t("Run status","போக்குவரத்து நிலை")} value={filter} onChange={setFilter} options={[
      {value:"all",label:t("All runs","அனைத்து வழிகள்")},{value:"active",label:t("Active","செயலில்")},{value:"delivered",label:t("Delivered","வழங்கப்பட்டது")},
    ]}/>}
    {data&&!!data.runs.length&&!visible.length&&<Empty>{t("No matching runs","பொருந்தும் வழிகள் இல்லை")}</Empty>}
    <StaggerGrid className="run-list">{visible.map((run,index)=><InteractiveCard className="panel run-card" index={index} key={run.id}>
      <div className="detail-row"><div><p className="eyebrow">{run.runCode}</p><h3 className="run-route">{run.originCluster}<ArrowRight size={16}/>{run.destinationHub}</h3></div><span className={"tag"+(run.status==="ASSIGNED"?" amber":"")}>{humanize(run.status)}</span></div>
      <div className="chips"><span className="tag neutral">{run.vehicleNumber??"Vehicle pending"}</span><span className="tag neutral">{run.orders.length} orders</span><span className="tag neutral">{kilograms(run.totalWeightKg)}</span><span className="tag neutral">{calendar(run.pickupTime)} IST</span></div>
      <SupplyRouteTracker run={run}/>
      {run.orders.length>0&&<div className="table-scroll"><table><thead><tr><th>Order</th><th>Grower</th><th>Crop / weight</th><th>Delivery address</th></tr></thead><tbody>{run.orders.map(order=><tr key={order.id}><td>{order.orderCode}</td><td>{order.farmer.name}<small>{order.farmer.village}</small></td><td>{order.items.map(item=><span className="block" key={item.id}>{item.cropName} · {kilograms(item.quantityKg)}</span>)}</td><td>{order.deliveryAddress}</td></tr>)}</tbody></table></div>}
      <div className="inline-actions"><TactileButton className="button secondary compact" onClick={()=>setSelection({run,action:false})}><QrCode size={15}/>Batch QR</TactileButton>{run.status!=="DELIVERED"&&<TactileButton className="button primary compact" onClick={()=>setSelection({run,action:true})}>{run.status==="ASSIGNED"?"Scan & pick up":"Confirm delivery & release escrow"}</TactileButton>}</div>
    </InteractiveCard>)}</StaggerGrid>
    {selection&&<RunDialog key={selection.run.id+selection.action} {...selection} onClose={()=>setSelection(null)} onDone={finish}/>}
  </div>;
}
function RunDialog({run,action,onClose,onDone}:{run:Run;action:boolean;onClose:()=>void;onDone:(result:RunResult)=>void}) {
  const [code,setCode] = useState("");
  const [validation,setValidation] = useState("");
  const [camera,setCamera] = useState(false);
  const [cameraError,setCameraError] = useState("");
  const [verified,setVerified]=useState(false);
  const timer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const reduced=useReducedMotion();
  useEffect(()=>()=>{if(timer.current)clearTimeout(timer.current);},[]);
  const video = useRef<HTMLVideoElement>(null);
  const advance = useWrite((input:Parameters<typeof api.advance>[1])=>api.advance(run.id,input),result=>{
    setVerified(true);
    if(reduced) onDone(result);
    else timer.current=setTimeout(()=>onDone(result),260);
  });
  const next = run.status==="ASSIGNED"?"PICKED_UP":"DELIVERED";
  useEffect(()=>{
    if (!camera) return;
    const Browser = window as Window & {BarcodeDetector?:Constructor};
    const Detector = Browser.BarcodeDetector;
    if (!Detector || !navigator.mediaDevices) {
      setCameraError("Camera scanning is unavailable. Enter the batch code.");
      setCamera(false);
      return;
    }
    let cancelled = false;
    let stream:MediaStream|undefined;
    let timer:ReturnType<typeof setTimeout>|undefined;
    async function scan() {
      try {
        if(!Detector) return;
        const detector = new Detector({formats:["qr_code"]});
        stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}}});
        if (cancelled || !video.current) {stream.getTracks().forEach(track=>track.stop());return;}
        video.current.srcObject = stream;
        await video.current.play();
        async function read() {
          if (cancelled || !video.current) return;
          try {
            const [result] = await detector.detect(video.current);
            if (cancelled) return;
            if (result) {setCode(batchValue(result.rawValue));setCamera(false);return;}
            timer=setTimeout(read,250);
          } catch {
            if (!cancelled) {setCameraError("Scan failed. Enter the batch code.");setCamera(false);}
          }
        }
        await read();
      } catch {
        if (!cancelled) {setCameraError("Could not open the camera. Enter the batch code.");setCamera(false);}
      }
    }
    void scan();
    return ()=>{cancelled=true;clearTimeout(timer);stream?.getTracks().forEach(track=>track.stop());};
  },[camera]);
  if (!action) return <Modal title="Batch QR" onClose={onClose}><p className="muted">{run.runCode}</p><BatchQr value={run.batchQrCode} scanning/></Modal>;
  return <Modal title={next==="PICKED_UP"?"Verify pickup":"Verify delivery"} onClose={onClose}><p className="muted">{run.runCode}</p>
    <form className="form-stack" onSubmit={event=>readForm(event,runSchema,()=>({status:next,batchQrCode:batchValue(code)}),value=>advance.mutate(value),setValidation)}>
      <label>Batch code<input required value={code} onChange={event=>setCode(event.target.value)} placeholder="BATCH-UZH-…"/></label>
      <TactileButton className="button secondary" disabled={verified} onClick={()=>{setCameraError("");setCamera(!camera);}}><Camera size={16}/>{camera?"Stop camera":"Scan with camera"}</TactileButton>
      {camera?<div className="camera-frame"><video ref={video} muted playsInline aria-label="Batch camera preview" className="w-full rounded-lg"/><ScanOverlay scanning verified={verified}/></div>:
        <BatchQr value={run.batchQrCode} scanning verified={verified} showCode={false}/>}
      <Message error={validation||advance.error||cameraError}/><TactileButton type="submit" className="button primary" disabled={advance.isPending||verified}>{next==="PICKED_UP"?"Confirm pickup":"Confirm & release escrow"}</TactileButton>
    </form>
  </Modal>;
}
function batchValue(value:string) {
  try {
    return new URL(value).pathname.match(/^\/trace\/([a-z0-9-]+)$/i)?.[1]??value;
  } catch {
    return value;
  }
}
