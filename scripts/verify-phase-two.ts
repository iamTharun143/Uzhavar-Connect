import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { PrismaClient } from "@prisma/client";
import { demoPassword,demos } from "../src/lib/catalog";
import { demoAdmin,pendingFarmers } from "../src/lib/phase-two";

const database = process.env.UZHAVAR_DATABASE_URL;
if (!database) throw new Error("Set UZHAVAR_DATABASE_URL to a seeded verification database");
const db = new PrismaClient({datasourceUrl:database});
const base = process.env.UZHAVAR_BASE_URL??"http://localhost:3000";
const deliveryAddress = "12 Beach Road, Palavakkam, Chennai";

async function call(path:string, options:{cookie?:string;method?:string;body?:unknown;status?:number}={}) {
  const {cookie,method="GET",body,status=200} = options;
  const headers = new Headers();
  if (cookie) headers.set("Cookie",cookie);
  if (body!==undefined) headers.set("Content-Type","application/json");
  const response = await fetch(base+path,{headers,method,body:body===undefined?undefined:JSON.stringify(body),redirect:"manual"});
  const isJson = response.headers.get("content-type")?.includes("json");
  const data = isJson ? await response.json() : null;
  assert.equal(response.status,status,method+" "+path+" returned "+response.status+" "+JSON.stringify(data).slice(0,400));
  return {response,data};
}

async function login(email:string) {
  const {response,data} = await call("/api/auth/login",{method:"POST",body:{identifier:email,password:demoPassword}});
  const cookie = response.headers.get("set-cookie")?.split(";")[0];
  assert(cookie);
  return {cookie,id:data.user.id as string,role:data.user.role as string,redirect:data.redirect as string};
}

async function verify() {
  const admin = await login(demoAdmin.email);
  const farmer = await login(demos[0].email);
  const buyer = await login(demos[1].email);
  const bulk = await login(demos[2].email);
  const logistics = await login(demos[3].email);
  const pending = await login(pendingFarmers.grower);
  assert.equal(admin.role,"ADMIN");
  assert.equal(admin.redirect,"/admin");
  await call("/api/admin/overview",{status:401});
  await call("/api/admin/overview",{cookie:farmer.cookie,status:403});
  await call("/api/auth/register",{method:"POST",status:400,body:{name:"Admin Signup",email:"forbidden@uzhavar.demo",password:demoPassword,role:"ADMIN",district:"Chennai"}});

  const overview = (await call("/api/admin/overview",{cookie:admin.cookie})).data;
  assert(overview.verifiedFarmers>=4 && overview.pendingKyc>=2 && overview.openDisputes>=1);
  const queue = (await call("/api/admin/kyc",{cookie:admin.cookie})).data;
  assert(queue.applications.some((row:{id:string;landParcelId:string})=>row.id===pending.id && row.landParcelId.includes("PATTA")));
  const listing = {cropName:"Small Onion",tamilName:"சின்ன வெங்காயம்",category:"VEGETABLES",grade:"GRADE_A",farmingType:"REGULAR",
    availableKg:20,farmerPricePerKg:44,harvestedAt:new Date().toISOString()};
  await call("/api/listings",{cookie:pending.cookie,method:"POST",body:listing,status:403});
  await call("/api/b2b/lots",{cookie:pending.cookie,method:"POST",body:{},status:403});
  const kycPath = "/api/admin/kyc/"+pending.id;
  const decision = {status:"VERIFIED",reason:"Checked against the demo Theni parcel record"};
  await call(kycPath,{cookie:admin.cookie,method:"PATCH",body:decision});
  await call(kycPath,{cookie:admin.cookie,method:"PATCH",body:decision,status:409});
  assert.equal((await db.user.findUniqueOrThrow({where:{id:pending.id}})).kycStatus,"VERIFIED");

  const candidate = await db.user.findUniqueOrThrow({where:{email:pendingFarmers.trader}});
  await call("/api/admin/kyc/"+candidate.id,{cookie:admin.cookie,method:"PATCH",body:{status:"REJECTED",reason:"Bulk trader evidence needs farm ownership records"}});
  const rejected = await login(pendingFarmers.trader);
  await call("/api/farmer/kyc",{cookie:rejected.cookie,method:"POST",body:{landParcelId:"TN-CBE-APP-2026",village:"Pollachi"}});
  assert.equal((await db.user.findUniqueOrThrow({where:{id:candidate.id}})).kycStatus,"PENDING");

  const gradePath = "/api/listings/grade-photo";
  const sample = await readFile("public/images/shallots.webp");
  const form = new FormData();
  form.set("photo",new Blob([new Uint8Array(sample)],{type:"image/webp"}),"shallots.webp");
  const upload = await fetch(base+gradePath,{method:"POST",headers:{Cookie:pending.cookie},body:form});
  assert.equal(upload.status,200);
  const grade = await upload.json();
  assert(grade.freshnessScore>=0 && grade.freshnessScore<=100 && grade.grade);
  const preset = (await call(gradePath,{cookie:pending.cookie,method:"POST",body:{preset:"shallots"}})).data;
  assert.deepEqual(grade,preset);
  const photo = {dataUrl:"data:image/webp;base64,"+sample.toString("base64")};
  const publish = (await call("/api/listings",{cookie:pending.cookie,method:"POST",body:{...listing,photo}})).data;
  const saved = await db.qualityCheck.findUniqueOrThrow({where:{listingId:publish.id}});
  assert.equal(saved.freshnessScore,grade.freshnessScore);
  assert.equal(saved.grade,grade.grade);
  await call(publish.imageUrl,{cookie:buyer.cookie});

  const tracePath = "/trace/LISTING-"+publish.id;
  const gate = await call(tracePath,{status:307});
  assert.equal(new URL(gate.response.headers.get("location")!).searchParams.get("returnTo"),tracePath);
  const listingTrace = (await call("/api"+tracePath,{cookie:buyer.cookie})).data;
  assert.equal(listingTrace.rows[0].farmer.pattaVerified,true);
  assert(!JSON.stringify(listingTrace).includes("TN-THN-PATTA"));
  assert.equal(listingTrace.rows[0].items[0].quality.freshnessScore,grade.freshnessScore);
  await call("/farmer/demand",{cookie:farmer.cookie});
  const demand = (await call("/api/demand-heatmap?city=Chennai",{cookie:farmer.cookie})).data.signals;
  assert(demand.length>=3 && demand.every((row:{city:string;demandIndex:number;deficitKg:number;estimatedDemandKg:number;activeSupplyKg:number})=>
    row.city==="Chennai" && row.demandIndex<=100 && row.deficitKg===row.estimatedDemandKg-row.activeSupplyKg));
  await call("/api/demand-heatmap",{cookie:buyer.cookie,status:403});

  const subscription = (await call("/api/subscriptions",{cookie:buyer.cookie,method:"POST",body:{
    tier:"ESSENTIAL_5KG",deliveryDay:"SATURDAY",excludedCrops:["Small Onion"],deliveryAddress,
  }})).data;
  const subPath = "/api/subscriptions/"+subscription.id;
  await call(subPath,{cookie:buyer.cookie,method:"PATCH",body:{status:"PAUSED"}});
  await call(subPath+"/dispatch-now",{cookie:buyer.cookie,method:"POST",body:{},status:409});
  const resume = (await call(subPath,{cookie:buyer.cookie,method:"PATCH",body:{status:"ACTIVE",deliveryDay:"SUNDAY",excludedCrops:["Small Onion","Green Chilli"]}})).data;
  const expected = {expectedDeliveryAt:resume.nextDeliveryAt};
  const dispatch = (await call(subPath+"/dispatch-now",{cookie:buyer.cookie,method:"POST",body:expected})).data;
  const repeat = (await call(subPath+"/dispatch-now",{cookie:buyer.cookie,method:"POST",body:expected})).data;
  assert.equal(dispatch.dispatchId,repeat.dispatchId);
  const orders = await db.order.findMany({where:{basketDispatchId:dispatch.dispatchId},include:{items:true,escrow:true,logisticsRun:true,notifications:true}});
  assert(orders.length>0 && orders.every(order=>order.escrow?.status==="HELD" && order.logisticsRun.status==="ASSIGNED" &&
    order.notifications.some(row=>row.userId===order.farmerId && row.channel==="WHATSAPP" && row.bodyEn && row.bodyTa)));
  assert.equal(orders.reduce((sum,order)=>sum+order.totalAmount,0),399);
  assert.equal(orders.reduce((sum,order)=>sum+order.farmerPayoutAmount,0),330);
  assert.equal(orders.flatMap(order=>order.items).reduce((sum,item)=>sum+item.quantityKg,0),5);
  assert(orders.flatMap(order=>order.items).every(item=>!["Small Onion","Green Chilli"].includes(item.cropName)));

  const order = orders[0];
  const reportPath = "/api/orders/"+order.id+"/dispute";
  const evidence = {reason:"QUALITY_ISSUE",evidenceNote:"Soft outer layers on the produce",photoUrl:photo.dataUrl};
  await call(reportPath,{cookie:bulk.cookie,method:"POST",body:evidence,status:404});
  const raised = (await call(reportPath,{cookie:buyer.cookie,method:"POST",body:evidence})).data;
  assert.equal((await db.escrowTransaction.findUniqueOrThrow({where:{orderId:order.id}})).status,"DISPUTED");
  assert((await call("/api/admin/disputes",{cookie:admin.cookie})).data.disputes.some((row:{id:string;photoUrl:string})=>row.id===raised.id && row.photoUrl.startsWith("data:image/webp")));
  const run = order.logisticsRun;
  const runPath = "/api/logistics/runs/"+run.id+"/status";
  await call(runPath,{cookie:logistics.cookie,method:"PATCH",body:{status:"PICKED_UP",batchQrCode:run.batchQrCode}});
  await call(runPath,{cookie:logistics.cookie,method:"PATCH",body:{status:"DELIVERED",batchQrCode:run.batchQrCode}});
  assert.equal(await db.walletLedger.count({where:{orderId:order.id}}),0);
  assert.equal((await db.escrowTransaction.findUniqueOrThrow({where:{orderId:order.id}})).status,"DISPUTED");
  const before = await db.user.findUniqueOrThrow({where:{id:order.farmerId}});
  const buyerBefore = await db.user.findUniqueOrThrow({where:{id:buyer.id}});
  const resolve = "/api/admin/disputes/"+raised.id+"/resolve";
  const partial = {status:"RESOLVED_PARTIAL",resolutionNote:"Refunded the affected produce",refundAmount:15};
  await call(resolve,{cookie:admin.cookie,method:"POST",body:{...partial,refundAmount:order.totalAmount},status:422});
  await call(resolve,{cookie:admin.cookie,method:"POST",body:partial});
  await call(resolve,{cookie:admin.cookie,method:"POST",body:partial,status:409});
  const after = await db.user.findUniqueOrThrow({where:{id:order.farmerId}});
  const buyerAfter = await db.user.findUniqueOrThrow({where:{id:buyer.id}});
  assert.equal(after.walletBalance-before.walletBalance,order.totalAmount-15);
  assert.equal(buyerAfter.walletBalance-buyerBefore.walletBalance,15);
  const ledger = await db.walletLedger.findMany({where:{orderId:order.id}});
  assert.equal(ledger.length,2);
  assert.equal(ledger.find(row=>row.type==="DISPUTE_REFUND")?.amount,15);
  const trace = (await call("/api/trace/"+order.orderCode,{cookie:buyer.cookie})).data;
  assert.equal(trace.run.status,"DELIVERED");
  assert.equal(trace.rows[0].refund,15);
  assert.equal(trace.rows[0].farm+trace.rows[0].transit+trace.rows[0].platform+trace.rows[0].refund,order.totalAmount);
  await call("/api/trace/"+order.orderCode,{cookie:bulk.cookie,status:404});

  const openLot = await db.bulkLot.findUniqueOrThrow({where:{id:"demo-lot-0"}});
  const inquiries = "/api/b2b/lots/"+openLot.id+"/messages";
  const message = "காலை 5 மணிக்கு அறுவடை தயாரா? · "+Date.now();
  await call(inquiries,{cookie:bulk.cookie,method:"POST",body:{message}});
  const received = (await call(inquiries,{cookie:farmer.cookie})).data.messages;
  assert(received.some((row:{message:string;senderId:string})=>row.message===message && row.senderId===bulk.id));
  await call(inquiries,{cookie:farmer.cookie,method:"POST",body:{message:"Yes, pickup is confirmed.",buyerId:bulk.id}});
  const alerts = (await call("/api/notifications",{cookie:farmer.cookie})).data;
  assert(alerts.unread>0 && alerts.alerts.some((row:{titleEn:string})=>row.titleEn==="New lot message"));
  assert(alerts.dispatches.every((row:{bodyEn:string;bodyTa:string})=>row.bodyEn && row.bodyTa));
  await call("/api/notifications/read-all",{cookie:farmer.cookie,method:"PATCH"});
  assert.equal((await call("/api/notifications",{cookie:farmer.cookie})).data.unread,0);

  const due = await db.basketSubscription.update({where:{id:subscription.id},data:{nextDeliveryAt:new Date(Date.now()-60000)}});
  const runner = spawnSync(process.execPath,["--import","tsx","scripts/dispatch-baskets.ts"],{encoding:"utf8",env:process.env});
  assert.equal(runner.status,0,runner.stdout+runner.stderr);
  const scheduled = await db.basketDispatch.findUniqueOrThrow({where:{subscriptionId_scheduledFor:{subscriptionId:due.id,scheduledFor:due.nextDeliveryAt}},include:{orders:true}});
  assert(scheduled.orders.length>0);
  console.log("Phase 2 passed: KYC gates and resubmission, photo upload and grades, demand, basket dispatch and scheduler, escrow freeze and exact split, trace RBAC, private messages, bilingual alerts.");
}
verify().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>db.$disconnect());
