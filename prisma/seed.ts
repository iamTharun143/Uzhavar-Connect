import { hash } from "bcryptjs";
import { PrismaClient, type Role } from "@prisma/client";
import { crops, cropImage, demoPassword, demos } from "../src/lib/catalog";
import { seedPhaseTwo } from "./phase-two-seed";

const db = new PrismaClient({datasourceUrl:process.env.UZHAVAR_DATABASE_URL});
const hour = 3600000;
const relative = (hours:number) => new Date(Date.now()+hours*hour);

async function seed() {
  const passwordHash = await hash(demoPassword,12);
  const accounts:{name:string;district:string;village:string;role:Role;email:string}[] = [
    {name:"Muthu Vel",district:"Dindigul",village:"Oddanchatram",...demos[0]},
    {name:"Meera Raman",district:"Chennai",village:"Palavakkam",...demos[1]},
    {name:"Arun Kumar",district:"Chennai",village:"Mylapore",...demos[2]},
    {name:"Selvam Raj",district:"Chennai",village:"Koyambedu",...demos[3]},
    {name:"Kavitha Gounder",district:"Coimbatore",village:"Pollachi",role:"FARMER",email:"kavitha@uzhavar.demo"},
    {name:"R. Lakshmi",district:"Theni",village:"Chinnamanur",role:"FARMER",email:"lakshmi@uzhavar.demo"},
    {name:"Chandran Mani",district:"Salem",village:"Attur",role:"FARMER",email:"chandran@uzhavar.demo"},
  ];
  const users = [];
  for (const account of accounts) {
    const {name,district,village,role,email} = account;
    users.push(await db.user.upsert({where:{email},update:{},create:{name,district,village,role,email,passwordHash,verified:true}}));
  }
  const [farmer,buyer,bulk,driver] = users;
  const growerIndexes = [0,6,0,4,5,5,4,0,6,4,5,6];
  const listings = [];
  for (const [i,crop] of crops.entries()) {
    const grower = users[growerIndexes[i]];
    const {cropName,tamilName,category,wholesale,retail,slug} = crop;
    await db.mandiBenchmark.upsert({
      where:{cropName_district:{cropName,district:grower.district}},
      update:{},
      create:{cropName,tamilName,district:grower.district,wholesaleRatePerKg:wholesale,cityRetailRatePerKg:retail}
    });
    listings.push(await db.produceListing.upsert({
      where:{id:"demo-"+slug},update:{},create:{
        id:"demo-"+slug,farmerId:grower.id,cropName,tamilName,category,imageUrl:cropImage(slug),
        grade:i%5===4?"GRADE_B":"GRADE_A",farmingType:i%3===0?"NATURAL":i%3===1?"ORGANIC":"REGULAR",
        availableKg:85+i*9,farmerPricePerKg:wholesale+6+(i%4),
        retailComparePricePerKg:retail,harvestedAt:relative(-4-i*1.8),district:grower.district,village:grower.village,
      }
    }));
  }
  const runData = {driverId:driver.id,originDistrict:"Dindigul",destinationDistrict:"Chennai",originCluster:"Oddanchatram Cluster",destinationHub:"Chennai South Hub",vehicleNumber:"TN 57 AK 4826"};
  await db.logisticsRun.upsert({where:{id:"demo-run-a"},update:{},create:{...runData,id:"demo-run-a",runCode:"RUN-2041",batchQrCode:"BATCH-UZH-2041",pickupTime:relative(6)}});
  const transit = await db.logisticsRun.upsert({where:{id:"demo-run-b"},update:{},create:{...runData,id:"demo-run-b",runCode:"RUN-2038",batchQrCode:"BATCH-UZH-2038",pickupTime:relative(-2),status:"PICKED_UP",totalWeightKg:12}});
  for (const [index,localityName] of ["Palavakkam / OMR","Anna Nagar","Velachery"].entries()) {
    const listing = listings[[0,2,5][index]];
    const id = "demo-pool-"+index;
    const quantityKg = [38,26,19][index];
    await db.$transaction(async tx=>{
      if (await tx.groupBuyPool.findUnique({where:{id}})) return;
      const cutoffAt = relative(30+index*8);
      await tx.groupBuyPool.create({data:{id,localityName,city:"Chennai",listingId:listing.id,targetKg:[50,60,45][index],currentKg:quantityKg,discountedLogisticsPerKg:2,cutoffAt}});
      const run = await tx.logisticsRun.create({data:{...runData,originDistrict:listing.district,originCluster:(listing.village??listing.district)+" Cluster",groupPoolId:id,runCode:"RUN-POOL-"+index,batchQrCode:"BATCH-POOL-"+index,pickupTime:cutoffAt,totalWeightKg:quantityKg}});
      const farmerPayoutAmount = listing.farmerPricePerKg*quantityKg;
      const logisticsAmount = 2*quantityKg;
      const platformFeeAmount = 2*quantityKg;
      const totalAmount = farmerPayoutAmount+logisticsAmount+platformFeeAmount;
      const order = await tx.order.create({data:{
        orderCode:"UZH-2026-POOL-"+index,buyerId:buyer.id,farmerId:listing.farmerId,orderType:"GROUP_BUY",
        logisticsRunId:run.id,deliveryAddress:"12 Beach Road, "+localityName+", Chennai",totalAmount,farmerPayoutAmount,logisticsAmount,platformFeeAmount,
        items:{create:{listingId:listing.id,cropName:listing.cropName,quantityKg,unitPrice:listing.farmerPricePerKg+4,retailComparePricePerKg:listing.retailComparePricePerKg}},
        escrow:{create:{buyerId:buyer.id,farmerId:listing.farmerId,totalHeldAmount:totalAmount,farmerNetAmount:farmerPayoutAmount,logisticsNetAmount:logisticsAmount,upiReference:"UPI-DEMO-POOL-"+index}}
      }});
      await tx.groupBuyContribution.create({data:{poolId:id,buyerId:buyer.id,orderId:order.id,quantityKg,totalAmount}});
      await tx.produceListing.update({where:{id:listing.id},data:{availableKg:{decrement:quantityKg}}});
    });
  }
  for (const index of [0,2,5,7]) {
    const listing = listings[index];
    const floor = listing.farmerPricePerKg-5;
    await db.bulkLot.upsert({where:{id:"demo-lot-"+index},update:{},create:{
      id:"demo-lot-"+index,farmerId:listing.farmerId,cropName:listing.cropName,tamilName:listing.tamilName,quantityKg:180+index*20,
      floorPricePerKg:floor,currentHighestBidPerKg:index===5?null:floor+3,highestBidderId:index===5?null:bulk.id,isSurplusRescue:index===5,
      grade:index===5?"GRADE_B":"GRADE_A",harvestedAt:listing.harvestedAt,expiresAt:relative(index===5?12:54+index),
      ...(index===5?{}:{bids:{create:[{buyerId:bulk.id,bidPricePerKg:floor+3,deliveryAddress:"18 Luz Church Road, Mylapore, Chennai"}]}}),
    }});
  }
  for (const [i,quantityKg] of [20,34,48,12].entries()) {
    const historical = i<3;
    const listing = listings[i%2===0?0:2];
    const orderCode = "UZH-2026-"+(1038+i);
    const releasedAt = historical?relative(-(i+1)*24):null;
    await db.$transaction(async tx=>{
      if (await tx.order.findUnique({where:{orderCode}})) return;
      const run = historical ? await tx.logisticsRun.create({data:{...runData,runCode:"RUN-20"+(20+i),batchQrCode:"BATCH-UZH-20"+(20+i),pickupTime:relative(-(i+1)*24-4),status:"DELIVERED",totalWeightKg:quantityKg}}) : transit;
      const farmerNetAmount = listing.farmerPricePerKg*quantityKg;
      const logisticsNetAmount = 5*quantityKg;
      const platformFeeAmount = 2*quantityKg;
      const totalAmount = farmerNetAmount+logisticsNetAmount+platformFeeAmount;
      const order = await tx.order.create({data:{
        orderCode,orderType:"DIRECT",buyerId:buyer.id,farmerId:farmer.id,logisticsRunId:run.id,
        deliveryAddress:"12 Beach Road, Palavakkam, Chennai",status:historical?"DELIVERED":"IN_TRANSIT",
        totalAmount,farmerPayoutAmount:farmerNetAmount,logisticsAmount:logisticsNetAmount,platformFeeAmount,createdAt:relative(historical?-(i+1)*24-8:-8),
        items:{create:{listingId:listing.id,cropName:listing.cropName,quantityKg,unitPrice:listing.farmerPricePerKg+7,retailComparePricePerKg:listing.retailComparePricePerKg}},
        escrow:{create:{buyerId:buyer.id,farmerId:farmer.id,totalHeldAmount:totalAmount,farmerNetAmount,logisticsNetAmount,upiReference:"UPI-DEMO-"+i,status:historical?"RELEASED":"HELD",releasedAt}},
      }});
      if (!releasedAt) return;
      await tx.walletLedger.createMany({data:[
        {userId:farmer.id,orderId:order.id,amount:farmerNetAmount,type:"ESCROW_RELEASE",note:"UPI-DEMO-"+i,createdAt:releasedAt},
        {userId:driver.id,orderId:order.id,amount:logisticsNetAmount,type:"LOGISTICS_PAYOUT",note:"UPI-DEMO-"+i,createdAt:releasedAt},
      ]});
      await tx.user.update({where:{id:farmer.id},data:{walletBalance:{increment:farmerNetAmount}}});
      await tx.user.update({where:{id:driver.id},data:{walletBalance:{increment:logisticsNetAmount}}});
    });
  }
  await seedPhaseTwo(db,passwordHash,farmer,buyer,bulk);
  console.log("Seeded marketplace, dispatch, and Phase 2 workflows.");
}
seed().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>db.$disconnect());
