"use client";
import { Camera,ImagePlus } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { photoPresets } from "@/lib/phase-two";
import { upgrade,type PhotoGrade,type PhotoInput } from "@/lib/phase-two-api";
import { humanize } from "@/lib/format";
import { Message,useLocale } from "../shared";

export async function imageData(file:File) {
  if (!["image/jpeg","image/png","image/webp"].includes(file.type) || file.size>2_000_000) throw new Error("Choose a JPEG, PNG or WebP up to 2 MB");
  return new Promise<string>((resolve,reject)=>{
    const reader = new FileReader();
    reader.onload=()=>resolve(String(reader.result));
    reader.onerror=()=>reject(new Error("Photo could not be read"));
    reader.readAsDataURL(file);
  });
}
export function QualityPhoto({photo,result,onChange}:{photo?:PhotoInput;result?:PhotoGrade;onChange:(photo?:PhotoInput,result?:PhotoGrade)=>void}) {
  const {t} = useLocale();
  const [error,setError] = useState("");
  const grade = useMutation({mutationFn:upgrade.grade,onSuccess:(report,source)=>onChange(source,report)});
  const busy = grade.isPending;
  const source = photo&&("preset" in photo?photoPresets[photo.preset]:photo.dataUrl);
  async function load(file?:File) {
    if (!file || busy) return;
    setError("");
    try { onChange({dataUrl:await imageData(file)}); }
    catch (failure) { setError((failure as Error).message); }
  }
  const defects:Record<string,[string,string]> = {LOW_RESOLUTION:["Low resolution","குறைந்த தெளிவு"],LOW_LIGHT:["Low light","குறைந்த வெளிச்சம்"],OVEREXPOSED:["Overexposed","அதிக வெளிச்சம்"],LOW_COLOUR_DETAIL:["Low colour detail","குறைந்த நிற விவரம்"]};
  return <section className="photo-check">
    <div className="detail-row"><strong className="inline-actions"><Camera size={17}/>{t("Produce photo","விளைபொருள் படம்")}</strong>
      <select style={{width:"auto"}} aria-label={t("Sample photo","மாதிரி படம்")} disabled={busy} value={photo&&"preset" in photo?photo.preset:""} onChange={event=>{
        const preset = event.target.value as keyof typeof photoPresets;
        onChange(preset?{preset}:undefined);
      }}><option value="">{t("Sample photo","மாதிரி படம்")}</option><option value="shallots">{t("Small onion","சின்ன வெங்காயம்")}</option><option value="tomatoes">{t("Tomato","தக்காளி")}</option><option value="bananas">{t("Banana","வாழைப்பழம்")}</option></select>
    </div>
    <label className="photo-drop" onDragOver={event=>event.preventDefault()} onDrop={event=>{event.preventDefault();void load(event.dataTransfer.files[0]);}}>
      {source?<img src={source} width={74} height={56} alt={t("Produce preview","விளைபொருள் முன்னோட்டம்")}/>:<ImagePlus size={22}/>}
      <span>{t("Choose or drop photo","படத்தைத் தேர்ந்தெடு")}</span>
      <input className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={event=>{void load(event.target.files?.[0]);event.target.value="";}}/>
    </label>
    <div className="inline-actions"><button className="button secondary compact" type="button" disabled={!photo||busy} onClick={()=>photo&&grade.mutate(photo)}>{busy?t("Checking…","சரிபார்க்கிறது…"):t("Check freshness grade","புத்துணர்வு தரம் சரிபார்")}</button>
      {photo&&<button className="chip" type="button" disabled={busy} onClick={()=>{onChange();grade.reset();setError("");}}>{t("Remove photo","படத்தை நீக்கு")}</button>}</div>
    {result&&<div className="stack grade-result">
      <strong>{result.freshnessScore}/100 · {t(humanize(result.grade),"தரம் "+result.grade.slice(-1))}</strong>
      <meter min={0} max={100} value={result.freshnessScore} aria-label={t("Freshness score","புத்துணர்வு மதிப்பெண்")}/>
      <small>{result.defectFlags.map(flag=>defects[flag]?t(...defects[flag]):humanize(flag)).join(" · ")||t("Photo estimate","படத்தின் மதிப்பீடு")}</small>
    </div>}
    <Message error={error||grade.error}/>
  </section>;
}
