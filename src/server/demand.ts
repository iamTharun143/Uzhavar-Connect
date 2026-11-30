import { cities } from "@/lib/phase-two";
import { db } from "./db";

export async function demandMatrix(city?:string) {
  const week = 7*86400000;
  const now = Date.now();
  const [signals,stock,items] = await Promise.all([
    db.demandSignal.findMany({where:{city:city??{in:[...cities]}},orderBy:[{city:"asc"},{demandIndex:"desc"}]}),
    db.produceListing.groupBy({by:["cropName"],where:{status:{not:"SOLD_OUT"},farmer:{kycStatus:"VERIFIED"}},_sum:{availableKg:true}}),
    db.orderItem.findMany({where:{order:{createdAt:{gte:new Date(now-2*week)},buyer:{district:city??{in:[...cities]}},escrow:{status:{not:"REFUNDED"}}}},select:{
      cropName:true,quantityKg:true,unitPrice:true,order:{select:{createdAt:true,buyer:{select:{district:true}}}},
    }}),
  ]);
  const volumes = new Map<string,{recentKg:number;previousKg:number;recentTotal:number;previousTotal:number}>();
  for (const {cropName,quantityKg,unitPrice,order} of items) {
    const key = order.buyer.district+"|"+cropName;
    const value = volumes.get(key)??{recentKg:0,previousKg:0,recentTotal:0,previousTotal:0};
    if (+order.createdAt>=now-week) {
      value.recentKg+=quantityKg;
      value.recentTotal+=quantityKg*unitPrice;
    } else {
      value.previousKg+=quantityKg;
      value.previousTotal+=quantityKg*unitPrice;
    }
    volumes.set(key,value);
  }
  const supply = new Map(stock.map(row=>[row.cropName,row._sum.availableKg??0]));
  return signals.map(signal=>{
    const orders = volumes.get(signal.city+"|"+signal.cropName);
    const recentKg = orders?.recentKg??0;
    const activeSupplyKg = supply.get(signal.cropName)??0;
    const estimatedDemandKg = Math.max(0,signal.supplyGapKg)+recentKg;
    const deficitKg = estimatedDemandKg-activeSupplyKg;
    const demandIndex = Math.min(100,signal.demandIndex+Math.floor(recentKg/20));
    const demandStatus = deficitKg>0 && (demandIndex>=85 || deficitKg>estimatedDemandKg*.6)?"CRITICAL_SHORTAGE":
      deficitKg>0 || demandIndex>=75?"HIGH_DEMAND":-deficitKg>Math.max(30,estimatedDemandKg*.45)?"SURPLUS_RISK":"BALANCED";
    const priceTrendPct = orders?.recentKg && orders.previousKg && orders.previousTotal ?
      Math.round(((orders.recentTotal/orders.recentKg)/(orders.previousTotal/orders.previousKg)-1)*1000)/10 : signal.priceTrendPct;
    return {...signal,activeSupplyKg,recentKg,estimatedDemandKg,deficitKg,demandIndex,demandStatus,priceTrendPct};
  });
}
