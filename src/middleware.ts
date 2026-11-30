import { NextRequest, NextResponse } from "next/server";
import { cookieName, readSession } from "@/lib/session";

const publicPaths = new Set(["/login","/register","/api/auth/login","/api/auth/register"]);
export async function middleware(req:NextRequest) {
  const {pathname} = req.nextUrl;
  if (publicPaths.has(pathname)) return NextResponse.next();
  if (await readSession(req.cookies.get(cookieName)?.value)) return NextResponse.next();
  if (pathname.startsWith("/api/")) return NextResponse.json({error:"Sign in to continue"},{status:401});
  const login = new URL("/login",req.url);
  if (/^\/trace\/[a-z0-9-]{4,120}$/i.test(pathname)) login.searchParams.set("returnTo",pathname);
  return NextResponse.redirect(login);
}
export const config = {matcher:["/((?!_next/static|_next/image|favicon.ico|images/).*)"]};
