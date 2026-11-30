import { voiceSchema } from "@/lib/schemas";
import { requireUser } from "@/server/auth";
import { endpoint,payload } from "@/server/http";
import { parseVoice } from "@/server/voice-parser";
export const POST = endpoint(async req=>{
  await requireUser("FARMER");
  return parseVoice((await payload(req,voiceSchema)).transcript);
});
