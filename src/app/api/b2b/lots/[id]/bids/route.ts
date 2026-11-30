import { bidSchema } from "@/lib/schemas";
import { requireUser } from "@/server/auth";
import { endpoint,payload } from "@/server/http";
import { bidOnLot } from "@/server/trade";
export const POST = endpoint<{id:string}>(async (req,{id})=>{
  const user = await requireUser("B2B_BUYER");
  return bidOnLot(user,id,await payload(req,bidSchema));
});
