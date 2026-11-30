"use client";
import { Printer } from "lucide-react";
import { useState } from "react";
import type { TrackedOrder } from "@/lib/api-client";
import { calendar,inr,kilograms } from "@/lib/format";
import { disputeReasons,disputeSchema } from "@/lib/phase-two";
import { upgrade } from "@/lib/phase-two-api";
import { field,Message,Modal,readForm,useLocale,useWrite } from "../shared";
import { imageData } from "./photo";
import { RupeeBreakdown } from "./trace";

export function ReportIssue({order,onClose}:{order:TrackedOrder;onClose:()=>void}) {
  const {t} = useLocale();
  const [photo,setPhoto] = useState<string>();
  const [reading,setReading] = useState(false);
  const [error,setError] = useState("");
  const report = useWrite((input:Parameters<typeof upgrade.report>[1])=>upgrade.report(order.id,input),onClose);
  return <Modal title={t("Report issue","பிரச்சினையைப் புகாரளி")} onClose={onClose}>
    <div className="detail-row"><strong>{order.orderCode}</strong><span className="tag amber">{t("Escrow held","பிணையில் உள்ளது")}</span></div>
    <form className="form-stack" onSubmit={event=>readForm(event,disputeSchema,data=>({reason:field(data,"reason"),evidenceNote:field(data,"note"),photoUrl:photo}),value=>report.mutate(value),setError)}>
      <label>{t("Reason","காரணம்")}<select name="reason">{Object.entries(disputeReasons).map(([key,[en,ta]])=><option key={key} value={key}>{t(en,ta)}</option>)}</select></label>
      <label>{t("Evidence note","ஆதாரக் குறிப்பு")}<textarea name="note" minLength={5} maxLength={700} required/></label>
      <label>{t("Evidence photo (optional)","ஆதாரப் படம் (விருப்பம்)")}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={reading} onChange={async event=>{
        const file = event.target.files?.[0];
        setPhoto(undefined);setError("");
        if (!file) return;
        setReading(true);
        try {setPhoto(await imageData(file));}
        catch (failure) {setError((failure as Error).message);}
        finally {setReading(false);}
      }}/></label>
      {photo&&<img className="evidence-thumb" src={photo} alt={t("Evidence preview","ஆதார முன்னோட்டம்")}/>}
      <Message error={error||report.error}/><button className="button primary" disabled={report.isPending||reading}>{t("Submit issue","புகாரைச் சமர்ப்பி")}</button>
    </form>
  </Modal>;
}
export function Receipt({order,onClose}:{order:TrackedOrder;onClose:()=>void}) {
  const {t} = useLocale();
  const held = order.escrow;
  const refund = held?.refundedAmount??0;
  const farm = held?.farmerPaidAmount??order.farmerPayoutAmount;
  const transit = held?.logisticsPaidAmount??order.logisticsAmount;
  const total = order.totalAmount;
  return <Modal title={t("Receipt","ரசீது")} onClose={onClose}>
    <article className="receipt-sheet">
      <div className="detail-row receipt-heading"><div><p className="eyebrow">Uzhavar Connect</p><h2>{t("Farm-direct receipt","பண்ணை நேரடி ரசீது")}</h2></div><strong>{order.orderCode}</strong></div>
      <p className="muted">{calendar(order.createdAt)} IST</p>
      <div className="receipt-parties">
        <div><small>{t("Buyer","வாங்குபவர்")}</small><strong>{order.buyer.name}</strong><span>{order.deliveryAddress}</span></div>
        <div><small>{t("Farmer","விவசாயி")}</small><strong>{order.farmer.name}</strong><span>{[order.farmer.village,order.farmer.district].filter(Boolean).join(", ")}</span>
          {order.farmer.kycStatus==="VERIFIED"&&<span className="tag">{t("Verified farmer","சரிபார்க்கப்பட்ட விவசாயி")}</span>}</div>
      </div>
      <div className="table-scroll"><table><thead><tr><th>{t("Produce","விளைபொருள்")}</th><th>{t("Weight","எடை")}</th><th>{t("Rate/kg","விலை/கிலோ")}</th><th>{t("Amount","தொகை")}</th></tr></thead>
        <tbody>{order.items.map(item=><tr key={item.id}><td>{item.cropName}</td><td>{kilograms(item.quantityKg)}</td><td>{inr(item.unitPrice)}</td><td>{inr(item.quantityKg*item.unitPrice)}</td></tr>)}</tbody></table></div>
      <RupeeBreakdown farm={farm} transit={transit} platform={total-refund-farm-transit} refund={refund} total={total}/>
      {held&&<div className="detail-row"><span>{t("UPI escrow reference","UPI பிணை எண்")}</span><code>{held.upiReference}</code></div>}
      <small>{t("Simulated UPI receipt","மாதிரி UPI ரசீது")}</small>
    </article>
    <button className="button primary" onClick={()=>window.print()}><Printer size={17}/>{t("Print receipt","ரசீதை அச்சிடு")}</button>
  </Modal>;
}
