import type { Prisma } from "@prisma/client";
import { ApiError,type Viewer } from "./auth";
import { db } from "./db";

const seller = {name:true,village:true,district:true,kycStatus:true,landParcelId:true} as const;
function grower(farmer:{name:string;village:string|null;district:string;kycStatus:string;landParcelId:string|null}) {
  return {name:farmer.name,village:farmer.village,district:farmer.district,verified:farmer.kycStatus==="VERIFIED",pattaVerified:farmer.kycStatus==="VERIFIED" && !!farmer.landParcelId};
}
const runFields = {runCode:true,originCluster:true,destinationHub:true,status:true,pickupTime:true,pickedUpAt:true,deliveredAt:true} as const;
const listingFields = {cropName:true,tamilName:true,harvestedAt:true,grade:true,quality:{select:{freshnessScore:true,defectFlags:true}}} as const;

export async function readTrace(code:string,user:Viewer) {
  if (!/^[a-z0-9-]{4,120}$/i.test(code)) throw new ApiError(404,"Trace not found");
  if (code.startsWith("LISTING-")) {
    const row = await db.produceListing.findUnique({where:{id:code.slice(8)},select:{
      ...listingFields,farmerId:true,farmer:{select:seller},farmerPricePerKg:true,logisticsFeePerKg:true,platformFeePerKg:true,
    }});
    if (!row || (row.farmer.kycStatus!=="VERIFIED" && row.farmerId!==user.id && user.role!=="ADMIN")) throw new ApiError(404,"Trace not found");
    const {cropName,tamilName,harvestedAt,grade,quality} = row;
    return {code,kind:"listing" as const,rows:[{
      farmer:grower(row.farmer),items:[{cropName,tamilName,harvestedAt,grade,quality,quantityKg:1}],
      farm:row.farmerPricePerKg,transit:row.logisticsFeePerKg,platform:row.platformFeePerKg,refund:0,total:row.farmerPricePerKg+row.logisticsFeePerKg+row.platformFeePerKg,
    }],run:null};
  }
  const visibility:Prisma.OrderWhereInput = user.role==="ADMIN"?{}:user.role==="LOGISTICS"?{logisticsRun:{driverId:user.id}}:
    user.role==="FARMER"?{farmerId:user.id}:{buyerId:user.id};
  const orders = await db.order.findMany({where:{...visibility,OR:[
    {orderCode:code},{logisticsRun:{batchQrCode:code}},{logisticsRun:{runCode:code}},
  ]},select:{
    orderCode:true,farmer:{select:seller},items:{select:{cropName:true,quantityKg:true,listing:{select:listingFields}}},
    logisticsRun:{select:runFields},totalAmount:true,farmerPayoutAmount:true,logisticsAmount:true,platformFeeAmount:true,
    escrow:{select:{farmerPaidAmount:true,logisticsPaidAmount:true,refundedAmount:true}},bulkLot:{select:{cropName:true,tamilName:true,harvestedAt:true,grade:true}},
  },orderBy:{createdAt:"asc"}});
  if (!orders.length) {
    if (user.role!=="ADMIN" && user.role!=="LOGISTICS") throw new ApiError(404,"Trace not found");
    const run = await db.logisticsRun.findFirst({where:{
      driverId:user.role==="LOGISTICS"?user.id:undefined,OR:[{batchQrCode:code},{runCode:code}],
    },select:runFields});
    if (!run) throw new ApiError(404,"Trace not found");
    return {code,kind:"batch" as const,run,rows:[]};
  }
  return {code,kind:"batch" as const,run:orders[0].logisticsRun,rows:orders.map(order=>{
    const refund = order.escrow?.refundedAmount??0;
    const farm = order.escrow?.farmerPaidAmount??order.farmerPayoutAmount;
    const transit = order.escrow?.logisticsPaidAmount??order.logisticsAmount;
    return {orderCode:order.orderCode,farmer:grower(order.farmer),items:order.items.map(({listing,cropName,quantityKg})=>({
      ...(listing??order.bulkLot),cropName,quantityKg,
    })),farm,transit,refund,platform:order.totalAmount-refund-farm-transit,total:order.totalAmount};
  })};
}
