"use client";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays,Leaf,PackageCheck } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { crops } from "@/lib/catalog";
import { calendar,inr } from "@/lib/format";
import { days,subscriptionSchema,tiers } from "@/lib/phase-two";
import { upgrade,type Contents,type Subscription } from "@/lib/phase-two-api";
import { Empty,field,Message,Modal,PageIntro,QueryNotice,readForm,useLocale,useWrite } from "../shared";

type Tier = keyof typeof tiers;
const tierKeys = Object.keys(tiers) as Tier[];
type Notice = {message:string;orders?:boolean};
function CropContents({contents}:{contents:Contents}) {
  const {t} = useLocale();
  return <ul className="basket-contents">{contents.map(row=><li key={row.cropName}><span>{t(row.cropName,row.tamilName)}</span><strong>{row.quantityKg} {t("kg","கிலோ")}</strong></li>)}</ul>;
}
export function Baskets() {
  const {t} = useLocale();
  const query = useQuery({queryKey:["baskets"],queryFn:upgrade.subscriptions});
  const [edit,setEdit] = useState<{tier:Tier;existing?:Subscription}|null>(null);
  const [notice,setNotice] = useState<Notice|null>(null);
  const [dispatch,setDispatch] = useState<Subscription|null>(null);
  return <div className="stack phase-page">
    <PageIntro label={t("Seasonal produce","பருவ விளைபொருட்கள்")} title={t("Weekly farm baskets","வாராந்திர பண்ணைக் கூடைகள்")}/>
    {notice&&<p role="status" className="notice">{notice.message}{notice.orders&&<> · <Link href="/orders">{t("View orders","ஆர்டர்களைப் பார்")}</Link></>}</p>}
    <QueryNotice loading={query.isPending} error={query.error}/>
    {query.data&&<><div className="basket-grid">{tierKeys.map((key,index)=>{
      const tier = tiers[key];
      const contents = query.data.previews[key]??[];
      const full = contents.reduce((total,row)=>total+row.quantityKg,0)===tier.kg;
      return <article className="panel basket-plan" key={key}>
        <div className="detail-row"><span className="basket-icon">{index===2?<Leaf size={21}/>:<PackageCheck size={21}/>}</span><span className="tag neutral">{tier.kg} {t("kg / week","கிலோ / வாரம்")}</span></div>
        <h2>{t(tier.en,tier.ta)}</h2><div className="price-line"><strong>{inr(tier.price)}</strong><small>{t("per week","வாரத்திற்கு")}</small></div>
        <div className="detail-row"><span>{t("Farmer share","விவசாயி பங்கு")}</span><strong className="text-green">{inr(tier.farm)}</strong></div>
        <meter min={0} max={tier.price} value={tier.farm} aria-label={t("Farmer share","விவசாயி பங்கு")}/>
        <h3>{t("Current contents","தற்போதைய பொருட்கள்")}</h3>
        {contents.length?<CropContents contents={contents}/>:<Empty>{t("Stock unavailable","இருப்பு கிடைக்கவில்லை")}</Empty>}
        {!full&&<small>{t("Awaiting more stock","மேலும் இருப்பு தேவை")}</small>}
        <button className="button primary" onClick={()=>setEdit({tier:key})}>{t("Start subscription","சந்தாவைத் தொடங்கு")}</button>
      </article>;
    })}</div>
      <section className="panel"><div className="section-head"><h2>{t("Your subscriptions","உங்கள் சந்தாக்கள்")}</h2><span className="tag">{query.data.subscriptions.length}</span></div>
        {query.data.subscriptions.length===0&&<Empty>{t("No subscriptions yet","சந்தாக்கள் இல்லை")}</Empty>}
        <div className="subscription-list">{query.data.subscriptions.map(sub=><ActiveBasket key={sub.id} sub={sub} demo={query.data.demo} edit={()=>setEdit({tier:sub.tier,existing:sub})} dispatch={()=>setDispatch(sub)}/>)}</div>
      </section>
    </>}
    {edit&&<BasketEdit {...edit} onClose={()=>setEdit(null)} onSuccess={()=>{
      setNotice({message:edit.existing?t("Subscription updated","சந்தா புதுப்பிக்கப்பட்டது"):t("Subscription started","சந்தா தொடங்கப்பட்டது")});setEdit(null);
    }}/>}
    {dispatch&&<DispatchDialog sub={dispatch} onClose={()=>setDispatch(null)} onDone={count=>{setDispatch(null);setNotice({message:count+" "+t("basket orders created","கூடை ஆர்டர்கள் உருவாக்கப்பட்டன"),orders:true});}}/>}
  </div>;
}

function ActiveBasket({sub,demo,edit,dispatch}:{sub:Subscription;demo:boolean;edit:()=>void;dispatch:()=>void}) {
  const {t} = useLocale();
  const toggle = useWrite((status:"ACTIVE"|"PAUSED")=>upgrade.changeSubscription(sub.id,{status}));
  const active = sub.status==="ACTIVE";
  const demoReady = !sub.lastDemoDispatchAt || Date.now()-Date.parse(sub.lastDemoDispatchAt)>=86400000;
  return <article className="subscription-row">
    <div className="detail-row"><h3>{t(tiers[sub.tier].en,tiers[sub.tier].ta)}</h3><span className={"tag "+(active?"":"amber")}>{active?t("Active","செயலில்"):t("Paused","இடைநிறுத்தப்பட்டது")}</span></div>
    <div className="inline-actions muted"><CalendarDays size={16}/>{t("Next delivery","அடுத்த விநியோகம்")} · {calendar(sub.nextDeliveryAt)} IST · {t(days[sub.deliveryDay][0],days[sub.deliveryDay][1])}</div>
    <div className="chips">{sub.excludedCrops.map(name=><span className="tag neutral" key={name}>{t("Exclude","விலக்கு")} · {t(name,crops.find(crop=>crop.cropName===name)?.tamilName??name)}</span>)}</div>
    <details><summary>{t("Next basket contents","அடுத்த கூடை பொருட்கள்")}</summary><CropContents contents={sub.contents}/></details>
    <div className="inline-actions">
      <button className="button secondary compact" onClick={edit}>{t("Edit preferences","விருப்பங்களைத் திருத்து")}</button>
      <button className="button secondary compact" disabled={toggle.isPending} onClick={()=>toggle.mutate(active?"PAUSED":"ACTIVE")}>{active?t("Pause","இடைநிறுத்து"):t("Resume","தொடர்")}</button>
      {demo&&<button className="button primary compact" disabled={!active||!demoReady} onClick={dispatch}>{t("Run weekly dispatch (demo)","வாராந்திர அனுப்புதல் (மாதிரி)")}</button>}
    </div><Message error={toggle.error}/>
  </article>;
}
function BasketEdit({tier,existing,onClose,onSuccess}:{tier:Tier;existing?:Subscription;onClose:()=>void;onSuccess:()=>void}) {
  const {t} = useLocale();
  const [excluded,setExcluded] = useState(existing?.excludedCrops??[]);
  const [error,setError] = useState("");
  const save = useWrite((input:Parameters<typeof upgrade.subscribe>[0])=>{
    if (!existing) return upgrade.subscribe(input);
    const {tier:_,...changes} = input;
    return upgrade.changeSubscription(existing.id,changes);
  },onSuccess);
  return <Modal title={existing?t("Basket preferences","கூடை விருப்பங்கள்"):t(tiers[tier].en,tiers[tier].ta)} onClose={onClose}>
    <form className="form-stack" onSubmit={event=>readForm(event,subscriptionSchema,data=>({
      tier,deliveryDay:field(data,"day"),excludedCrops:excluded,deliveryAddress:field(data,"address"),
    }),value=>save.mutate(value),setError)}>
      <label>{t("Delivery day","விநியோக நாள்")}<select name="day" aria-label={t("Delivery day","விநியோக நாள்")} defaultValue={existing?.deliveryDay??"SATURDAY"}>{Object.entries(days).map(([key,[en,ta]])=><option key={key} value={key}>{t(en,ta)}</option>)}</select></label>
      <label>{t("Delivery address","விநியோக முகவரி")}<textarea name="address" required minLength={8} maxLength={240} defaultValue={existing?.deliveryAddress}/></label>
      <fieldset className="role-fieldset"><legend>{t("Exclude up to 3 crops","3 பயிர்கள் வரை தவிர்")} · {excluded.length}/3</legend>
        <div className="chips">{crops.map(crop=>{
          const selected = excluded.includes(crop.cropName);
          return <button className="chip" type="button" key={crop.slug} aria-pressed={selected} disabled={!selected&&excluded.length===3}
            onClick={()=>setExcluded(selected?excluded.filter(name=>name!==crop.cropName):[...excluded,crop.cropName])}>{t(crop.cropName,crop.tamilName)}</button>;
        })}</div>
      </fieldset>
      <Message error={error||save.error}/><button className="button primary" disabled={save.isPending}>{existing?t("Save preferences","விருப்பங்களைச் சேமி"):t("Start subscription","சந்தாவைத் தொடங்கு")}</button>
    </form>
  </Modal>;
}
function DispatchDialog({sub,onClose,onDone}:{sub:Subscription;onClose:()=>void;onDone:(count:number)=>void}) {
  const {t} = useLocale();
  const dispatch = useWrite(()=>upgrade.dispatch(sub.id,sub.nextDeliveryAt),result=>onDone(result.orders.length));
  return <Modal title={t("Dispatch demo basket","மாதிரி கூடையை அனுப்பு")} onClose={onClose}>
    <div className="detail-row"><strong>{t(tiers[sub.tier].en,tiers[sub.tier].ta)}</strong><span>{inr(sub.weeklyPrice)}</span></div>
    <CropContents contents={sub.contents}/>
    <span className="tag neutral">{t("Simulated UPI escrow","மாதிரி UPI பிணை")}</span><Message error={dispatch.error}/>
    <button className="button primary" disabled={dispatch.isPending} onClick={()=>dispatch.mutate(undefined)}>{t("Confirm demo dispatch","மாதிரி அனுப்புதலை உறுதிசெய்")}</button>
  </Modal>;
}
