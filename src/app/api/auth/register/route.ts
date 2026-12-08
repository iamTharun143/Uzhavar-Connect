import { hash } from "bcryptjs";
import { registerSchema } from "@/lib/schemas";
import { home } from "@/lib/catalog";
import { db } from "@/server/db";
import { ApiError,profile,sessionResponse } from "@/server/auth";
import { endpoint,payload } from "@/server/http";

export const POST = endpoint(async req=>{
  const {password,...data} = await payload(req,registerSchema);
  if (data.email?.endsWith("@uzhavar.demo")) throw new ApiError(400,"Use an email address outside the demo domain");
  const user = await db.user.create({data:{...data,passwordHash:await hash(password,12)},select:profile});
  return sessionResponse({user,redirect:home[user.role]},user.id,201);
});
