import { listingPatchSchema } from "@/lib/schemas";
import { ApiError,requireUser } from "@/server/auth";
import { db } from "@/server/db";
import { endpoint,payload } from "@/server/http";
import { stockFor } from "@/server/orders";

export const PATCH = endpoint<{id:string}>(async (req,{id})=>{
  const user = await requireUser("FARMER");
  const input = await payload(req,listingPatchSchema);
  const listing = await db.produceListing.findFirst({where:{id,farmerId:user.id}});
  if (!listing) throw new ApiError(404,"Listing not found");
  const kg = input.availableKg??listing.availableKg;
  if (kg===0 && input.status && input.status!=="SOLD_OUT") throw new ApiError(409,"Restock before reopening this listing");
  const status = input.status??(input.availableKg===undefined?listing.status:stockFor(kg));
  return db.produceListing.update({where:{id,farmerId:user.id,availableKg:listing.availableKg},data:{...input,status}});
});
