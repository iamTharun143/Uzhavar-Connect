import { resolveSchema } from "@/lib/phase-two";
import { requireUser } from "@/server/auth";
import { resolveDispute } from "@/server/escrow";
import { endpoint,payload } from "@/server/http";

export const POST = endpoint<{id:string}>(async (req,{id})=>{
  const admin = await requireUser("ADMIN");
  return resolveDispute(admin.id,id,await payload(req,resolveSchema));
});
