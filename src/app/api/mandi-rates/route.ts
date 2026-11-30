import { requireUser } from "@/server/auth";
import { db } from "@/server/db";
import { endpoint } from "@/server/http";
export const GET = endpoint(async ()=>{
  await requireUser("FARMER","CONSUMER","B2B_BUYER");
  return {rates:await db.mandiBenchmark.findMany({orderBy:[{cropName:"asc"},{district:"asc"}]})};
});
