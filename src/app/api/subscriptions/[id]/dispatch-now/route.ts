import { dispatchSchema } from "@/lib/phase-two";
import { demoEnabled } from "@/lib/session";
import { ApiError,requireUser } from "@/server/auth";
import { endpoint,payload } from "@/server/http";
import { dispatchBasket } from "@/server/subscriptions";

export const POST = endpoint<{id:string}>(async (req,{id})=>{
  const user = await requireUser("CONSUMER","ADMIN");
  if (!demoEnabled()) throw new ApiError(403,"Demo dispatch is unavailable");
  const input = req.body?await payload(req,dispatchSchema):{};
  return dispatchBasket(id,"demo",{buyerId:user.role==="CONSUMER"?user.id:undefined,expectedDeliveryAt:input.expectedDeliveryAt});
});
