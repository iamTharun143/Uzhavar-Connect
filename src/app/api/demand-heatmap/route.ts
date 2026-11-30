import { z } from "zod";
import { cities } from "@/lib/phase-two";
import { requireUser } from "@/server/auth";
import { demandMatrix } from "@/server/demand";
import { endpoint } from "@/server/http";

export const GET = endpoint(async req=>{
  await requireUser("FARMER","ADMIN");
  const city = z.enum(cities).optional().parse(req.nextUrl.searchParams.get("city")??undefined);
  return {signals:await demandMatrix(city)};
});
