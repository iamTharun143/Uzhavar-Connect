"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Clock,Gavel,Leaf,MapPin } from "lucide-react";
import { useState } from "react";
import { api,type Lot } from "@/lib/api-client";
import { cropFor,cropImage } from "@/lib/catalog";
import { calendar,humanize,inr,kilograms } from "@/lib/format";
import { acceptSchema,bidSchema } from "@/lib/schemas";
import { LotInquiry } from "./phase-two/inquiries";
import { Countdown,Empty,field,Message,Modal,PageIntro,ProduceImage,QueryNotice,readForm,useLocale,useWrite } from "./shared";
import { BidRow,LiveBid,rankLots } from "./motion/bid";
import { InteractiveCard,StaggerGrid,TactileButton } from "./motion/primitives";
import { useSystemEvent } from "./motion/events";

export function BulkMarket() {
  const {t} = useLocale();
  const query = useQuery({queryKey:["lots"],queryFn:api.lots,refetchInterval:8000});
  const [choice,setChoice] = useState<{lot:Lot;mode:"bid"|"rescue"|"history"}|null>(null);
  const [inquiry,setInquiry] = useState<Lot|null>(null);
  const [notice,setNotice] = useState<{message:string;order?:boolean}|null>(null);
  const rescue = query.data?.lots.filter(lot=>lot.isSurplusRescue&&lot.status==="OPEN"&&Date.parse(lot.expiresAt)>Date.now())??[];
  const lots = rankLots(query.data?.lots.filter(lot=>!lot.isSurplusRescue||lot.status!=="OPEN"||Date.parse(lot.expiresAt)<=Date.now())??[]);
  const selected = query.data?.lots.find(lot=>lot.id===choice?.lot.id)??choice?.lot;
  return <div className="stack"><PageIntro label={t("Wholesale trade","மொத்த வணிகம்")} title={t("Bulk market","மொத்த சந்தை")}/>
    {notice&&<p className="notice" role="status">{notice.message}{notice.order&&<> · <Link href="/orders">View orders</Link></>}</p>}
    <QueryNotice loading={query.isPending} error={query.error}/>
    {rescue.length>0&&<section className="panel rescue"><div className="section-head"><h2 className="inline-actions"><Leaf size={20}/>Surplus harvest rescue</h2></div><StaggerGrid className="rescue-list">{rescue.map((lot,index)=><InteractiveCard className="panel rescue-lot" index={index} key={lot.id}><CropPhoto lot={lot}/><div className="rescue-details"><span className="tag terra"><Clock size={13}/><Countdown until={lot.expiresAt}/></span><h3>{lot.cropName} <small lang="ta">{lot.tamilName}</small></h3><p className="muted">{kilograms(lot.quantityKg)} · {lot.farmer.village??lot.farmer.district}</p></div><div className="rescue-price"><span>Grower price</span><strong>{inr(lot.floorPricePerKg)}<small>/kg</small></strong></div><div className="inline-actions rescue-actions"><button className="button secondary compact" onClick={()=>setInquiry(lot)}>{t("Inquiry","விசாரணை")}</button><button className="button primary compact" onClick={()=>setChoice({lot,mode:"rescue"})}>Claim surplus lot</button></div></InteractiveCard>)}</StaggerGrid></section>}
    <section className="panel"><div className="section-head"><h2>Bulk bidding</h2><span className="tag">{lots.length} lots</span></div>{query.data&&lots.length===0&&<Empty>No bulk lots available.</Empty>}
      {!!lots.length&&<div className="table-scroll"><table><thead><tr><th>Crop</th><th>Quantity</th><th>Farm origin</th><th>Floor/kg</th><th>Highest/kg</th><th>Cutoff</th><th></th></tr></thead><tbody>{lots.map((lot,index)=><BidRow index={index} key={lot.id}><td><strong>{lot.cropName}</strong><small lang="ta">{lot.tamilName}</small></td><td>{kilograms(lot.quantityKg)}</td><td><MapPin size={13} className="inline"/> {lot.farmer.village??lot.farmer.district}</td><td><span className="tag amber">{inr(lot.floorPricePerKg)}</span></td><td><LiveBid value={lot.currentHighestBidPerKg}/></td><td>{lot.status==="OPEN"?<Countdown until={lot.expiresAt}/>:humanize(lot.status)}</td><td><div className="inline-actions">{!lot.isSurplusRescue&&lot.status==="OPEN"&&Date.parse(lot.expiresAt)>Date.now()&&<TactileButton className="button primary compact" onClick={()=>setChoice({lot,mode:"bid"})}><Gavel size={15}/>Place bid</TactileButton>}<button className="button secondary compact" onClick={()=>setChoice({lot,mode:"history"})}>Bid history</button><button className="button secondary compact" onClick={()=>setInquiry(lot)}>{t("Inquiry","விசாரணை")}</button></div></td></BidRow>)}</tbody></table></div>}
    </section>
    {inquiry&&<LotInquiry lot={inquiry} onClose={()=>setInquiry(null)}/>}
    {choice&&selected&&<LotAction key={selected.id+choice.mode} mode={choice.mode} lot={selected} onClose={()=>setChoice(null)} onDone={result=>{setChoice(null);setNotice(result);}}/>}
  </div>;
}
function CropPhoto({lot}:{lot:Lot}) {
  const crop = cropFor(lot.cropName);
  return <ProduceImage src={crop?cropImage(crop.slug):null} name={lot.cropName}/>;
}
function LotAction({lot,mode,onClose,onDone}:{lot:Lot;mode:"bid"|"rescue"|"history";onClose:()=>void;onDone:(result:{message:string;order?:boolean})=>void}) {
  const [validation,setValidation] = useState("");
  const emit=useSystemEvent();
  const bid = useWrite((input:Parameters<typeof api.bid>[1])=>api.bid(lot.id,input),result=>{
    const price=inr(result.currentHighestBidPerKg??lot.floorPricePerKg)+"/kg";
    emit({title:["Bid sent to grower","விவசாயிக்கு ஏலம் அனுப்பப்பட்டது"],detail:[lot.cropName+" · "+price,lot.tamilName+" · "+price]});
    onDone({message:"Bid submitted"});
  });
  const rescue = useWrite((input:Parameters<typeof api.accept>[1])=>api.accept(lot.id,input),result=>onDone({message:result.order.orderCode+" confirmed",order:true}));
  const minimum = Math.max(lot.floorPricePerKg,(lot.currentHighestBidPerKg??0)+1);
  const total = (lot.floorPricePerKg+7)*lot.quantityKg;
  if (mode==="history") return <Modal title={lot.cropName+" bids"} onClose={onClose}>{lot.bids.length?lot.bids.map(item=><div className="detail-row" key={item.id}><span>{calendar(item.createdAt)}</span><strong>{inr(item.bidPricePerKg)}/kg</strong></div>):<Empty>No bids yet.</Empty>}</Modal>;
  return <Modal title={mode==="bid"?"Place a bid":"Claim surplus lot"} onClose={onClose}>
    <div className="detail-row"><strong>{lot.cropName}</strong><span>{kilograms(lot.quantityKg)}</span></div>
    <form className="form-stack" onSubmit={event=>{
      if(mode==="bid") readForm(event,bidSchema,data=>({bidPricePerKg:Number(data.get("price")),deliveryAddress:field(data,"address")}),value=>bid.mutate(value),setValidation);
      else readForm(event,acceptSchema,data=>({deliveryAddress:field(data,"address")}),value=>rescue.mutate(value),setValidation);
    }}>
      {mode==="bid"?<label>Bid ₹/kg<input type="number" name="price" min={minimum} max={10000} defaultValue={minimum} required/></label>:<><div className="detail-row"><span>Farm · Transit · Platform</span><strong>{inr(lot.floorPricePerKg)} · ₹5 · ₹2/kg</strong></div><div className="detail-row"><span>Total · Demo escrow</span><strong>{inr(total)}</strong></div></>}
      <label>Delivery address<textarea name="address" required minLength={8} maxLength={240}/></label><Message error={validation||bid.error||rescue.error}/>
      <TactileButton type="submit" className="button primary" disabled={bid.isPending||rescue.isPending}>{mode==="bid"?"Submit bid":"Confirm & hold escrow"}</TactileButton>
    </form>
  </Modal>;
}
