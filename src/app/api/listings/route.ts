import type { Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { cropFor,cropImage } from "@/lib/catalog";
import { filtersSchema,listingSchema } from "@/lib/schemas";
import { requireUser,requireVerifiedFarmer } from "@/server/auth";
import { db } from "@/server/db";
import { endpoint,payload } from "@/server/http";
import { stockFor } from "@/server/orders";
import { split } from "@/server/pricing";
import { gradePhoto } from "@/server/quality";

export const GET = endpoint(async req=>{
  const filters = filtersSchema.parse(Object.fromEntries(req.nextUrl.searchParams));
  const user = filters.mine ? await requireUser("FARMER") : await requireUser("CONSUMER","FARMER","B2B_BUYER");
  const where:Prisma.ProduceListingWhereInput = {
    category:filters.category,district:filters.district,farmingType:filters.farmingType,
    ...(filters.mine?{farmerId:user.id}:{status:{not:"SOLD_OUT"},availableKg:{gt:0},farmer:{kycStatus:"VERIFIED"}}),
    ...(filters.search?{OR:["cropName","tamilName","village","district"].map(key=>({[key]:{contains:filters.search}}))}:{}),
  };
  const rows = await db.produceListing.findMany({where,include:{farmer:{select:{name:true,verified:true}}},orderBy:{harvestedAt:"desc"}});
  const listings = rows.map(row=>({...row,price:split(row.farmerPricePerKg,row.logisticsFeePerKg,row.platformFeePerKg)}));
  if (filters.sort==="price_asc") listings.sort((a,b)=>a.price.totalAmount-b.price.totalAmount);
  if (filters.sort==="highest_farmer_share") listings.sort((a,b)=>b.price.farmerShare-a.price.farmerShare);
  return {listings};
});
export const POST = endpoint(async req=>{
  const user = await requireVerifiedFarmer();
  const {photo,...input} = await payload(req,listingSchema);
  const result = photo ? await gradePhoto(photo) : undefined;
  const id = randomUUID();
  const crop = cropFor(input.cropName);
  const benchmark = await db.mandiBenchmark.findUnique({where:{cropName_district:{cropName:crop?.cropName??input.cropName,district:user.district}}})
    ?? await db.mandiBenchmark.findFirst({where:{cropName:crop?.cropName??input.cropName},orderBy:{updatedAt:"desc"}});
  return db.produceListing.create({data:{
    ...input,id,grade:result?.grade??input.grade,cropName:crop?.cropName??input.cropName,harvestedAt:new Date(input.harvestedAt),
    farmerId:user.id,district:user.district,village:user.village,imageUrl:result?"/api/listings/"+id+"/photo":crop?cropImage(crop.slug):null,
    status:stockFor(input.availableKg),retailComparePricePerKg:benchmark?.cityRetailRatePerKg,quality:result?{create:result}:undefined,
  }});
});
