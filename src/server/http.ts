import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { z, ZodError } from "zod";
import { ApiError } from "./auth";

export async function payload<T>(req:NextRequest,schema:z.ZodType<T,z.ZodTypeDef,unknown>) {
  let input:unknown;
  try { input = await req.json(); }
  catch { throw new ApiError(400,"Send a valid JSON request"); }
  return schema.parse(input);
}

export function endpoint<P extends Record<string,string> = Record<string,string>>(
  handler:(req:NextRequest,params:P)=>Promise<unknown>,
) {
  return async (req:NextRequest, context:{params:Promise<P>}) => {
    try {
      const origin = req.headers.get("origin");
      if (req.method !== "GET" && origin && new URL(origin).host !== req.headers.get("host")) {
        throw new ApiError(403,"Request origin does not match");
      }
      const result = await handler(req, await context.params);
      if (result instanceof Response) return result;
      return NextResponse.json(result,{headers:{"Cache-Control":"no-store"}});
    } catch (error) {
      if (error instanceof ApiError) return NextResponse.json({error:error.message},{status:error.status});
      if (error instanceof ZodError) return NextResponse.json({error:error.issues.map(issue=>issue.message).join(". ")},{status:400});
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === "P2002") return NextResponse.json({error:"That account or record already exists"},{status:409});
        if (["P1008","P2025","P2028","P2034"].includes(error.code)) return NextResponse.json({error:"The record changed. Refresh and try again."},{status:409});
      }
      console.error(error);
      return NextResponse.json({error:"Something went wrong. Try again."},{status:500});
    }
  };
}
