import { subscriptionSchema,tiers } from "@/lib/phase-two";
import { demoEnabled } from "@/lib/session";
import { requireUser } from "@/server/auth";
import { db } from "@/server/db";
import { endpoint,payload } from "@/server/http";
import { allocateBasket,basketContents,excludedNames,listBasketStock,nextBasketDate } from "@/server/subscriptions";

export const GET = endpoint(async ()=>{
  const user = await requireUser("CONSUMER","ADMIN");
  const [subscriptions,stock] = await Promise.all([
    db.basketSubscription.findMany({where:user.role==="ADMIN"?{}:{buyerId:user.id},orderBy:{createdAt:"desc"},include:{buyer:{select:{name:true,district:true}}}}),
    listBasketStock(db),
  ]);
  return {previews:Object.fromEntries(Object.keys(tiers).map(tier=>[tier,basketContents(allocateBasket(tier as keyof typeof tiers,[],stock,user.district))])),
    demo:demoEnabled(),
    subscriptions:subscriptions.map(sub=>({...sub,excludedCrops:excludedNames(sub.excludedCrops),contents:basketContents(allocateBasket(sub.tier,excludedNames(sub.excludedCrops),stock,sub.buyer.district))})),
  };
});
export const POST = endpoint(async req=>{
  const user = await requireUser("CONSUMER");
  const input = await payload(req,subscriptionSchema);
  const tier = tiers[input.tier];
  return db.basketSubscription.create({data:{...input,buyerId:user.id,weeklyPrice:tier.price,farmerShareAmount:tier.farm,nextDeliveryAt:nextBasketDate(input.deliveryDay)}});
});
