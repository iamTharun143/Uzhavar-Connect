"use client";
import { useEffect,useState } from "react";
import QRCode from "qrcode";
import Link from "next/link";
import { tracePath } from "@/lib/phase-two";
import { useLocale } from "./shared";
import { ScanOverlay } from "./motion/origin";

export function BatchQr({value,scanning=false,verified=false,showCode=true}:{value:string;scanning?:boolean;verified?:boolean;showCode?:boolean}) {
  const [image,setImage] = useState("");
  const {t} = useLocale();
  const path = tracePath(value);
  useEffect(()=>{
    let active=true;
    const target = new URL(path,process.env.NEXT_PUBLIC_TRACE_ORIGIN||location.origin).toString();
    void QRCode.toDataURL(target,{width:220,margin:4,color:{dark:"#17382a",light:"#ffffff"}}).then(url=>{if(active)setImage(url);}).catch(()=>{});
    return ()=>{active=false;};
  },[path]);
  return <div className="inline-actions trace-qr">{image&&<span className="qr-frame"><img className="qr" src={image} width={128} height={128} alt={t("Batch QR code","தொகுதி QR குறியீடு")}/><ScanOverlay scanning={scanning} verified={verified}/></span>}
    {showCode&&<div><code>{value}</code><Link href={path} className="trace-link">{t("Open trace","தடத்தைத் திற")}</Link></div>}</div>;
}
