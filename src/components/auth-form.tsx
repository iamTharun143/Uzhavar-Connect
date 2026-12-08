"use client";
import { useEffect,useId,useState } from "react";
import { AnimatePresence,motion,useReducedMotion } from "framer-motion";
import Link from "next/link";
import { Boxes, ChevronDown, Eye, EyeOff, MapPin, ShieldCheck, ShoppingBasket, Sprout, Truck } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { demoBuyerEmail,demoPassword,demos,districts,roles } from "@/lib/catalog";
import { demoAdmin } from "@/lib/phase-two";
import { loginSchema,registerSchema } from "@/lib/schemas";
import { Brand,field,Message,readForm } from "./shared";
import { TactileButton } from "./motion/primitives";

const icons = [Sprout,ShoppingBasket,Boxes,Truck];
export function AuthPage({register=false,showDemo=false,returnTo}:{register?:boolean;showDemo?:boolean;returnTo?:string}) {
  const [show,setShow] = useState(false);
  const [ready,setReady] = useState(false);
  const [demoOpen,setDemoOpen] = useState(false);
  const demoId=useId();
  const reduced=useReducedMotion();
  useEffect(()=>setReady(true),[]);
  const [identifier,setIdentifier] = useState(register?"":demoBuyerEmail);
  const [password,setPassword] = useState(register?"":demoPassword);
  const [role,setRole] = useState<typeof roles[number]>("CONSUMER");
  const [validation,setValidation] = useState("");
  const login = useMutation({mutationFn:api.login,onSuccess:result=>location.assign(returnTo??result.redirect)});
  const signup = useMutation({mutationFn:api.register,onSuccess:result=>location.assign(result.redirect)});
  const title = register?"Create your account":"Sign in";
  return <main className="auth-layout">
    <aside className="auth-visual">
      <motion.div className="auth-visual-top" initial={reduced?false:{opacity:0,y:7}} animate={{opacity:1,y:0}} transition={{duration:reduced?0:.22}}><Brand light/><span className="auth-location"><MapPin size={15}/> Tamil Nadu, India</span></motion.div>
      <motion.div className="auth-feature" initial={reduced?false:{opacity:0,y:9}} animate={{opacity:1,y:0}} transition={{duration:reduced?0:.25,delay:reduced?0:.04}}><p className="auth-kicker"><span/> FARM-TO-MARKET</p><h2>Closer to<br/>the harvest.</h2><div className="auth-stat"><span className="auth-stat-icon"><Sprout size={20}/></span><strong>84%</strong><span>Example direct<br/>farm payout</span></div></motion.div>
      <div className="auth-visual-footer"><span>TAMIL NADU GROWERS</span><span>ODDANCHATRAM, DINDIGUL</span></div>
    </aside>
    <section className="auth-right">
      <div className="auth-top"><div className="mobile-brand"><Brand/></div><span className="auth-switch">{register?"Already registered?":"New to Uzhavar?"} <Link href={register?"/login":"/register"}>{register?"Sign in":"Create account"}</Link></span></div>
      <AnimatePresence mode="wait"><motion.div key={register?"register":"sign-in"} className={"auth-center"+(register?" signup-center":"")}
        initial={reduced?false:{opacity:0,y:8,clipPath:"inset(0 0 12px 0)"}} animate={{opacity:1,y:0,clipPath:"inset(0 0 0 0)"}}
        exit={{opacity:0}} transition={{duration:reduced?0:.23,delay:reduced?0:.075}}>
        <div className="auth-title"><p className="eyebrow"><span/> {register?"JOIN UZHAVAR":"MEMBER ACCESS"}</p><h1>{title}</h1></div>
        <form className="form-stack" onSubmit={event=>{
          if (register) readForm(event,registerSchema,data=>({name:field(data,"name"),email:field(data,"email")||undefined,phone:field(data,"phone")||undefined,role,district:field(data,"district"),village:field(data,"village"),password}),value=>signup.mutate(value),setValidation);
          else readForm(event,loginSchema,()=>({identifier,password}),value=>login.mutate(value),setValidation);
        }}>
          {register&&<><fieldset className="role-fieldset"><legend>Workspace</legend><div className="role-grid">{demos.map((demo,index)=>{const Icon=icons[index];return <label className={demo.role===role?"role-option selected":"role-option"} key={demo.role}><input type="radio" name="role" value={demo.role} checked={demo.role===role} onChange={()=>setRole(demo.role)}/><Icon size={18}/>{demo.label}</label>;})}</div></fieldset><label>Full name<input name="name" autoComplete="name" placeholder="Your name" required/></label><div className="form-row"><label>Email<input name="email" type="email" autoComplete="email" placeholder="you@example.com"/></label><label>Mobile<input name="phone" type="tel" autoComplete="tel" placeholder="10-digit number"/></label></div><div className="form-row"><label>District<select name="district" defaultValue="" required><option value="" disabled>Select district</option>{districts.map(district=><option key={district}>{district}</option>)}</select></label><label>Village or locality<input name="village" placeholder="Optional"/></label></div></>}
          {!register&&<label>Email or phone<input value={identifier} onChange={event=>setIdentifier(event.target.value)} autoComplete="username" placeholder="Email address or mobile number" required/></label>}
          <label>Password<span className="password-field"><input value={password} onChange={event=>setPassword(event.target.value)} type={show?"text":"password"} autoComplete={register?"new-password":"current-password"} placeholder={register?"At least 8 characters":"Enter your password"} required/><button aria-label={show?"Hide password":"Show password"} type="button" onClick={()=>setShow(!show)}><span>{show?"Hide":"Show"}</span>{show?<EyeOff size={17}/>:<Eye size={17}/>}</button></span></label>
          {!register&&identifier===demoBuyerEmail&&<p className="muted">Demo buyer credentials are prefilled. You can replace them with your own.</p>}
          <Message error={validation||login.error||signup.error}/>
          <TactileButton type="submit" className="button primary auth-submit" disabled={!ready||login.isPending||signup.isPending}>{login.isPending||signup.isPending?"Please wait…":title}</TactileButton>
        </form>
        {!register&&showDemo&&<div className="demo"><TactileButton className="demo-toggle" disabled={!ready} aria-expanded={demoOpen} aria-controls={demoId} onClick={()=>setDemoOpen(open=>!open)}>
          <span><span className="demo-dot"/>Demo accounts</span><ChevronDown size={17}/>
        </TactileButton><div id={demoId}><AnimatePresence initial={false}>{demoOpen&&<motion.div className="demo-reveal"
          initial={reduced?false:{height:0,opacity:0,clipPath:"inset(0 0 100% 0)"}} animate={{height:"auto",opacity:1,clipPath:"inset(0 0 0 0)"}}
          exit={{height:0,opacity:0,clipPath:"inset(0 0 100% 0)"}} transition={{duration:reduced?0:.2,ease:"easeOut"}}>
          <div className="demo-grid">{[...demos,demoAdmin].map((demo,index)=>{const Icon=icons[index]??ShieldCheck;return <TactileButton key={demo.role} onClick={()=>{setIdentifier(demo.email);setPassword(demoPassword);setValidation("");login.reset();}}><Icon size={17}/>{demo.label}</TactileButton>;})}</div>
        </motion.div>}</AnimatePresence></div></div>}
      </motion.div></AnimatePresence>
      <div className="auth-bottom"><span><ShieldCheck size={15}/> Secure sign in</span><span>Uzhavar Connect</span></div>
    </section>
  </main>;
}
