import { acceptSchema } from "@/lib/schemas";
import { requireUser } from "@/server/auth";
import { endpoint,payload } from "@/server/http";
import { acceptLot } from "@/server/trade";
export const POST = endpoint<{id:string}>(async (req,{id})=>{
  const user = await requireUser("FARMER","B2B_BUYER");
  return acceptLot(user,id,await payload(req,acceptSchema));
});
