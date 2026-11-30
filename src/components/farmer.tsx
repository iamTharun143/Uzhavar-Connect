"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { AudioLines, Boxes, IndianRupee, Mic, Plus, ShieldCheck, TrendingUp, Wallet } from "lucide-react";
import { Bar,BarChart,CartesianGrid,Legend,ResponsiveContainer,Tooltip,XAxis,YAxis } from "recharts";
import { useEffect,useRef,useState } from "react";
import { api,type Listing,type Lot,type ParsedCrop,type Profile } from "@/lib/api-client";
import type { PhotoGrade,PhotoInput } from "@/lib/phase-two-api";
import { categories,crops } from "@/lib/catalog";
import { calendar,harvestAge,humanize,inr,kilograms } from "@/lib/format";
import { bulkSchema,listingPatchSchema,listingSchema,voiceSchema } from "@/lib/schemas";
import { Empty,field,KPI,Message,Modal,PageIntro,QueryNotice,readForm,useLocale,useWrite } from "./shared";
import { LotInquiry } from "./phase-two/inquiries";
import { VerificationBanner,useFarmerKyc } from "./phase-two/kyc";
import { QualityPhoto } from "./phase-two/photo";
import { AnimatedNumber,InteractiveCard,TactileButton } from "./motion/primitives";
import { SimulatorStrip } from "./motion/simulator";
import { VoiceExtraction,VoiceWaveform } from "./motion/voice";
import { EscrowReleaseEffect } from "./motion/settlement";
import { LiveBid,rankLots } from "./motion/bid";

type Recognition = {lang:string;interimResults:boolean;onresult:((event:{results:ArrayLike<ArrayLike<{transcript:string}>&{isFinal?:boolean}>})=>void)|null;onerror:((event:{error:string})=>void)|null;onend:(()=>void)|null;start:()=>void;abort:()=>void};
const samples = ["200 kilo siriya vengayam kilo 48","150 kg nattu tomato at 32","75 கிலோ வெண்டைக்காய் ₹36"];
type CropDraft = Pick<ParsedCrop,"cropName"|"tamilName"|"category"> & Partial<ParsedCrop>;
export function Farmer({user,initialCrop}:{user:Profile;initialCrop?:CropDraft}) {
  const {t} = useLocale();
  const farmer = useFarmerKyc(user);
  const {name,district} = farmer;
  const verified = farmer.kycStatus==="VERIFIED";
  const analytics = useQuery({queryKey:["analytics"],queryFn:api.analytics,refetchInterval:8000});
  const inventory = useQuery({queryKey:["listings","mine"],queryFn:()=>api.listings("mine=true")});
  const rates = useQuery({queryKey:["rates"],queryFn:api.rates});
  const lots = useQuery({queryKey:["lots"],queryFn:api.lots,refetchInterval:8000});
  const orders = useQuery({queryKey:["orders"],queryFn:api.orders});
  const [draft,setDraft] = useState<ParsedCrop|null>(null);
  const [editor,setEditor] = useState<"listing"|"lot"|null>(initialCrop&&verified?"listing":null);
  const [listingDraft,setListingDraft] = useState<CropDraft|null>(initialCrop??null);
  const [inquiry,setInquiry] = useState<Lot|null>(null);
  const [editStock,setEditStock] = useState<Listing|null>(null);
  const [text,setText] = useState("");
  const [voiceLanguage,setVoiceLanguage] = useState("ta-IN");
  const [listening,setListening] = useState(false);
  const [sampling,setSampling] = useState(false);
  const [extractedText,setExtractedText] = useState("");
  const sampleTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const speech=useRef<Recognition|null>(null);
  useEffect(()=>()=>{if(sampleTimer.current)clearTimeout(sampleTimer.current);speech.current?.abort();},[]);
  const [voiceError,setVoiceError] = useState("");
  const [notice,setNotice] = useState("");
  const parse = useWrite(api.parse,setDraft);
  const quickPublish = useWrite(api.publish,()=>{setDraft(null);setText("");setNotice("Listing published");});
  const status = useWrite(({id,next}:{id:string;next:Listing["status"]})=>api.updateListing(id,{status:next}));
  const accept = useWrite((id:string)=>api.accept(id),result=>setNotice(result.order.orderCode+" confirmed"));
  const data = analytics.data;
  const localRates = rates.data?.rates.filter(rate=>rate.district===district)??[];
  const displayRates = [...localRates,...(rates.data?.rates??[]).filter(rate=>rate.district!==district)].slice(0,6);
  const scenarios=[...new Map([...displayRates].reverse().map(rate=>[rate.cropName,rate])).values()].map(rate=>{
    const listing=inventory.data?.listings.find(row=>row.cropName===rate.cropName);
    return {id:rate.id,cropName:rate.cropName,tamilName:rate.tamilName,farm:listing?.farmerPricePerKg??rate.wholesaleRatePerKg,
      transit:listing?.logisticsFeePerKg??5,platform:listing?.platformFeePerKg??2,retail:listing?.retailComparePricePerKg??rate.cityRetailRatePerKg};
  });
  function parseText(transcript:string) {
    const result = voiceSchema.safeParse({transcript});
    setVoiceError(result.success?"":result.error.issues[0].message);
    setDraft(null);
    if (result.success) {setExtractedText(result.data.transcript);parse.mutate(result.data.transcript);}
  }
  function sample(transcript:string) {
    setText(transcript);setSampling(true);setDraft(null);setVoiceError("");
    sampleTimer.current=setTimeout(()=>{setSampling(false);parseText(transcript);},850);
  }
  function listen() {
    const browser = window as Window & {SpeechRecognition?:new()=>Recognition;webkitSpeechRecognition?:new()=>Recognition};
    const Speech = browser.SpeechRecognition??browser.webkitSpeechRecognition;
    if (!Speech) {setVoiceError("Speech recognition is unavailable. Use a sample or enter a transcript.");return;}
    setDraft(null);
    const recognition = new Speech();
    speech.current=recognition;
    recognition.lang=voiceLanguage;
    recognition.interimResults=true;
    recognition.onresult=event=>{
      const result=event.results[event.results.length-1];
      const transcript=result?.[0]?.transcript;
      if (transcript) {setText(transcript);if(result.isFinal!==false)parseText(transcript);}
    };
    recognition.onerror=event=>{if(event.error!=="aborted")setVoiceError("Microphone: "+event.error+". Try English or enter a transcript.");setListening(false);};
    recognition.onend=()=>setListening(false);
    setVoiceError("");
    try {recognition.start();setListening(true);}
    catch {setVoiceError("The microphone could not start.");}
  }
  return <div className="stack"><PageIntro label={t("Farmer workspace","உழவர் பணியிடம்")} title={t("Farm overview","பண்ணை விவரம்")} aside={<button className="button primary" disabled={!verified} onClick={()=>{setListingDraft(null);setEditor("listing");}}><Plus size={17}/>{t("New listing","புதிய பதிவு")}</button>}><p className="subtext">{name} · {district}</p></PageIntro>
    <VerificationBanner user={farmer}/>
    {notice&&<p className="notice" role="status">{notice}</p>}
    <QueryNotice loading={analytics.isPending} error={analytics.error}/>
    {data&&<div className="kpis"><KPI accent label={t("Direct earnings","நேரடி வருவாய்")} value={<AnimatedNumber value={data.directEarnings} prefix="₹"/>} icon={<IndianRupee size={20}/>}/><KPI label={t("Extra vs. middleman","கூடுதல் வருவாய்")} value={<AnimatedNumber value={data.extraEarnings} prefix={data.extraEarnings>0?"+₹":"₹"}/>} icon={<TrendingUp size={20}/>}/><KPI label={t("Held in escrow","வைப்பில் உள்ளது")} value={<AnimatedNumber value={data.escrowHeld} prefix="₹"/>} icon={<ShieldCheck size={20}/>}/><KPI label={t("Live stock","கையிருப்பு")} value={<AnimatedNumber value={data.liveStock} suffix=" kg"/>} icon={<Boxes size={20}/>}/></div>}
    <SimulatorStrip scenarios={scenarios}/>
    <section className="panel voice-panel"><div className="voice-head"><h2><AudioLines size={23}/>{t("Voice listing","குரல் பதிவு")}</h2><span className="tag">Tamil · English</span></div>
      <form className="voice-entry" onSubmit={event=>{event.preventDefault();parseText(text);}}><input aria-label="Crop transcript" value={text} onChange={event=>setText(event.target.value)} placeholder="Crop, weight and price per kg"/>
        <TactileButton className="button secondary" onClick={listening?()=>speech.current?.abort():listen} disabled={sampling}><Mic size={16}/>{listening?t("Stop listening","கேட்பதை நிறுத்து"):t("Speak","பேசு")}</TactileButton>
        <select aria-label="Speech language" style={{width:"auto"}} value={voiceLanguage} onChange={event=>setVoiceLanguage(event.target.value)}><option value="ta-IN">தமிழ்</option><option value="en-IN">English</option></select>
        <TactileButton type="submit" className="button primary" disabled={parse.isPending||sampling||listening}>Parse</TactileButton></form>
      <VoiceWaveform mode={listening?"mic":sampling?"sample":"idle"}/>
      <div className="chips">{samples.map(text=><TactileButton className="chip" key={text} disabled={parse.isPending||sampling||listening} onClick={()=>sample(text)}>{text}</TactileButton>)}</div>
      <Message error={voiceError||parse.error||quickPublish.error}/>
      {draft&&<VoiceExtraction key={extractedText} transcript={extractedText} draft={draft}><div className="inline-actions">
        <TactileButton className="button secondary compact" disabled={!verified} onClick={()=>{setListingDraft(draft);setEditor("listing");}}>Edit</TactileButton>
        <TactileButton className="button primary compact" disabled={!verified||quickPublish.isPending} onClick={()=>quickPublish.mutate({...draft,grade:"GRADE_A",farmingType:"REGULAR",harvestedAt:new Date().toISOString()})}>Publish listing</TactileButton>
      </div></VoiceExtraction>}
    </section>
    <div className="split-grid"><section className="panel"><div className="section-head"><h2>{t("Farm earnings","பண்ணை வருவாய்")}</h2><span className="tag neutral">Last 7 days</span></div>
      {data&&<><div className="chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={data.series.map(point=>({...point,day:point.day.slice(5)}))} margin={{left:4,top:8,right:3,bottom:0}}><CartesianGrid stroke="#ecebe3" vertical={false}/><XAxis dataKey="day" tickLine={false} axisLine={false} tick={{fontSize:11}}/><YAxis width={48} tickLine={false} axisLine={false} tick={{fontSize:10}}/><Tooltip formatter={value=>inr(Number(value))}/><Legend wrapperStyle={{fontSize:11}}/><Bar isAnimationActive={false} dataKey="direct" name="Direct" fill="#397858" radius={[4,4,0,0]}/><Bar isAnimationActive={false} dataKey="middleman" name="Middleman estimate" fill="#d8a45f" radius={[4,4,0,0]}/></BarChart></ResponsiveContainer></div><div className="detail-row"><span className="inline-actions"><Wallet size={16}/> Wallet balance</span><strong className="wallet-value"><EscrowReleaseEffect balance={data.walletBalance}/></strong></div></>}
    </section>
    <section className="panel"><div className="section-head"><h2>{t("TN mandi rates","தமிழ்நாடு சந்தை விலை")}</h2><span className="tag neutral">{displayRates.some(rate=>rate.observedAt)?"Latest observations":"Demo benchmarks"}</span></div><QueryNotice loading={rates.isPending} error={rates.error}/><div className="table-scroll"><table><thead><tr><th>Crop</th><th>Wholesale/kg</th><th>City retail/kg</th></tr></thead><tbody>{displayRates.map(rate=><tr key={rate.id}><td>{rate.cropName}<small>{rate.district} · {rate.observedAt?calendar(rate.observedAt):rate.source}</small></td><td>{inr(rate.wholesaleRatePerKg)}</td><td>{inr(rate.cityRetailRatePerKg)}</td></tr>)}</tbody></table></div></section></div>
    <section className="panel"><div className="section-head"><h2>{t("Harvest inventory","அறுவடை கையிருப்பு")}</h2><span className="tag">{inventory.data?.listings.length??0} listings</span></div><QueryNotice loading={inventory.isPending} error={inventory.error}/><Message error={status.error}/>{inventory.data?.listings.length===0&&<Empty>Publish your first harvest.</Empty>}
      {!!inventory.data?.listings.length&&<div className="table-scroll"><table><thead><tr><th>Crop</th><th>Available</th><th>Farm price/kg</th><th>Harvested</th><th>Availability</th><th></th></tr></thead><tbody>{inventory.data.listings.map(item=><tr key={item.id}><td><strong>{item.cropName}</strong><small lang="ta">{item.tamilName}</small></td><td>{kilograms(item.availableKg)}</td><td>{inr(item.farmerPricePerKg)}</td><td>{harvestAge(item.harvestedAt)}</td><td><button className={"tag "+(item.status==="LOW_STOCK"?"amber":item.status==="SOLD_OUT"?"neutral":"")} disabled={status.isPending||item.availableKg===0} aria-label={"Change availability for "+item.cropName} onClick={()=>status.mutate({id:item.id,next:item.status==="IN_STOCK"?"LOW_STOCK":item.status==="LOW_STOCK"?"SOLD_OUT":"IN_STOCK"})}>{humanize(item.status)}</button></td><td><button className="button secondary compact" onClick={()=>setEditStock(item)}>Edit stock</button></td></tr>)}</tbody></table></div>}
    </section>
    <div className="split-grid"><section className="panel"><div className="section-head"><h2>B2B bids</h2><button className="button secondary compact" disabled={!verified} onClick={()=>setEditor("lot")}><Plus size={15}/>New lot</button></div><QueryNotice loading={lots.isPending} error={lots.error}/><Message error={accept.error}/>{lots.data?.lots.length===0&&<Empty>No bulk lots.</Empty>}
      {rankLots(lots.data?.lots??[]).map((lot,index)=><InteractiveCard className="detail-row farmer-bid-row py-2" index={index} layout="position" key={lot.id}><div><strong>{lot.cropName}</strong><p className="muted">{kilograms(lot.quantityKg)} · {lot.currentHighestBidPerKg?<><LiveBid value={lot.currentHighestBidPerKg}/> /kg bid</>:"No bids"}</p></div><div className="inline-actions"><button className="button secondary compact" onClick={()=>setInquiry(lot)}>{t("Inquiry","விசாரணை")}</button>{lot.status==="OPEN"&&lot.currentHighestBidPerKg&&Date.parse(lot.expiresAt)>Date.now()?<button className="button secondary compact" disabled={accept.isPending} onClick={()=>accept.mutate(lot.id)}>Accept bid</button>:<span className="tag neutral">{Date.parse(lot.expiresAt)<=Date.now()&&lot.status==="OPEN"?"Expired":humanize(lot.status)}</span>}</div></InteractiveCard>)}
    </section><section className="panel"><div className="section-head"><h2>Incoming orders</h2><Link className="button secondary compact" href="/orders">All orders</Link></div><QueryNotice loading={orders.isPending} error={orders.error}/>
      {orders.data?.orders.filter(order=>order.status!=="DELIVERED").slice(0,5).map(order=><div className="detail-row py-2" key={order.id}><strong>{order.orderCode}</strong><span>{inr(order.farmerPayoutAmount)}</span><span className="tag">{humanize(order.status)}</span></div>)}
      {orders.data?.orders.every(order=>order.status==="DELIVERED")&&<Empty>No active orders.</Empty>}
    </section></div>
    <section className="panel"><div className="section-head"><h2>UPI settlements</h2><span className="tag neutral">Demo ledger</span></div>{data?.ledger.length===0&&<Empty>No settlements yet.</Empty>}{!!data?.ledger.length&&<div className="table-scroll"><table><thead><tr><th>Order</th><th>Released</th><th>Reference</th><th>Amount</th></tr></thead><tbody>{data.ledger.map(entry=><tr key={entry.id}><td>{entry.order.orderCode}</td><td>{calendar(entry.createdAt)}</td><td>{entry.note}</td><td><strong>{inr(entry.amount)}</strong></td></tr>)}</tbody></table></div>}</section>
    {editor==="listing"&&<ListingEditor draft={listingDraft} onClose={()=>setEditor(null)} onDone={()=>{setEditor(null);setDraft(null);setNotice("Listing published");}}/>}
    {editor==="lot"&&<LotEditor onClose={()=>setEditor(null)} onDone={()=>{setEditor(null);setNotice("Bulk lot published");}}/>}
    {editStock&&<StockEditor item={editStock} onClose={()=>setEditStock(null)}/>}
    {inquiry&&<LotInquiry farmer lot={inquiry} onClose={()=>setInquiry(null)}/>}
  </div>;
}
function CropFields({draft}:{draft?:CropDraft|null}) {
  const {t} = useLocale();
  const [crop,setCrop] = useState(draft?.cropName??"");
  const [tamil,setTamil] = useState(draft?.tamilName??"");
  const [category,setCategory] = useState(draft?.category??"VEGETABLES");
  return <><datalist id="known-crops">{crops.map(item=><option key={item.slug} value={item.cropName}/>)}</datalist><div className="form-row"><label>{t("Crop name","பயிர் பெயர்")}<input name="crop" list="known-crops" required value={crop} onChange={event=>{const name=event.target.value;setCrop(name);const known=crops.find(item=>item.cropName===name);if(known){setTamil(known.tamilName);setCategory(known.category);}}}/></label><label>{t("Tamil name","தமிழ் பெயர்")}<input name="tamil" required value={tamil} onChange={event=>setTamil(event.target.value)}/></label></div><input type="hidden" name="catalogCategory" value={category}/></>;
}
function ListingEditor({draft,onClose,onDone}:{draft:CropDraft|null;onClose:()=>void;onDone:()=>void}) {
  const {t} = useLocale();
  const [validation,setValidation] = useState("");
  const [photo,setPhoto] = useState<PhotoInput>();
  const [quality,setQuality] = useState<PhotoGrade>();
  const publish = useWrite(api.publish,onDone);
  return <Modal title={t("Publish harvest","அறுவடையைப் பதிவிடு")} onClose={onClose}><form className="form-stack" onSubmit={event=>readForm(event,listingSchema,data=>({cropName:field(data,"crop"),tamilName:field(data,"tamil"),category:field(data,"category")||field(data,"catalogCategory"),grade:quality?.grade??field(data,"grade"),farmingType:field(data,"farming"),availableKg:Number(data.get("kg")),farmerPricePerKg:Number(data.get("price")),harvestedAt:field(data,"harvest")?new Date(field(data,"harvest")).toISOString():new Date().toISOString(),photo}),value=>publish.mutate(value),setValidation)}>
    <CropFields draft={draft}/><div className="form-row"><label>{t("Category","வகை")}<select name="category" defaultValue={draft?.category??""}><option value="">{t("Use crop category","பயிர் வகையைப் பயன்படுத்து")}</option>{categories.map(item=><option value={item} key={item}>{humanize(item)}</option>)}</select></label><label>{t("Farming method","விவசாய முறை")}<select name="farming"><option value="REGULAR">Regular</option><option value="NATURAL">Natural</option><option value="ORGANIC">Organic</option></select></label></div>
    <div className="form-row"><label>{t("Available kg","கையிருப்பு கிலோ")}<input name="kg" type="number" min={1} max={10000} defaultValue={draft?.availableKg} required/></label><label>{t("Farm price ₹/kg","பண்ணை விலை ₹/கிலோ")}<input name="price" type="number" min={1} max={10000} defaultValue={draft?.farmerPricePerKg} required/></label></div>
    <div className="form-row"><label>{t("Harvested at","அறுவடை நேரம்")}<input name="harvest" type="datetime-local"/></label><label>{t("Grade","தரம்")}<select name="grade" key={quality?.grade??"manual"} disabled={!!quality} defaultValue={quality?.grade??"GRADE_A"}><option value="GRADE_A">{t("Grade A","தரம் A")}</option><option value="GRADE_B">{t("Grade B","தரம் B")}</option><option value="GRADE_C">{t("Grade C","தரம் C")}</option></select></label></div>
    <QualityPhoto photo={photo} result={quality} onChange={(source,result)=>{setPhoto(source);setQuality(result);}}/>
    <Message error={validation||publish.error}/><button className="button primary" disabled={publish.isPending||!!photo&&!quality}>{t("Publish listing","பதிவை வெளியிடு")}</button>
  </form></Modal>;
}
function LotEditor({onClose,onDone}:{onClose:()=>void;onDone:()=>void}) {
  const [validation,setValidation] = useState("");
  const publish = useWrite(api.publishLot,onDone);
  return <Modal title="Publish bulk lot" onClose={onClose}><form className="form-stack" onSubmit={event=>readForm(event,bulkSchema,data=>({cropName:field(data,"crop"),tamilName:field(data,"tamil"),quantityKg:Number(data.get("kg")),floorPricePerKg:Number(data.get("floor")),grade:field(data,"grade"),isSurplusRescue:data.has("rescue"),harvestedAt:new Date().toISOString(),expiresAt:new Date(field(data,"expires")).toISOString()}),value=>publish.mutate(value),setValidation)}>
    <CropFields/><div className="form-row"><label>Quantity kg<input name="kg" type="number" min={1} max={10000} required/></label><label>Floor ₹/kg<input name="floor" type="number" min={1} max={10000} required/></label></div><div className="form-row"><label>Cutoff<input type="datetime-local" name="expires" required/></label><label>Grade<select name="grade"><option value="GRADE_A">Grade A</option><option value="GRADE_B">Grade B</option></select></label></div><label className="check"><input name="rescue" type="checkbox"/>Surplus harvest rescue</label>
    <Message error={validation||publish.error}/><button className="button primary" disabled={publish.isPending}>Publish bulk lot</button>
  </form></Modal>;
}
function StockEditor({item,onClose}:{item:Listing;onClose:()=>void}) {
  const {t} = useLocale();
  const [validation,setValidation] = useState("");
  const update = useWrite((input:Parameters<typeof api.updateListing>[1])=>api.updateListing(item.id,input),onClose);
  return <Modal title={item.cropName+" stock"} onClose={onClose}><form className="form-stack" onSubmit={event=>readForm(event,listingPatchSchema,data=>({availableKg:Number(data.get("kg")),farmerPricePerKg:Number(data.get("price"))}),value=>update.mutate(value),setValidation)}>
    <div className="form-row"><label>{t("Available kg","கையிருப்பு கிலோ")}<input name="kg" type="number" min={0} max={10000} defaultValue={item.availableKg} required/></label><label>{t("Farm price ₹/kg","பண்ணை விலை ₹/கிலோ")}<input name="price" type="number" min={1} max={10000} defaultValue={item.farmerPricePerKg} required/></label></div><Message error={validation||update.error}/><button className="button primary" disabled={update.isPending}>Save stock</button>
  </form></Modal>;
}
