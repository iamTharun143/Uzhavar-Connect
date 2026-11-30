import { requireUser,sessionResponse } from "@/server/auth";
import { endpoint } from "@/server/http";
export const POST = endpoint(async ()=>{
  await requireUser();
  return sessionResponse({ok:true});
});
