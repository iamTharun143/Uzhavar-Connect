import type { Role } from "@prisma/client";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { db } from "./db";
import { cookieName, issueSession, readSession, sessionAge } from "@/lib/session";

export class ApiError extends Error {
  constructor(public status:number,message:string) {
    super(message);
  }
}
export const profile = {id:true,name:true,email:true,phone:true,role:true,district:true,village:true,verified:true,walletBalance:true,kycStatus:true,landParcelId:true,kycSubmittedAt:true,kycReviewNote:true} as const;
export async function currentUser() {
  const id = await readSession((await cookies()).get(cookieName)?.value);
  return id ? db.user.findUnique({where:{id},select:profile}) : null;
}
export type Viewer = NonNullable<Awaited<ReturnType<typeof currentUser>>>;
export async function requireUser(...roles:Role[]) {
  const user = await currentUser();
  if (!user) throw new ApiError(401,"Sign in to continue");
  if (roles.length && !roles.includes(user.role)) throw new ApiError(403,"This action is unavailable for your role");
  return user;
}
export async function requireVerifiedFarmer() {
  const farmer = await requireUser("FARMER");
  if (farmer.kycStatus!=="VERIFIED") throw new ApiError(403,"Farmer verification is required to publish");
  return farmer;
}
export async function sessionResponse(body:object,id?:string,status=200) {
  const response = NextResponse.json(body,{status});
  response.cookies.set(cookieName,id ? await issueSession(id) : "",{
    httpOnly:true, sameSite:"lax", secure:process.env.NODE_ENV==="production" && process.env.UZHAVAR_LOCAL_DEMO!=="1", path:"/",maxAge:id?sessionAge:0
  });
  return response;
}
