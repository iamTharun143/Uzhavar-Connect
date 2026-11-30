import { runSchema } from "@/lib/schemas";
import { requireUser } from "@/server/auth";
import { endpoint,payload } from "@/server/http";
import { advanceRun } from "@/server/trade";
export const PATCH = endpoint<{id:string}>(async (req,{id})=>{
  const user = await requireUser("LOGISTICS");
  return advanceRun(user,id,await payload(req,runSchema));
});
