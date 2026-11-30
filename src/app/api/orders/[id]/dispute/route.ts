import { disputeSchema } from "@/lib/phase-two";
import { requireUser } from "@/server/auth";
import { raiseDispute } from "@/server/escrow";
import { endpoint,payload } from "@/server/http";

export const POST = endpoint<{id:string}>(async (req,{id})=>{
  const user = await requireUser("CONSUMER","B2B_BUYER");
  return raiseDispute(user,id,await payload(req,disputeSchema));
});
