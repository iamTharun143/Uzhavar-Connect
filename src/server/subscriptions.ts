import type { BasketTier,DeliveryDay,Prisma,ProduceListing } from "@prisma/client";
import { tiers } from "@/lib/phase-two";
import { ApiError } from "./auth";
import { db } from "./db";
import { createOrder,listingLine,reserveStock,type OrderLine } from "./orders";

const dayMs = 86400000;
const indiaOffset = 330*60000;
const weekday = {WEDNESDAY:3,SATURDAY:6,SUNDAY:0};
export function nextBasketDate(day:DeliveryDay,from=new Date()) {
  const india = new Date(+from+indiaOffset);
  const delta = (weekday[day]-india.getUTCDay()+7)%7;
  const slot = Date.UTC(india.getUTCFullYear(),india.getUTCMonth(),india.getUTCDate()+delta,8)-indiaOffset;
  return new Date(slot>+from?slot:slot+7*dayMs);
}
export const excludedNames = (value:Prisma.JsonValue) => Array.isArray(value)?value.filter((entry):entry is string=>typeof entry==="string"):[];
export function listBasketStock(tx:Pick<Prisma.TransactionClient,"produceListing">) {
  return tx.produceListing.findMany({
    where:{status:{not:"SOLD_OUT"},availableKg:{gt:0},farmer:{kycStatus:"VERIFIED"}},
    orderBy:[{harvestedAt:"desc"},{id:"asc"}],
  });
}
export function allocateBasket(tier:BasketTier,excluded:string[],listings:ProduceListing[],district?:string) {
  const config = tiers[tier];
  const eligible = listings.filter(row=>!excluded.includes(row.cropName) && (!("organic" in config) || row.farmingType==="ORGANIC"));
  const preferred = district ? [...eligible.filter(row=>row.district===district),...eligible.filter(row=>row.district!==district)] : eligible;
  const stock = new Map(preferred.map(row=>[row.id,row.availableKg]));
  const used = new Set<string>();
  return config.crops.flatMap(name=>{
    const available = preferred.filter(row=>(stock.get(row.id)??0)>0);
    const row = available.find(listing=>listing.cropName===name&&!used.has(name))
      ?? available.find(listing=>!used.has(listing.cropName))
      ?? available.find(listing=>listing.cropName===name)??available[0];
    if (!row) return [];
    stock.set(row.id,stock.get(row.id)!-1);
    used.add(row.cropName);
    return [row];
  });
}
export function basketContents(rows:ProduceListing[]) {
  const contents = new Map<string,{cropName:string;tamilName:string;quantityKg:number}>();
  for (const row of rows) {
    const prior = contents.get(row.cropName);
    contents.set(row.cropName,{cropName:row.cropName,tamilName:row.tamilName,quantityKg:(prior?.quantityKg??0)+1});
  }
  return [...contents.values()];
}
const apportion = (amount:number,kg:number,index:number) => Math.floor(amount/kg)+(index<amount%kg?1:0);

export function dispatchBasket(id:string,mode:"demo"|"scheduled",options:{buyerId?:string;expectedDeliveryAt?:string}={}) {
  return db.$transaction(async tx=>{
    const sub = await tx.basketSubscription.findFirst({
      where:{id,buyerId:options.buyerId},include:{buyer:{select:{id:true,district:true}}},
    });
    if (!sub) throw new ApiError(404,"Subscription not found");
    const scheduledFor = sub.nextDeliveryAt;
    const expected = options.expectedDeliveryAt ? new Date(options.expectedDeliveryAt) : scheduledFor;
    if (+expected!==+scheduledFor) {
      const previous = await tx.basketDispatch.findUnique({
        where:{subscriptionId_scheduledFor:{subscriptionId:id,scheduledFor:expected}},include:{orders:{select:{id:true,orderCode:true,totalAmount:true}}},
      });
      if (previous) return {dispatchId:previous.id,orders:previous.orders,nextDeliveryAt:scheduledFor};
      throw new ApiError(409,"The delivery date changed. Refresh and try again.");
    }
    const now = new Date();
    if (sub.status!=="ACTIVE") throw new ApiError(409,"Resume this subscription before dispatch");
    if (mode==="scheduled" && scheduledFor>now) throw new ApiError(409,"Delivery is not due yet");
    if (mode==="demo" && sub.lastDemoDispatchAt && +now-+sub.lastDemoDispatchAt<dayMs) throw new ApiError(409,"A demo basket was already dispatched today");
    const kg = tiers[sub.tier].kg;
    const rows = allocateBasket(sub.tier,excludedNames(sub.excludedCrops),await listBasketStock(tx),sub.buyer.district);
    if (rows.length!==kg) throw new ApiError(409,"Insufficient matching stock for this basket");
    const dispatch = await tx.basketDispatch.create({data:{subscriptionId:id,scheduledFor}});
    const nextDeliveryAt = nextBasketDate(sub.deliveryDay,new Date(Math.max(+scheduledFor,+now)));
    await tx.basketSubscription.update({where:{id,status:"ACTIVE",nextDeliveryAt:scheduledFor},data:{
      nextDeliveryAt,lastDemoDispatchAt:mode==="demo"?now:undefined,
    }});
    for (const row of new Map(rows.map(row=>[row.id,row])).values()) {
      await reserveStock(tx,row,rows.filter(item=>item.id===row.id).length);
    }
    const transit = Math.floor((sub.weeklyPrice-sub.farmerShareAmount)*.7);
    const platform = sub.weeklyPrice-sub.farmerShareAmount-transit;
    const groups = new Map<string,{farmer:{id:string;district:string};lines:OrderLine[]}>();
    for (const [i,row] of rows.entries()) {
      const group = groups.get(row.farmerId)??{farmer:{id:row.farmerId,district:row.district},lines:[]};
      const line = {...listingLine(row,1),farm:apportion(sub.farmerShareAmount,kg,i),transit:apportion(transit,kg,i),platform:apportion(platform,kg,i)};
      const same = group.lines.find(entry=>entry.listingId===line.listingId && entry.farm===line.farm && entry.transit===line.transit && entry.platform===line.platform);
      if (same) same.quantityKg++;
      else group.lines.push(line);
      groups.set(row.farmerId,group);
    }
    const orders = [];
    for (const group of groups.values()) {
      const order = await createOrder(tx,{...group,buyer:sub.buyer,type:"WEEKLY_BASKET",address:sub.deliveryAddress,basketDispatchId:dispatch.id,
        ...(mode==="scheduled"?{scheduledFor,pickupAfter:scheduledFor}:{}),
      });
      orders.push({id:order.id,orderCode:order.orderCode,totalAmount:order.totalAmount});
    }
    return {dispatchId:dispatch.id,orders,nextDeliveryAt};
  },{timeout:15000});
}
