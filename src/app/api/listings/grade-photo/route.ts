import { photoSchema } from "@/lib/phase-two";
import { ApiError, requireUser } from "@/server/auth";
import { endpoint,payload } from "@/server/http";
import { gradePhoto } from "@/server/quality";

export const POST = endpoint(async req=>{
  await requireUser("FARMER");
  let input;
  if (req.headers.get("content-type")?.includes("multipart/form-data")) {
    const form = await req.formData();
    const photo = form.get("photo")??form.get("file");
    if (photo instanceof File) {
      if (photo.size>2_000_000) throw new ApiError(413,"Photo must be 2 MB or smaller");
      input = photoSchema.parse({dataUrl:"data:"+photo.type+";base64,"+Buffer.from(await photo.arrayBuffer()).toString("base64")});
    } else {
      input = photoSchema.parse({preset:form.get("preset")});
    }
  } else {
    input = await payload(req,photoSchema);
  }
  const {grade,freshnessScore,defectFlags} = await gradePhoto(input);
  return {grade,freshnessScore,defectFlags};
});
