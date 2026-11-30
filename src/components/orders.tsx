"use client";
import { useQuery } from "@tanstack/react-query";
import { PackageCheck,QrCode,ReceiptText } from "lucide-react";
import { useState } from "react";
import { api,type TrackedOrder } from "@/lib/api-client";
import { calendar,humanize,inr,kilograms } from "@/lib/format";
import { BatchQr } from "./qr";
import { Empty,Modal,PageIntro,QueryNotice,useLocale } from "./shared";
import { Receipt,ReportIssue } from "./phase-two/order-tools";
import { SupplyRouteTracker } from "./motion/route";
import { VaultBadge } from "./motion/settlement";
import { AnimatedNumber,TactileButton } from "./motion/primitives";

export function Orders({canReport}:{canReport:boolean}) {
  const {t} = useLocale();
  const query = useQuery({queryKey:["orders"],queryFn:api.orders,refetchInterval:8000});
  const [batch,setBatch] = useState<TrackedOrder|null>(null);
  const [issue,setIssue] = useState<TrackedOrder|null>(null);
  const [receipt,setReceipt] = useState<TrackedOrder|null>(null);
  return <div className="stack"><PageIntro label={t("Purchase & delivery","கொள்முதல் மற்றும் விநியோகம்")} title={t("Orders","ஆர்டர்கள்")}/>
    <QueryNotice loading={query.isPending} error={query.error}/>{query.data?.orders.length===0&&<Empty>No orders yet.</Empty>}
    <div className="order-list">{query.data?.orders.map(order=>{
      const status = order.escrow?.status;
      const badge = status==="DISPUTED"?t("Escrow frozen · Under review","பிணை முடக்கம் · பரிசீலனையில்"):
        status==="REFUNDED"?t("Refunded","திருப்பப்பட்டது"):status==="RELEASED"?order.escrow?.refundedAmount?t("Partially refunded","பகுதி திருப்பம்"):t("Released to farmer","விவசாயிக்கு விடுவிக்கப்பட்டது"):t("Escrow held","பிணையில் உள்ளது");
      return <article className="panel order-card" key={order.id}><div className="detail-row"><div><h3>{order.orderCode}</h3><small>{humanize(order.orderType)} · {calendar(order.createdAt)}</small></div><strong><AnimatedNumber value={order.totalAmount} prefix="₹"/></strong></div>
        <div className="table-scroll"><table><thead><tr><th>Crop</th><th>Weight</th><th>Price/kg</th></tr></thead><tbody>{order.items.map(item=><tr key={item.id}><td>{item.cropName}</td><td>{kilograms(item.quantityKg)}</td><td>{inr(item.unitPrice)}</td></tr>)}</tbody></table></div>
        <SupplyRouteTracker run={order.logisticsRun} doorstep={order.buyer.district}/>
        <div className="detail-row order-tools"><VaultBadge released={status==="RELEASED"} frozen={status==="DISPUTED"} refunded={status==="REFUNDED"} label={badge}/>
          <div className="inline-actions">{canReport&&status==="HELD"&&!order.dispute&&<button className="chip" onClick={()=>setIssue(order)}>{t("Report issue","புகாரளி")}</button>}
            <TactileButton className="button secondary compact" onClick={()=>setReceipt(order)}><ReceiptText size={15}/>{t("Receipt","ரசீது")}</TactileButton>
            <TactileButton className="button secondary compact" onClick={()=>setBatch(order)}><QrCode size={15}/>{t("Batch trace","தொகுதி தடம்")}</TactileButton></div>
        </div>
        {order.dispute?.resolutionNote&&<p className="muted">{order.dispute.resolutionNote}</p>}
      </article>;
    })}</div>
    {batch&&<Modal title={t("Batch traceability","தொகுதி தடமறிதல்")} onClose={()=>setBatch(null)}><strong className="inline-actions"><PackageCheck size={17}/>{batch.logisticsRun.runCode} · {batch.farmer.name}</strong><BatchQr value={batch.orderCode}/><small>{batch.escrow?.upiReference}</small></Modal>}
    {issue&&<ReportIssue order={issue} onClose={()=>setIssue(null)}/>}
    {receipt&&<Receipt order={receipt} onClose={()=>setReceipt(null)}/>}
  </div>;
}
