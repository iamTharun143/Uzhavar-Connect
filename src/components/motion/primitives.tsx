"use client";

import { animate,LayoutGroup,motion,useMotionValue,useMotionValueEvent,useReducedMotion,type HTMLMotionProps } from "framer-motion";
import { useEffect,useId,useRef,type ReactNode } from "react";

export const tactileSpring = {type:"spring",stiffness:380,damping:30} as const;
const integer = new Intl.NumberFormat("en-IN",{maximumFractionDigits:0});

export function AnimatedNumber({value,prefix="",suffix="",className,startAt}:{value:number;prefix?:string;suffix?:string;className?:string;startAt?:number}) {
  const reduced = useReducedMotion();
  const number = useMotionValue(reduced?value:startAt??value);
  const output = useRef<HTMLSpanElement>(null);
  const initial = useRef(reduced?value:startAt??value);
  const format = (amount:number) => prefix+integer.format(Math.abs(amount)<.5?0:amount)+suffix;
  useMotionValueEvent(number,"change",amount=>{
    if(output.current) output.current.textContent=format(amount);
  });
  useEffect(()=>{
    if(reduced || number.get()===value) {
      number.set(value);
      if(output.current) output.current.textContent=prefix+integer.format(value)+suffix;
      return;
    }
    const controls=animate(number,value,{duration:.22,ease:"easeOut"});
    return ()=>controls.stop();
  },[number,value,reduced,prefix,suffix]);
  return <span className={className?"motion-number "+className:"motion-number"} data-value={value}><span className="sr-only">{format(value)}</span><span aria-hidden="true" ref={output}>{format(initial.current)}</span></span>;
}

export function SelectionPill() {
  const reduced=useReducedMotion();
  return <motion.span className="motion-pill" aria-hidden="true" layoutId={reduced?undefined:"selection"} initial={false} transition={reduced?{duration:0}:tactileSpring}/>;
}

export function SharedTabBar<T extends string>({label,value,options,onChange}:{label:string;value:T;options:readonly {value:T;label:ReactNode}[];onChange:(value:T)=>void}) {
  const id=useId();
  return <LayoutGroup id={id}>
    <div className="chips" role="group" aria-label={label}>
      {options.map(option=><TactileButton key={option.value} className="chip motion-chip" aria-pressed={value===option.value} onClick={()=>onChange(option.value)}>
        {option.value===value&&<SelectionPill/>}<span className="motion-pill-label">{option.label}</span>
      </TactileButton>)}
    </div>
  </LayoutGroup>;
}

export function TactileButton({type="button",disabled,...props}:HTMLMotionProps<"button">) {
  const reduced=useReducedMotion();
  return <motion.button {...props} type={type} disabled={disabled} whileTap={!disabled&&!reduced?{scale:.97}:undefined} transition={tactileSpring}/>;
}

export function StaggerGrid({className,children}:{className:string;children:ReactNode}) {
  return <div className={className}>{children}</div>;
}

export function useStagger(index:number) {
  const reduced = useReducedMotion();
  return {
    initial:reduced?false:{opacity:0,y:8},
    animate:{opacity:1,y:0},
    transition:reduced?{duration:0}:{duration:.2,delay:Math.min(index,8)*.035,ease:"easeOut" as const,layout:tactileSpring},
  };
}

export function StaggerItem({index=0,...props}:HTMLMotionProps<"article">&{index?:number}) {
  const stagger = useStagger(index);
  return <motion.article {...stagger} {...props}/>;
}

export function InteractiveCard({className="",...props}:HTMLMotionProps<"article">&{index?:number}) {
  return <StaggerItem className={"tactile-card "+className} {...props}/>;
}
