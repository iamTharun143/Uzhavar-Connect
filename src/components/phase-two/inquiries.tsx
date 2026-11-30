"use client";
import { useQuery } from "@tanstack/react-query";
import { Send } from "lucide-react";
import { useState } from "react";
import { calendar } from "@/lib/format";
import { lotMessageSchema } from "@/lib/phase-two";
import { upgrade } from "@/lib/phase-two-api";
import { Empty,Message,Modal,QueryNotice,useLocale,useWrite } from "../shared";

const quick = [
  ["Ready for 5 AM pickup?","காலை 5 மணிக்கு அறுவடை தயாரா?"],
  ["Crate packaging included?","பெட்டி பொதி சேர்க்கப்பட்டுள்ளதா?"],
  ["Harvest ready at 5 AM","காலை 5 மணிக்கு அறுவடை தயார்"],
] as const;
export function LotInquiry({lot,farmer=false,onClose}:{lot:{id:string;cropName:string;tamilName:string};farmer?:boolean;onClose:()=>void}) {
  const {t} = useLocale();
  const query = useQuery({queryKey:["lot-messages",lot.id],queryFn:()=>upgrade.messages(lot.id),refetchInterval:6000});
  const [selected,setSelected] = useState("");
  const [text,setText] = useState("");
  const [error,setError] = useState("");
  const send = useWrite((input:Parameters<typeof upgrade.sendMessage>[1])=>upgrade.sendMessage(lot.id,input),()=>setText(""));
  const rows = query.data?.messages??[];
  const buyers = [...new Map(rows.map(row=>[row.buyerId,row.buyer.name]))];
  const buyerId = selected || buyers[0]?.[0];
  const thread = farmer?rows.filter(row=>row.buyerId===buyerId):rows;
  return <Modal drawer title={t("Lot inquiry","மொத்தத் தொகுதி விசாரணை")} onClose={onClose}>
    <div className="detail-row"><strong>{t(lot.cropName,lot.tamilName)}</strong><small>{t("Private thread","தனிப்பட்ட உரையாடல்")}</small></div>
    {farmer&&buyers.length>0&&<label>{t("Buyer","வாங்குபவர்")}<select value={buyerId} onChange={event=>{setSelected(event.target.value);setText("");}}>{buyers.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>}
    <QueryNotice loading={query.isPending} error={query.error}/>
    {query.data&&!thread.length&&<Empty>{t("No messages yet","செய்திகள் இல்லை")}</Empty>}
    <ol className="inquiry-list">{thread.map(row=><li key={row.id} className={row.senderId===query.data?.viewerId?"own-message":""}>
      <div className="detail-row"><strong>{row.sender.name}</strong><time className="muted" dateTime={row.createdAt}>{calendar(row.createdAt)}</time></div><p>{row.message}</p>
    </li>)}</ol>
    {(!farmer||buyerId)&&<>
      <div className="chips">{quick.map(([en,ta])=><button className="chip" key={en} onClick={()=>setText(t(en,ta))}>{t(en,ta)}</button>)}</div>
      <form className="form-stack" onSubmit={event=>{
        event.preventDefault();
        const result = lotMessageSchema.safeParse({message:text,buyerId:farmer?buyerId:undefined});
        if (!result.success) {setError(t("Enter a message","செய்தியை உள்ளிடு"));return;}
        setError("");send.mutate(result.data);
      }}>
        <label>{t("Message","செய்தி")}<textarea value={text} onChange={event=>setText(event.target.value)} required maxLength={600}/></label>
        <Message error={error||send.error}/><button className="button primary" disabled={send.isPending||!text.trim()}><Send size={16}/>{t("Send message","செய்தியை அனுப்பு")}</button>
      </form>
    </>}
  </Modal>;
}
