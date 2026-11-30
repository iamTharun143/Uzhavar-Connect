import { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { cropFor,districts } from "../src/lib/catalog";

const db = new PrismaClient({datasourceUrl:process.env.UZHAVAR_DATABASE_URL});
const feed = z.array(z.object({
  cropName:z.string().trim().min(2).max(80),
  tamilName:z.string().trim().min(2).max(80),
  district:z.enum(districts),
  wholesaleRatePerKg:z.number().int().positive().max(10000),
  cityRetailRatePerKg:z.number().int().positive().max(10000),
  source:z.string().trim().min(2).max(80),
  observedAt:z.string().datetime().refine(value=>Date.parse(value)<=Date.now(),"Observation must be in the past"),
})).min(1).max(2000);

async function sync() {
  const url = new URL(process.env.MANDI_FEED_URL??"");
  if (url.protocol!=="https:") throw new Error("Configure an HTTPS MANDI_FEED_URL");
  const token = process.env.MANDI_FEED_TOKEN;
  const response = await fetch(url,{headers:token?{Authorization:"Bearer "+token}:undefined,redirect:"error",signal:AbortSignal.timeout(15000)});
  if (!response.ok) throw new Error("Feed returned HTTP "+response.status);
  const rows = feed.parse(await response.json());
  let changed = 0;
  await db.$transaction(async tx=>{
    for (const row of rows) {
      const cropName = cropFor(row.cropName)?.cropName??row.cropName;
      const where = {cropName_district:{cropName,district:row.district}};
      const observedAt = new Date(row.observedAt);
      const previous = await tx.mandiBenchmark.findUnique({where,select:{observedAt:true}});
      if (previous?.observedAt && previous.observedAt>=observedAt) continue;
      const data = {...row,cropName,observedAt};
      await tx.mandiBenchmark.upsert({where,create:data,update:data});
      changed++;
    }
  },{timeout:20000});
  console.log("Updated "+changed+" mandi benchmarks.");
}

sync().catch(error=>{console.error(error.message);process.exitCode=1;}).finally(()=>db.$disconnect());
