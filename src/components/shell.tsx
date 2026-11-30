"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Boxes, ChartNoAxesColumnIncreasing, ChevronDown, ClipboardList, Languages, LogOut, MapPin, Menu, PackageCheck, ShieldCheck, ShoppingBasket, Sprout, Truck, Users, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { api,type Profile } from "@/lib/api-client";
import { Brand,Locale,Message,useLocale,useWrite } from "./shared";
import { NotificationBell } from "./phase-two/notifications";
import { LayoutGroup } from "framer-motion";
import { SystemEvents } from "./motion/events";
import { SelectionPill } from "./motion/primitives";

const navigation = {
  FARMER:[{href:"/farmer",en:"Farm overview",ta:"பண்ணை விவரம்",icon:Sprout},{href:"/farmer/demand",en:"City demand",ta:"நகர தேவை",icon:ChartNoAxesColumnIncreasing},{href:"/orders",en:"Orders",ta:"ஆர்டர்கள்",icon:ClipboardList}],
  CONSUMER:[{href:"/market",en:"Marketplace",ta:"சந்தை",icon:ShoppingBasket},{href:"/market/group-buy",en:"Group buys",ta:"குழு கொள்முதல்",icon:Users},{href:"/market/subscriptions",en:"Weekly baskets",ta:"வாராந்திர கூடைகள்",icon:PackageCheck},{href:"/orders",en:"My orders",ta:"என் ஆர்டர்கள்",icon:ClipboardList}],
  B2B_BUYER:[{href:"/b2b",en:"Bulk market",ta:"மொத்த சந்தை",icon:Boxes},{href:"/orders",en:"Orders",ta:"ஆர்டர்கள்",icon:ClipboardList}],
  LOGISTICS:[{href:"/logistics",en:"Dispatch",ta:"அனுப்புதல்",icon:Truck}],
  ADMIN:[{href:"/admin",en:"Admin desk",ta:"நிர்வாக மேசை",icon:ShieldCheck},{href:"/farmer/demand",en:"City demand",ta:"நகர தேவை",icon:ChartNoAxesColumnIncreasing}],
};
export function Shell({user,children}:{user:Profile;children:ReactNode}) {
  return <Locale><SystemEvents><Workspace user={user}>{children}</Workspace></SystemEvents></Locale>;
}
function Workspace({user,children}:{user:Profile;children:ReactNode}) {
  const path = usePathname();
  const [open,setOpen] = useState(false);
  const {t,tamil,toggle} = useLocale();
  const logout = useWrite(api.logout,()=>location.assign("/login"));
  const links = navigation[user.role];
  const current = path.startsWith("/trace/")?{en:"Traceability",ta:"தடமறிதல்"}:links.find(link=>link.href===path)??links[0];
  const initials = user.name.split(" ").filter(Boolean).slice(0,2).map(word=>word[0]).join("").toUpperCase();
  return <div className="workspace">
    {open&&<button className="mobile-overlay" aria-label="Close navigation" onClick={()=>setOpen(false)}/>}
    <aside className={"sidebar"+(open?" side-open":"")}>
      <div className="side-title"><Brand/><button className="icon-button close-nav" aria-label="Close navigation" onClick={()=>setOpen(false)}><X size={20}/></button></div>
      <LayoutGroup id="sidebar"><nav aria-label={t("Workspace","பணியிடம்")}><p className="eyebrow">{t("Workspace","பணியிடம்")}</p>{links.map(({href,en,ta,icon:Icon})=><Link href={href} className="motion-nav" onClick={()=>setOpen(false)} key={href} aria-current={path===href?"page":undefined}>{path===href&&<SelectionPill/>}<Icon size={18} className="motion-pill-label"/><span className="motion-pill-label">{t(en,ta)}</span></Link>)}</nav></LayoutGroup>
      <div className="side-footer"><span className="side-footer-icon"><Sprout size={17}/></span><span><strong>Uzhavar Connect</strong><small>{t("Tamil Nadu","தமிழ்நாடு")}</small></span></div>
    </aside>
    <div className="workspace-main">
      <header className="topbar"><div className="top-left"><button className="icon-button mobile-menu" aria-label="Open navigation" onClick={()=>setOpen(true)}><Menu size={21}/></button><strong>{t(current.en,current.ta)}</strong></div><div className="top-actions">
        <span className="district-pill"><MapPin size={15}/>{user.district}</span>
        <button className="language" onClick={toggle} aria-label="Switch English or Tamil"><Languages size={16}/><span className={!tamil?"active":""}>EN</span><span className="separator">|</span><span lang="ta" className={tamil?"active":""}>தமிழ்</span></button>
        <NotificationBell/>
        <details className="user-menu"><summary aria-label="Account menu"><span className="avatar">{initials}</span><span className="profile-name">{user.name}</span><ChevronDown size={14}/></summary><div><strong>{user.name}</strong><small>{user.email??user.phone}</small><button className="button secondary" disabled={logout.isPending} onClick={()=>logout.mutate(undefined)}><LogOut size={15}/>{t("Sign out","வெளியேறு")}</button><Message error={logout.error}/></div></details>
      </div></header>
      <main className="content">{children}</main>
    </div>
  </div>;
}
