import { requireUser } from "@/server/auth";
import { endpoint } from "@/server/http";
export const GET = endpoint(async ()=>({user:await requireUser()}));
