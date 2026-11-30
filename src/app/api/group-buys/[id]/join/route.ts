import { joinSchema } from "@/lib/schemas";
import { requireUser } from "@/server/auth";
import { endpoint,payload } from "@/server/http";
import { joinPool } from "@/server/trade";
export const POST = endpoint<{id:string}>(async (req,{id})=>{
  const user = await requireUser("CONSUMER");
  return joinPool(user,id,await payload(req,joinSchema));
});
