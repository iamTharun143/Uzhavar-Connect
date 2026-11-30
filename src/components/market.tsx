"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { MapPin, Minus, Plus, Search, ShieldCheck, ShoppingBasket, Users } from "lucide-react";
import { AnimatePresence,motion,useReducedMotion } from "framer-motion";
import { useEffect,useState } from "react";
import { api,type Listing } from "@/lib/api-client";
import { categories,districts } from "@/lib/catalog";
import { harvestAge,humanize,inr } from "@/lib/format";
import { checkoutSchema } from "@/lib/schemas";
import { BatchQr } from "./qr";
import { Empty,field,Message,Modal,PageIntro,ProduceImage,QueryNotice,readForm,useLocale,useWrite } from "./shared";
import { AnimatedNumber,InteractiveCard,SharedTabBar,StaggerGrid,TactileButton } from "./motion/primitives";
import { PriceSimulator,SimulatorStrip } from "./motion/simulator";
import { OriginPassCard } from "./motion/origin";
import { useSystemEvent } from "./motion/events";
import { upgrade } from "@/lib/phase-two-api";

function SplitBar({farm,transit,fee}:{farm:number;transit:number;fee:number}) {
  return <div><div className="split-bar" aria-hidden="true">{[farm,transit,fee].map((part,index)=><span key={index} style={{flex:part}}/>)}</div><div className="split-legend"><span>{inr(farm)} Farm</span><span>{inr(transit)} Transit</span><span>{inr(fee)} Platform</span></div></div>;
}
const categoryTamil = {VEGETABLES:"காய்கறிகள்",FRUITS:"பழங்கள்",GREENS:"கீரைகள்",STAPLES:"தானியங்கள்"};
const listingScenario = (item:Listing) => ({id:item.id,cropName:item.cropName,tamilName:item.tamilName,farm:item.farmerPricePerKg,transit:item.logisticsFeePerKg,platform:item.platformFeePerKg,retail:item.retailComparePricePerKg});
type Cart = Record<string,{listing:Listing;quantity:number}>;
function cartRows(cart:Cart,fresh:Listing[]) {
  return Object.values(cart).map(row=>({...row,listing:fresh.find(item=>item.id===row.listing.id)??row.listing}));
}
export function Market({viewerId}:{viewerId:string}) {
  const key = "uzhavar-cart-"+viewerId;
  const [search,setSearch] = useState("");
  const [category,setCategory] = useState<typeof categories[number]|"">("");
  const [district,setDistrict] = useState("");
  const [farming,setFarming] = useState("");
  const [sort,setSort] = useState("freshest");
  const [cart,setCart] = useState<Cart>({});
  const [loaded,setLoaded] = useState(false);
  const [showCart,setShowCart] = useState(false);
  const [selected,setSelected] = useState<Listing|null>(null);
  const [notice,setNotice] = useState("");
  const [pulse,setPulse] = useState(0);
  const reduced = useReducedMotion();
  const {t,tamil} = useLocale();
  useEffect(()=>{
    try {setCart(JSON.parse(localStorage.getItem(key)??"{}"));}
    catch {setCart({});}
    setLoaded(true);
  },[key]);
  useEffect(()=>{if(loaded)localStorage.setItem(key,JSON.stringify(cart));},[key,cart,loaded]);
  const params = new URLSearchParams({sort});
  for (const [name,value] of Object.entries({search:search.trim(),category,district,farmingType:farming})) if (value) params.set(name,value);
  const query = useQuery({queryKey:["listings",params.toString()],queryFn:()=>api.listings(params.toString())});
  const inventory = useQuery({queryKey:["listings","cart"],queryFn:()=>api.listings(),enabled:showCart||params.size>1});
  const trace = useQuery({queryKey:["trace",selected?.id],queryFn:()=>upgrade.trace("LISTING-"+selected!.id),enabled:!!selected});
  const origin = trace.data?.kind==="listing"?trace.data.rows[0]:undefined;
  const rows = cartRows(cart,inventory.data?.listings??query.data?.listings??[]);
  const amount = rows.reduce((sum,row)=>sum+row.quantity,0);
  function change(listing:Listing,delta:number) {
    if(delta>0&&(cart[listing.id]?.quantity??0)<listing.availableKg&&!reduced) setPulse(value=>value+1);
    setCart(previous=>{
      const next = {...previous};
      const quantity = Math.min(listing.availableKg,(previous[listing.id]?.quantity??0)+delta);
      if (quantity<=0) delete next[listing.id];
      else next[listing.id]={listing,quantity};
      return next;
    });
  }
  return <div className="stack">
    <PageIntro label={t("Tamil Nadu · Farm direct","தமிழ்நாடு · பண்ணையிலிருந்து")} title={t("Marketplace","சந்தை")} aside={<TactileButton className="button primary cart-trigger" aria-label={t("Cart","கூடை")+" · "+amount} onClick={()=>setShowCart(true)}>
      <motion.span key={pulse} initial={!pulse||reduced?false:{scale:1.23}} animate={{scale:1}} transition={{duration:.22}}><ShoppingBasket size={17}/></motion.span>
      {t("Cart","கூடை")} · <AnimatedNumber value={amount}/>
      {pulse>0&&!reduced&&<motion.span key={"fly-"+pulse} className="cart-fly" aria-hidden="true" initial={{y:3,opacity:0}} animate={{y:[3,-9,-18],opacity:[0,1,0]}} transition={{duration:.5}}>+1</motion.span>}
    </TactileButton>}/>
    <div className="market-hero"><div><p className="eyebrow">{t("Tamil Nadu harvest","தமிழ்நாட்டு அறுவடை")}</p><h2>{t("Fresh from the farm","பண்ணையிலிருந்து புதிதாக")}</h2><Link href="/market/group-buy"><Users size={16}/>{t("Shop neighbourhood pools","குழுவாக வாங்குங்கள்")}</Link></div></div>
    <SimulatorStrip scenarios={(inventory.data?.listings??query.data?.listings??[]).map(listingScenario)}/>
    {notice&&<p role="status" className="notice">{notice} · <Link href="/orders">{t("View orders","ஆர்டர்கள்")}</Link></p>}
    <section className="stack" aria-label="Browse produce">
      <div className="toolbar"><div className="input-icon"><Search size={17}/><input aria-label="Search produce" placeholder={t("Search crops or villages","பயிர் அல்லது ஊர் தேடுக")} value={search} onChange={event=>setSearch(event.target.value)}/></div><div className="filter-selects">
        <select aria-label="District" value={district} onChange={event=>setDistrict(event.target.value)}><option value="">All districts</option>{districts.map(item=><option key={item}>{item}</option>)}</select>
        <select aria-label="Farming method" value={farming} onChange={event=>setFarming(event.target.value)}><option value="">All farming</option><option value="NATURAL">Natural</option><option value="ORGANIC">Organic</option><option value="REGULAR">Regular</option></select>
        <select aria-label="Sort produce" value={sort} onChange={event=>setSort(event.target.value)}><option value="freshest">Freshest first</option><option value="price_asc">Lowest price</option><option value="highest_farmer_share">Farmer share</option></select>
      </div></div>
      <SharedTabBar label={t("Produce categories","விளைபொருள் வகைகள்")} value={category} onChange={setCategory} options={[{value:"",label:t("All produce","அனைத்து விளைபொருட்கள்")},...categories.map(value=>({value,label:t(humanize(value),categoryTamil[value])}))]}/>
      <QueryNotice loading={query.isPending} error={query.error}/>
      {query.data?.listings.length===0&&<Empty>No crops match these filters.</Empty>}
      <StaggerGrid className="produce-grid">{query.data?.listings.map((item,index)=><InteractiveCard className="produce-card" index={index} key={item.id}>
        <button className="produce-picture" onClick={()=>setSelected(item)} aria-label={"View "+item.cropName}><ProduceImage src={item.imageUrl} name={item.cropName}/><span className="tag">{item.farmingType==="ORGANIC"?"Organic":humanize(item.grade)}</span></button>
        <div className="produce-card-body"><button className="crop-title" onClick={()=>setSelected(item)}>{t(item.cropName,item.tamilName)}<span className="crop-name-ta" lang={tamil?"en":"ta"}>{t(item.tamilName,item.cropName)}</span></button>
          <div className="origin"><MapPin size={12}/>{item.village??item.district} · {harvestAge(item.harvestedAt)}</div>
          <div className="price-line"><strong>{inr(item.price.totalAmount)}<small>/kg</small></strong>{item.retailComparePricePerKg&&<del>{inr(item.retailComparePricePerKg)}</del>}</div>
          <SplitBar farm={item.farmerPricePerKg} transit={item.logisticsFeePerKg} fee={item.platformFeePerKg}/>
          <div className="card-foot cart-control"><AnimatePresence initial={false}>
            {cart[item.id]?<motion.div key="stepper" className="cart-stepper" {...cartMotion(reduced)}>
              <TactileButton aria-label={"Remove 1 kg of "+item.cropName} onClick={()=>change(item,-1)}><Minus size={15}/></TactileButton>
              <strong><AnimatedNumber value={cart[item.id].quantity} suffix=" kg"/></strong>
              <TactileButton aria-label={"Add 1 kg of "+item.cropName} disabled={cart[item.id].quantity>=item.availableKg} onClick={()=>change(item,1)}><Plus size={15}/></TactileButton>
            </motion.div>:<motion.div key="add" {...cartMotion(reduced)}>
              <TactileButton className="button secondary compact" onClick={()=>change(item,1)}><Plus size={15}/>{t("Add","சேர்")}</TactileButton>
            </motion.div>}
          </AnimatePresence></div>
        </div>
      </InteractiveCard>)}</StaggerGrid>
    </section>
    {selected&&<Modal title={t("Crop traceability","பயிர் தடமறிதல்")} onClose={()=>setSelected(null)} drawer>
      <ProduceImage src={selected.imageUrl} name={selected.cropName}/><h3>{selected.cropName} · <span lang="ta">{selected.tamilName}</span></h3>
      <OriginPassCard name={selected.farmer.name} village={selected.village??selected.district} verified={selected.farmer.verified} patta={origin?.farmer.pattaVerified} harvestedAt={selected.harvestedAt} freshness={origin?.items[0]?.quality?.freshnessScore}/>
      <PriceSimulator scenarios={[listingScenario(selected)]}/>
      <BatchQr value={"LISTING-"+selected.id} scanning/>
      <TactileButton className="button primary" disabled={(cart[selected.id]?.quantity??0)>=selected.availableKg} onClick={()=>{change(selected,1);setSelected(null);}}><Plus size={17}/>Add to cart</TactileButton>
    </Modal>}
    {showCart&&<CartDrawer rows={rows} change={change} onClose={()=>setShowCart(false)} onPaid={count=>{setCart({});setShowCart(false);setNotice(count===1?"Order confirmed":count+" orders confirmed");}}/>}
  </div>;
}
function cartMotion(reduced:boolean|null) {
  return {initial:reduced?false:{opacity:0,scale:.97},animate:{opacity:1,scale:1},exit:reduced?{opacity:0}:{opacity:0,scale:.97},transition:{duration:reduced?0:.16}};
}
function CartDrawer({rows,change,onClose,onPaid}:{rows:ReturnType<typeof cartRows>;change:(item:Listing,delta:number)=>void;onClose:()=>void;onPaid:(count:number)=>void}) {
  const [validation,setValidation] = useState("");
  const emit=useSystemEvent();
  const pay = useWrite(api.checkout,result=>{
    const total=result.orders.reduce((sum,order)=>sum+order.totalAmount,0);
    emit({title:["Escrow held","பிணையில் உள்ளது"],detail:[inr(total)+" · Pooled run assigned",inr(total)+" · கூட்டு வாகனம் ஒதுக்கப்பட்டது"]});
    onPaid(result.orders.length);
  });
  const totals = rows.reduce((sum,{listing,quantity})=>({farm:sum.farm+listing.farmerPricePerKg*quantity,transit:sum.transit+listing.logisticsFeePerKg*quantity,fee:sum.fee+listing.platformFeePerKg*quantity}),{farm:0,transit:0,fee:0});
  return <Modal title="Your basket" onClose={onClose} drawer>
    {!rows.length?<Empty>Add produce to start your basket.</Empty>:<>
      {rows.map(({listing,quantity})=><div className="detail-row" key={listing.id}><div><strong>{listing.cropName}</strong><p className="muted">{inr(listing.price.totalAmount)} / kg</p></div><div className="quantity"><button onClick={()=>change(listing,-1)} aria-label={"Remove 1 kg of "+listing.cropName}><Minus size={14}/></button><strong>{quantity} kg</strong><button disabled={quantity>=listing.availableKg} onClick={()=>change(listing,1)} aria-label={"Add 1 kg of "+listing.cropName}><Plus size={14}/></button></div></div>)}
      <SplitBar {...totals}/>
      <div className="detail-row"><strong>Total</strong><strong><AnimatedNumber value={totals.farm+totals.transit+totals.fee} prefix="₹"/></strong></div>
      <form className="form-stack" onSubmit={event=>readForm(event,checkoutSchema,data=>({items:rows.map(({listing,quantity})=>({listingId:listing.id,quantityKg:quantity})),deliveryAddress:field(data,"address"),weeklyBasket:data.has("weekly")}),value=>pay.mutate(value),setValidation)}>
        <label>Delivery address<textarea name="address" required minLength={8} maxLength={240} placeholder="House, street, locality and PIN"/></label>
        <label className="check"><input name="weekly" type="checkbox"/>One-time seasonal basket</label><Link className="trace-link" href="/market/subscriptions">Manage weekly baskets</Link>
        <span className="muted">Demo UPI escrow</span><Message error={validation||pay.error}/>
        <TactileButton type="submit" className="button primary" disabled={pay.isPending}><ShieldCheck size={17}/>{pay.isPending?"Confirming…":"Pay via UPI Escrow"}</TactileButton>
      </form>
    </>}
  </Modal>;
}
