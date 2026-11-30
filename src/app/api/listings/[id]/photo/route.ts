import { ApiError,requireUser } from "@/server/auth";
import { db } from "@/server/db";
import { endpoint } from "@/server/http";
import { photoBytes } from "@/server/quality";

export const GET = endpoint<{id:string}>(async (_req,{id})=>{
  await requireUser();
  const row = await db.qualityCheck.findUnique({where:{listingId:id},select:{imageUrl:true}});
  if (!row) throw new ApiError(404,"Listing photo not found");
  return new Response(new Uint8Array(photoBytes(row.imageUrl)),{headers:{"Content-Type":"image/webp","Cache-Control":"private, max-age=3600","X-Content-Type-Options":"nosniff"}});
});
