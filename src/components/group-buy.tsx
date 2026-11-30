"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Check,Clock,MapPin,Users } from "lucide-react";
import { motion,useReducedMotion } from "framer-motion";
import { useState } from "react";
import { api,type Pool } from "@/lib/api-client";
import { inr } from "@/lib/format";
import { joinSchema } from "@/lib/schemas";
import { Countdown,Empty,field,Message,Modal,PageIntro,ProduceImage,QueryNotice,readForm,useLocale,useWrite } from "./shared";
import { AnimatedNumber,InteractiveCard,StaggerGrid,TactileButton,tactileSpring } from "./motion/primitives";
import { useSystemEvent } from "./motion/events";

export function GroupBuy() {
  const query = useQuery({queryKey:["pools"],queryFn:api.pools,refetchInterval:8000});
  const [selected,setSelected] = useState<Pool|null>(null);
  const [order,setOrder] = useState("");
  const {t} = useLocale();
  return <div className="stack"><PageIntro label={t("Neighbourhood market","அக்கம் பக்க சந்தை")} title={t("Group buys","குழு கொள்முதல்")}/>
    {order&&<p className="notice" role="status">{order} confirmed · <Link href="/orders">View orders</Link></p>}
    <QueryNotice loading={query.isPending} error={query.error}/>{query.data?.pools.length===0&&<Empty>No open pools in your district.</Empty>}
    <StaggerGrid className="pool-grid">{query.data?.pools.map((pool,index)=>{
      const remaining = Math.min(pool.targetKg-pool.currentKg,pool.listing.availableKg);
      return <InteractiveCard className="panel pool-card" index={index} key={pool.id}>
        <ProduceImage src={pool.listing.imageUrl} name={pool.listing.cropName}/><div className="detail-row"><span className="tag"><MapPin size={13}/>{pool.localityName}</span><span className="muted"><Clock size={13} className="inline"/> <Countdown until={pool.cutoffAt}/></span></div>
        <h3>{t(pool.listing.cropName,pool.listing.tamilName)}</h3><LiquidPool pool={pool}/>
        <TactileButton className="button primary" disabled={pool.status!=="OPEN"||remaining<=0} onClick={()=>setSelected(pool)}><Users size={16}/>{pool.status==="TARGET_MET"?t("Target met","இலக்கு எட்டியது"):remaining<=0?t("Sold out","விற்றுத் தீர்ந்தது"):t("Join pool","குழுவில் சேர்")}</TactileButton>
      </InteractiveCard>;
    })}</StaggerGrid>
    {selected&&<Join pool={query.data?.pools.find(pool=>pool.id===selected.id)??selected} onClose={()=>setSelected(null)} onJoined={code=>{setSelected(null);setOrder(code);}}/>}
  </div>;
}
function LiquidPool({pool}:{pool:Pool}) {
  const {t}=useLocale();
  const reduced=useReducedMotion();
  const met=pool.currentKg>=pool.targetKg;
  const fraction=Math.min(1,pool.currentKg/pool.targetKg);
  return <><div className="detail-row"><strong><AnimatedNumber value={pool.currentKg}/> / {pool.targetKg} kg</strong>
    {met?<motion.span className="tag pool-unlocked" initial={reduced?false:{opacity:0,scale:.9}} animate={{opacity:1,scale:1}} transition={tactileSpring}>
      <Check size={14}/>{t("Transit unlocked","போக்குவரத்துச் சலுகை")} · {inr(pool.discountedLogisticsPerKg)}/kg
    </motion.span>:<span className="tag">{inr(pool.discountedLogisticsPerKg)} {t("transit/kg","போக்குவரத்து/கிலோ")}</span>}
    </div><div className="liquid-pool" role="progressbar" aria-label={pool.localityName+" pool filled"} aria-valuenow={Math.min(pool.currentKg,pool.targetKg)} aria-valuemin={0} aria-valuemax={pool.targetKg}>
      <motion.span className="liquid-fill" initial={false} animate={{scaleX:fraction}} transition={reduced?{duration:0}:tactileSpring}/>
      {!reduced&&fraction>0&&<motion.span className="liquid-edge" aria-hidden="true" initial={false} animate={{x:(fraction*100)+"%"}} transition={tactileSpring}><i/></motion.span>}
    </div></>;
}
function Join({pool,onClose,onJoined}:{pool:Pool;onClose:()=>void;onJoined:(code:string)=>void}) {
  const [quantity,setQuantity] = useState(1);
  const [validation,setValidation] = useState("");
  const emit=useSystemEvent();
  const join = useWrite((input:Parameters<typeof api.join>[1])=>api.join(pool.id,input),result=>{
    const amount=inr(result.order.totalAmount);
    emit({title:result.pool.status==="TARGET_MET"?["Group-buy target met","குழு கொள்முதல் இலக்கு எட்டியது"]:["Added to pooled run","கூட்டு வாகனத்தில் சேர்க்கப்பட்டது"],
      detail:[pool.localityName+" · Escrow held "+amount,pool.localityName+" · பிணையில் "+amount]});
    onJoined(result.order.orderCode);
  });
  const unit = pool.listing.farmerPricePerKg+pool.discountedLogisticsPerKg+pool.listing.platformFeePerKg;
  return <Modal title={pool.localityName} onClose={onClose}><div className="detail-row"><strong>{pool.listing.cropName}</strong><strong>{inr(unit)}/kg</strong></div>
    <form className="form-stack" onSubmit={event=>readForm(event,joinSchema,data=>({quantityKg:quantity,deliveryAddress:field(data,"address")}),value=>join.mutate(value),setValidation)}>
      <label>Quantity (kg)<input type="number" min={1} max={Math.min(pool.targetKg-pool.currentKg,pool.listing.availableKg)} required value={quantity||""} onChange={event=>setQuantity(Number(event.target.value))}/></label><label>Delivery address<textarea name="address" minLength={8} maxLength={240} required/></label>
      <div className="detail-row"><span>Total · Demo escrow</span><strong><AnimatedNumber value={unit*quantity} prefix="₹"/></strong></div><Message error={validation||join.error}/><TactileButton type="submit" className="button primary" disabled={join.isPending}>{join.isPending?"Joining…":"Join pool"}</TactileButton>
    </form>
  </Modal>;
}
