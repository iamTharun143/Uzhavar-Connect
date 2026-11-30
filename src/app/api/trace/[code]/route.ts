import { requireUser } from "@/server/auth";
import { endpoint } from "@/server/http";
import { readTrace } from "@/server/trace";

export const GET = endpoint<{code:string}>(async (_req,{code})=>readTrace(code,await requireUser()));
