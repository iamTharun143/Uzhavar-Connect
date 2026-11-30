"use client";
import { useQuery } from "@tanstack/react-query";
import { Bell,CheckCheck } from "lucide-react";
import { useState } from "react";
import { upgrade } from "@/lib/phase-two-api";
import { calendar } from "@/lib/format";
import { Empty,Message,Modal,QueryNotice,useLocale,useWrite } from "../shared";

export function NotificationBell() {
  const {t} = useLocale();
  const [open,setOpen] = useState(false);
  const [log,setLog] = useState(false);
  const query = useQuery({queryKey:["notifications"],queryFn:upgrade.notifications,refetchInterval:8000});
  const read = useWrite(upgrade.readAll);
  const unread = query.data?.unread??0;
  const rows = log?query.data?.dispatches:query.data?.alerts;
  return <>
    <button className="icon-button notification-bell" onClick={()=>setOpen(true)} aria-label={t("Notifications","அறிவிப்புகள்")+(unread?" ("+unread+")":"")}><Bell size={18}/>{unread>0&&<span aria-hidden="true">{unread>99?"99+":unread}</span>}</button>
    {open&&<Modal drawer title={t("Notifications","அறிவிப்புகள்")} onClose={()=>setOpen(false)}>
      <div className="detail-row"><div className="chips" aria-label={t("Notification view","அறிவிப்பு வகை")}>
        <button className="chip" aria-pressed={!log} onClick={()=>setLog(false)}>{t("Alerts","அறிவிப்புகள்")}</button>
        <button className="chip" aria-pressed={log} onClick={()=>setLog(true)}>{t("SMS / WhatsApp log","SMS / WhatsApp பதிவு")}</button>
      </div>{!log&&unread>0&&<button className="button secondary compact" onClick={()=>read.mutate(undefined)} disabled={read.isPending}><CheckCheck size={15}/>{t("Mark all read","படித்ததாகக் குறி")}</button>}</div>
      <QueryNotice loading={query.isPending} error={query.error}/><Message error={read.error}/>
      {rows?.length===0&&<Empty>{t("No notifications","அறிவிப்புகள் இல்லை")}</Empty>}
      {rows?.map(row=><article key={row.id} className={"alert-entry"+(!row.read&&!log?" unread":"")}>
        <div className="detail-row"><strong>{t(row.titleEn,row.titleTa)}</strong>{log&&<span className="tag neutral">{row.channel==="SMS"?"SMS":"WhatsApp"}</span>}</div>
        <p>{t(row.bodyEn,row.bodyTa)}</p>
        {log&&<small lang={t("ta","en")}>{t(row.titleTa,row.titleEn)} · {t(row.bodyTa,row.bodyEn)}</small>}
        <time className="muted" dateTime={row.createdAt}>{calendar(row.createdAt)} IST {log&&"· "+t("Simulated","மாதிரி பதிவு")}</time>
      </article>)}
    </Modal>}
  </>;
}
