import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { demoPassword,demos } from "../src/lib/catalog";

const base = process.env.UZHAVAR_BASE_URL??"http://localhost:3000";
const db = new PrismaClient({datasourceUrl:process.env.UZHAVAR_DATABASE_URL});
const address = "12 Beach Road, Palavakkam, Chennai";

async function call(path:string,options:{method?:string;body?:unknown;cookie?:string;status?:number}={}) {
  const {method="GET",body,cookie,status=200} = options;
  const headers = new Headers();
  if (cookie) headers.set("Cookie",cookie);
  if (body!==undefined) headers.set("Content-Type","application/json");
  const response = await fetch(base+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),redirect:"manual"});
  const text = await response.text();
  assert.equal(response.status,status,method+" "+path+" returned "+response.status+" "+text.slice(0,500));
  return {response,data:response.headers.get("content-type")?.includes("json")?JSON.parse(text):text};
}
async function login(index:number) {
  const {response,data} = await call("/api/auth/login",{method:"POST",body:{identifier:demos[index].email,password:demoPassword}});
  const header = response.headers.get("set-cookie");
  assert(header && header.includes("HttpOnly") && header.includes("SameSite=lax"));
  return {cookie:header.split(";")[0],user:data.user as {id:string;walletBalance:number}};
}
async function verify() {
  const gate = await call("/market",{status:307});
  assert.match(gate.response.headers.get("location")??"",/\/login$/);
  await call("/api/orders",{status:401});
  const email = "verify-"+crypto.randomUUID()+"@uzhavar.demo";
  const registration = await call("/api/auth/register",{method:"POST",status:201,body:{name:"Verification Buyer",email,password:demoPassword,role:"CONSUMER",district:"Chennai"}});
  const registeredCookie = registration.response.headers.get("set-cookie")?.split(";")[0];
  assert(registeredCookie);
  assert.equal(registration.data.redirect,"/market");
  assert.equal(registration.data.user.passwordHash,undefined);
  const {data:session} = await call("/api/auth/me",{cookie:registeredCookie});
  assert.equal(session.user.email,email);

  const farmer = await login(0);
  const {data:draft} = await call("/api/voice/parse",{method:"POST",cookie:farmer.cookie,body:{transcript:"௨௦௦ கிலோ சின்ன வெங்காயம் விலை ௪௮"}});
  assert.equal(draft.cropName,"Small Onion");
  assert.equal(draft.availableKg,200);
  assert.equal(draft.farmerPricePerKg,48);
  const {data:listing} = await call("/api/listings",{method:"POST",cookie:farmer.cookie,body:{...draft,grade:"GRADE_A",farmingType:"NATURAL",harvestedAt:new Date().toISOString()}});
  assert.equal((await db.produceListing.findUniqueOrThrow({where:{id:listing.id}})).availableKg,200);

  const buyer = await login(1);
  await call("/api/listings",{method:"PATCH",cookie:buyer.cookie,status:405});
  await call("/api/listings/"+listing.id,{method:"PATCH",cookie:buyer.cookie,status:403,body:{availableKg:0}});
  const {data:market} = await call("/api/listings?search=Small+Onion",{cookie:buyer.cookie});
  assert(market.listings.some((row:{id:string})=>row.id===listing.id));
  const {data:pools} = await call("/api/group-buys",{cookie:buyer.cookie});
  const pool = pools.pools.find((row:{status:string;targetKg:number;currentKg:number})=>row.status==="OPEN"&&row.targetKg-row.currentKg>=2);
  assert(pool,"Seed an open pool with room for 2 kg");
  const {data:joined} = await call("/api/group-buys/"+pool.id+"/join",{method:"POST",cookie:buyer.cookie,body:{quantityKg:2,deliveryAddress:address}});
  assert.equal(joined.pool.currentKg,pool.currentKg+2);
  const contribution = await db.groupBuyContribution.findUniqueOrThrow({where:{orderId:joined.order.id},include:{order:{include:{escrow:true,logisticsRun:true}}}});
  assert.equal(contribution.quantityKg,2);
  assert.equal(contribution.order.escrow?.status,"HELD");
  assert.equal(contribution.order.logisticsRun.status,"ASSIGNED");
  assert.equal((await db.produceListing.findUniqueOrThrow({where:{id:pool.listing.id}})).availableKg,pool.listing.availableKg-2);

  const {data:checkedOut} = await call("/api/orders",{method:"POST",cookie:buyer.cookie,body:{items:[{listingId:listing.id,quantityKg:3}],deliveryAddress:address}});
  const direct = await db.order.findUniqueOrThrow({where:{id:checkedOut.orders[0].id},include:{escrow:true,logisticsRun:true}});
  assert.equal(direct.escrow?.status,"HELD");
  assert.equal(direct.farmerPayoutAmount,144);
  assert.equal((await db.produceListing.findUniqueOrThrow({where:{id:listing.id}})).availableKg,197);

  const bulk = await login(2);
  const {data:lot} = await call("/api/b2b/lots",{method:"POST",cookie:farmer.cookie,body:{cropName:draft.cropName,tamilName:draft.tamilName,quantityKg:20,floorPricePerKg:30,grade:"GRADE_A",harvestedAt:new Date().toISOString(),expiresAt:new Date(Date.now()+86400000).toISOString()}});
  const bidPath = "/api/b2b/lots/"+lot.id+"/bids";
  await call(bidPath,{method:"POST",cookie:bulk.cookie,status:409,body:{bidPricePerKg:29,deliveryAddress:address}});
  await call(bidPath,{method:"POST",cookie:bulk.cookie,body:{bidPricePerKg:35,deliveryAddress:address}});
  await call(bidPath,{method:"POST",cookie:bulk.cookie,status:409,body:{bidPricePerKg:35,deliveryAddress:address}});
  const {data:accepted} = await call("/api/b2b/lots/"+lot.id+"/accept",{method:"POST",cookie:farmer.cookie,body:{}});
  assert.equal(accepted.lot.status,"ACCEPTED");
  assert.equal(accepted.order.orderType,"B2B_BID");
  assert.equal(accepted.order.escrow.status,"HELD");
  const {data:bulkLots} = await call("/api/b2b/lots",{cookie:bulk.cookie});
  const surplus = bulkLots.lots.find((row:{status:string;isSurplusRescue:boolean})=>row.status==="OPEN"&&row.isSurplusRescue);
  assert(surplus,"Seed an open surplus lot");
  const {data:claimed} = await call("/api/b2b/lots/"+surplus.id+"/accept",{method:"POST",cookie:bulk.cookie,body:{deliveryAddress:address}});
  assert.equal(claimed.order.orderType,"SURPLUS_RESCUE");
  assert.equal(claimed.order.escrow.status,"HELD");

  const driver = await login(3);
  const run = direct.logisticsRun;
  assert(run.driverId===null || run.driverId===driver.user.id);
  const unsettled = await db.escrowTransaction.findMany({where:{status:"HELD",order:{logisticsRunId:run.id}}});
  const farmerIncrement = unsettled.filter(escrow=>escrow.farmerId===farmer.user.id).reduce((sum,escrow)=>sum+escrow.farmerNetAmount,0);
  const driverIncrement = unsettled.reduce((sum,escrow)=>sum+escrow.logisticsNetAmount,0);
  const [beforeFarmer,beforeDriver] = await Promise.all([farmer.user.id,driver.user.id].map(id=>db.user.findUniqueOrThrow({where:{id}})));
  const runPath = "/api/logistics/runs/"+run.id+"/status";
  await call(runPath,{method:"PATCH",cookie:driver.cookie,status:422,body:{status:"PICKED_UP",batchQrCode:"WRONG-QR"}});
  await call(runPath,{method:"PATCH",cookie:driver.cookie,body:{status:"PICKED_UP",batchQrCode:run.batchQrCode}});
  for (let i=0;i<2;i++) await call(runPath,{method:"PATCH",cookie:driver.cookie,body:{status:"DELIVERED",batchQrCode:run.batchQrCode}});
  const [afterFarmer,afterDriver] = await Promise.all([farmer.user.id,driver.user.id].map(id=>db.user.findUniqueOrThrow({where:{id}})));
  assert.equal(afterFarmer.walletBalance-beforeFarmer.walletBalance,farmerIncrement);
  assert.equal(afterDriver.walletBalance-beforeDriver.walletBalance,driverIncrement);
  assert.equal((await db.escrowTransaction.findUniqueOrThrow({where:{orderId:direct.id}})).status,"RELEASED");
  assert.equal(await db.walletLedger.count({where:{orderId:direct.id}}),2);
  const {data:tracker} = await call("/api/orders",{cookie:buyer.cookie});
  assert(tracker.orders.some((row:{id:string;status:string;escrow:{status:string}})=>row.id===direct.id && row.status==="DELIVERED" && row.escrow.status==="RELEASED"));
  console.log("Passed registration, auth gates, role access, Tamil parsing, listing publication, group-buy and direct checkout, bulk bidding, surplus rescue, QR verification and idempotent escrow settlement.");
}
verify().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>db.$disconnect());
