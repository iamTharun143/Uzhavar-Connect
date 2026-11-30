"use client";

import { LayoutGroup,motion,useReducedMotion } from "framer-motion";
import { useEffect,useRef,useState,type ReactNode } from "react";
import type { ParsedCrop } from "@/lib/api-client";
import { cropFor } from "@/lib/catalog";
import { inr,kilograms } from "@/lib/format";
import { useLocale } from "../shared";
import { tactileSpring } from "./primitives";

type VoiceMode = "mic"|"sample"|"idle";
const barCount=24;

export function VoiceWaveform({mode}:{mode:VoiceMode}) {
  const reduced=useReducedMotion();
  const [source,setSource]=useState<"mic"|"cadence">("cadence");
  const bars=useRef<(HTMLSpanElement|null)[]>([]);
  useEffect(()=>{
    let active=true;
    let frame=0;
    let stream:MediaStream|undefined;
    let context:AudioContext|undefined;
    let analyser:AnalyserNode|undefined;
    let spectrum:Uint8Array<ArrayBuffer>|undefined;
    let previous=0;
    const wave=Array.from({length:barCount},()=>.16);
    setSource("cadence");
    function tick(time:number) {
      if(!active) return;
      if(time-previous>=16) {
        previous=time;
        if(analyser&&spectrum) analyser.getByteFrequencyData(spectrum);
        const elapsed=time/1000;
        for(let i=0;i<barCount;i++) {
          const cadence=.09+.64*(.18+.82*Math.pow(Math.sin(elapsed*3.8),2))*(.38+.62*Math.pow(Math.sin(elapsed*5.5+i*.47),2));
          const level=spectrum?.[2+Math.round(42*Math.pow(i/(barCount-1),1.7))];
          const target=mode==="idle"?.13:level===undefined?cadence:.11+level/255*.89;
          wave[i]+=(target-wave[i])*.32;
          if(bars.current[i]) bars.current[i]!.style.transform="scaleY("+wave[i]+")";
        }
      }
      if(mode!=="idle") frame=requestAnimationFrame(tick);
    }
    async function openAudio() {
      try {
        if(!navigator.mediaDevices?.getUserMedia) return;
        const capture=await navigator.mediaDevices.getUserMedia({audio:true});
        if(!active){capture.getTracks().forEach(track=>track.stop());return;}
        stream=capture;
        context=new AudioContext();
        await context.resume();
        if(!active) return;
        analyser=context.createAnalyser();
        analyser.fftSize=128;
        analyser.smoothingTimeConstant=.72;
        context.createMediaStreamSource(stream).connect(analyser);
        spectrum=new Uint8Array(analyser.frequencyBinCount);
        setSource("mic");
      } catch {
        stream?.getTracks().forEach(track=>track.stop());
        if(context&&context.state!=="closed") void context.close().catch(()=>{});
      }
    }
    if(!reduced) frame=requestAnimationFrame(tick);
    if(mode==="mic"&&!reduced) void openAudio();
    return ()=>{
      active=false;cancelAnimationFrame(frame);
      stream?.getTracks().forEach(track=>track.stop());
      if(context&&context.state!=="closed") void context.close().catch(()=>{});
    };
  },[mode,reduced]);
  const {t}=useLocale();
  return <div className="voice-signal" data-mode={mode} data-source={source}>
    <div className="voice-waveform" aria-hidden="true">{Array.from({length:barCount},(_,index)=><span key={index} ref={element=>{bars.current[index]=element;}}/>)}</div>
    <span className="tag neutral">{mode==="mic"?source==="mic"?t("Mic live","ஒலிவாங்கி செயலில்"):t("Listening","கேட்கிறது"):mode==="sample"?t("Voice sample","குரல் மாதிரி"):t("Voice ready","குரல் தயார்")}</span>
  </div>;
}

export function VoiceExtraction({transcript,draft,children}:{transcript:string;draft:ParsedCrop;children:ReactNode}) {
  const {t}=useLocale();
  const reduced=useReducedMotion();
  const [snapped,setSnapped]=useState(false);
  useEffect(()=>{
    if(reduced) return;
    const frame=requestAnimationFrame(()=>setSnapped(true));
    return ()=>cancelAnimationFrame(frame);
  },[reduced]);
  const parts=tokenParts(transcript,draft);
  const tokens=[
    {key:"quantity",label:t("Quantity","அளவு"),value:kilograms(draft.availableKg)},
    {key:"crop",label:t("Crop","பயிர்"),value:t(draft.cropName,draft.tamilName)},
    {key:"price",label:t("Floor price","குறைந்தபட்ச விலை"),value:inr(draft.farmerPricePerKg)+"/kg"},
  ];
  return <LayoutGroup>
    <div className="voice-extraction">
      <p className="voice-transcript" aria-label={t("Recognized transcript","அடையாளம் காணப்பட்ட உரை")}>
        {parts.map(({text,token},index)=>token?
          <motion.mark key={index} className="voice-token" layoutId={!snapped&&!reduced?token:undefined} transition={tactileSpring}>{text}</motion.mark>:
          <span key={index}>{text}</span>)}
      </p>
      <motion.div className="voice-confirm" data-voice-confirmation initial={reduced?false:{opacity:0,y:8}} animate={{opacity:1,y:0}} transition={tactileSpring}>
        <div className="voice-fields">{tokens.map(token=><motion.div key={token.key} className="voice-field" layoutId={snapped&&!reduced?token.key:undefined} transition={tactileSpring}>
          <small>{token.label}</small><strong>{token.value}</strong>
        </motion.div>)}</div>
        {children}
      </motion.div>
    </div>
  </LayoutGroup>;
}

function tokenParts(transcript:string,draft:ParsedCrop) {
  const words=Array.from(transcript.matchAll(/[\p{L}\p{M}\p{N}]+/gu));
  const normalized=words.map(word=>word[0].normalize("NFC").toLowerCase().replace(/[௦-௯]/g,digit=>String("௦௧௨௩௪௫௬௭௮௯".indexOf(digit))));
  const crop=cropFor(draft.cropName);
  const aliases=[draft.cropName,draft.tamilName,...(crop?.aliases??[])].sort((a,b)=>b.length-a.length);
  const ranges:{start:number;end:number;token:string}[]=[];
  function select(first:number,last:number,token:string) {
    if(first<0||last<first||!words[last]) return;
    ranges.push({start:words[first].index,end:words[last].index+words[last][0].length,token});
  }
  for(const alias of aliases) {
    const terms=alias.toLowerCase().split(/\s+/);
    const first=normalized.findIndex((_,index)=>terms.every((term,offset)=>normalized[index+offset]===term));
    if(first>=0){select(first,first+terms.length-1,"crop");break;}
  }
  const quantity=normalized.findIndex((word,index)=>word===String(draft.availableKg)&&/^(?:kgs?|kilos?|kilograms?|கிலோ|கிலோகிராம்)$/.test(normalized[index+1]??""));
  select(quantity,quantity+1,"quantity");
  const price=normalized.findLastIndex((word,index)=>word===String(draft.farmerPricePerKg)&&index!==quantity);
  select(price,price,"price");
  const parts:{text:string;token?:string}[]=[];
  let cursor=0;
  for(const range of ranges.sort((a,b)=>a.start-b.start)) {
    if(range.start<cursor) continue;
    if(range.start>cursor) parts.push({text:transcript.slice(cursor,range.start)});
    parts.push({text:transcript.slice(range.start,range.end),token:range.token});
    cursor=range.end;
  }
  if(cursor<transcript.length) parts.push({text:transcript.slice(cursor)});
  return parts;
}
