import { compare } from "bcryptjs";
import { loginSchema } from "@/lib/schemas";
import { demoBuyerEmail,home } from "@/lib/catalog";
import { demoEnabled } from "@/lib/session";
import { db } from "@/server/db";
import { ApiError, profile, sessionResponse } from "@/server/auth";
import { endpoint,payload } from "@/server/http";

export const POST = endpoint(async req=>{
  const {identifier,password} = await payload(req,loginSchema);
  const account = await db.user.findUnique({where:identifier.includes("@")?{email:identifier}:{phone:identifier},select:{...profile,passwordHash:true}});
  const valid = await compare(password,account?.passwordHash??"$2b$12$C6UzMDM.H6dfI/f/IKcEe.5rICO0sNypd0QvV5fxaBcxwzV1elE4G");
  if (!account || !valid) throw new ApiError(401,"Email, phone, or password is incorrect");
  if (account.email?.endsWith("@uzhavar.demo") && !demoEnabled()) {
    if (account.email !== demoBuyerEmail || account.role !== "CONSUMER") {
      throw new ApiError(401,"Email, phone, or password is incorrect");
    }
    // The public credentials open a separate buyer workspace for each visitor.
    const guest = await db.user.create({
      data:{name:"Demo Buyer",district:account.district,role:"CONSUMER",passwordHash:"!"},
      select:profile,
    });
    return sessionResponse({user:guest,redirect:home[guest.role]},guest.id);
  }
  const {passwordHash:_,...user} = account;
  return sessionResponse({user,redirect:home[user.role]},user.id);
});
