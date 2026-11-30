import type { PrismaClient,User } from "@prisma/client";
import { crops,cropImage } from "../src/lib/catalog";
import { demoAdmin,pendingFarmers,tiers } from "../src/lib/phase-two";
import { gradePhoto } from "../src/server/quality";
import { carryForwardVerifiedFarmers } from "../src/server/kyc";
import { nextBasketDate } from "../src/server/subscriptions";

export async function seedPhaseTwo(db:PrismaClient, passwordHash:string, farmer:User,buyer:User,bulk:User) {
  const now = new Date();
  // Phase 1 trusted farmers keep their verified access after schema synchronization.
  await carryForwardVerifiedFarmers(db);
  await db.user.updateMany({where:{id:farmer.id,landParcelId:null,kycStatus:"VERIFIED"},data:{landParcelId:"TN-DGL-PATTA-2041"}});
  const admin = await db.user.upsert({where:{email:demoAdmin.email},update:{},create:{
    email:demoAdmin.email,name:"Priya Natarajan",role:"ADMIN",district:"Chennai",passwordHash,
  }});
  for (const row of [
    {email:pendingFarmers.grower,name:"Selvi Murugan",district:"Theni",village:"Bodinayakanur",landParcelId:"TN-THN-PATTA-2816",kycReviewNote:null},
    {email:pendingFarmers.trader,name:"K. Prakash",district:"Coimbatore",village:"Pollachi",landParcelId:"TN-CBE-PATTA-9902",kycReviewNote:"Flagged for review · Self-reported bulk trading activity"},
  ]) {
    await db.user.upsert({where:{email:row.email},update:{},create:{...row,role:"FARMER",passwordHash,kycSubmittedAt:now}});
  }

  const tier = tiers.ESSENTIAL_5KG;
  await db.basketSubscription.upsert({where:{id:"demo-basket"},update:{},create:{
    id:"demo-basket",buyerId:buyer.id,tier:"ESSENTIAL_5KG",weeklyPrice:tier.price,farmerShareAmount:tier.farm,deliveryDay:"SATURDAY",
    deliveryAddress:"12 Beach Road, Palavakkam, Chennai",excludedCrops:["Green Chilli"],nextDeliveryAt:nextBasketDate("SATURDAY",now),
  }});
  const organicFarmer = await db.user.findUniqueOrThrow({where:{email:"kavitha@uzhavar.demo"}});
  for (const name of tiers.ORGANIC_8KG.crops) {
    const crop = crops.find(row=>row.cropName===name)!;
    if (await db.produceListing.findFirst({where:{cropName:name,farmingType:"ORGANIC"},select:{id:true}})) continue;
    await db.produceListing.upsert({where:{id:"demo-organic-"+crop.slug},update:{},create:{
      id:"demo-organic-"+crop.slug,farmerId:organicFarmer.id,cropName:name,tamilName:crop.tamilName,category:crop.category,
      imageUrl:cropImage(crop.slug),grade:"GRADE_A",farmingType:"ORGANIC",availableKg:45,farmerPricePerKg:crop.wholesale+12,
      retailComparePricePerKg:crop.retail,harvestedAt:new Date(+now-18*3600000),district:organicFarmer.district,village:organicFarmer.village,
    }});
  }

  const entries = [
    ["Chennai","Country Tomato",94,270,14],["Chennai","Small Onion",86,150,8],["Chennai","Okra",70,175,4],
    ["Chennai","Red Banana",47,90,-8],["Coimbatore","Spinach",89,180,12],["Coimbatore","Brinjal",58,122,2],
    ["Coimbatore","Ponni Rice",54,150,-2],["Madurai","Drumstick",82,215,9],["Madurai","Carrot",60,205,1],["Madurai","Green Chilli",44,102,-6],
  ] as const;
  for (const [city,cropName,demandIndex,supplyGapKg,priceTrendPct] of entries) {
    const tamilName = crops.find(row=>row.cropName===cropName)!.tamilName;
    await db.demandSignal.upsert({where:{city_cropName:{city,cropName}},update:{},create:{city,cropName,tamilName,demandIndex,supplyGapKg,priceTrendPct}});
  }
  const quality = await gradePhoto({preset:"shallots"});
  await db.qualityCheck.upsert({where:{listingId:"demo-shallots"},update:{},create:{listingId:"demo-shallots",...quality}});
  await db.lotMessage.upsert({where:{id:"demo-message-1"},update:{},create:{
    id:"demo-message-1",lotId:"demo-lot-0",senderId:bulk.id,buyerId:bulk.id,message:"Ready for 5 AM pickup?",
  }});
  await db.lotMessage.upsert({where:{id:"demo-message-2"},update:{},create:{
    id:"demo-message-2",lotId:"demo-lot-0",senderId:farmer.id,buyerId:bulk.id,message:"ஆம், காலை 5 மணிக்குத் தயாராக இருக்கும்.",
  }});
  for (const [i,user] of [farmer,buyer,bulk,admin].entries()) {
    for (const channel of (i===0?["IN_APP","WHATSAPP","SMS"]:["IN_APP"]) as ("IN_APP"|"WHATSAPP"|"SMS")[]) {
      await db.notificationLog.upsert({where:{id:"demo-alert-"+i+"-"+channel},update:{},create:{
        id:"demo-alert-"+i+"-"+channel,userId:user.id,channel,titleEn:"Harvest update",titleTa:"அறுவடை புதுப்பிப்பு",
        bodyEn:"Oddanchatram small onions · 85 kg harvested",bodyTa:"ஒட்டன்சத்திரம் சின்ன வெங்காயம் · 85 கிலோ அறுவடை",
      }});
    }
  }
  await db.$transaction(async tx=>{
    if(await tx.dispute.findUnique({where:{id:"demo-dispute"}})) return;
    const order = await tx.order.findFirst({
      where:{orderCode:"UZH-2026-1041",buyerId:buyer.id,farmerId:farmer.id,escrow:{status:"HELD"},dispute:null},
      select:{id:true},
    });
    if (!order) return;
    await tx.escrowTransaction.update({where:{orderId:order.id,status:"HELD"},data:{status:"DISPUTED"}});
    await tx.dispute.create({data:{
      id:"demo-dispute",orderId:order.id,raisedById:buyer.id,reason:"QUALITY_ISSUE",
      evidenceNote:"Several onions arrived with soft outer layers.",photoUrl:quality.imageUrl,
    }});
  });
}
