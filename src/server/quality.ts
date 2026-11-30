import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import type { z } from "zod";
import { photoPresets,type photoSchema } from "@/lib/phase-two";
import { ApiError } from "./auth";

export type QualityResult = {grade:"GRADE_A"|"GRADE_B"|"GRADE_C";freshnessScore:number;defectFlags:string[]};
export interface QualityAnalyzer {
  analyze(image:Buffer):Promise<QualityResult>;
}
const inputPixels = 20_000_000;
const visualAnalyzer:QualityAnalyzer = {
  async analyze(image) {
    const source = sharp(image,{limitInputPixels:inputPixels});
    const meta = await source.metadata();
    const {data,info} = await source.rotate().resize(96,96,{fit:"inside"}).flatten({background:"#fff"}).toColourspace("srgb").raw().toBuffer({resolveWithObject:true});
    let dark=0,clipped=0,saturated=0;
    for (let i=0;i<data.length;i+=info.channels) {
      const channels = [data[i],data[i+1],data[i+2]];
      const low = Math.min(...channels);
      const high = Math.max(...channels);
      if (high<65) dark++;
      if (low>245) clipped++;
      if (high-low>50) saturated++;
    }
    const count = info.width*info.height;
    const defectFlags:string[] = [];
    const lowResolution = Math.min(meta.width??0,meta.height??0)<320;
    if (lowResolution) defectFlags.push("LOW_RESOLUTION");
    if (dark/count>.27) defectFlags.push("LOW_LIGHT");
    if (clipped/count>.22) defectFlags.push("OVEREXPOSED");
    if (saturated/count<.16) defectFlags.push("LOW_COLOUR_DETAIL");
    const freshnessScore = Math.max(20,Math.min(99,Math.round(85+14*saturated/count-12*dark/count-13*clipped/count-(lowResolution?22:0)-(saturated/count<.16?10:0))));
    return {grade:freshnessScore>=85?"GRADE_A":freshnessScore>=65?"GRADE_B":"GRADE_C",freshnessScore,defectFlags};
  },
};
export async function normalizePhoto(data:Buffer) {
  if (data.length>2_000_000) throw new ApiError(413,"Photo must be 2 MB or smaller");
  try {
    const image = sharp(data,{limitInputPixels:inputPixels,failOn:"error"});
    const metadata = await image.metadata();
    if (!["jpeg","png","webp"].includes(metadata.format??"") || (metadata.pages??1)>1) throw new Error("Unsupported image");
    return await image.rotate().resize({width:1000,height:1000,fit:"inside",withoutEnlargement:true}).flatten({background:"#fff"}).webp({quality:83}).toBuffer();
  } catch {
    throw new ApiError(422,"Use a valid JPEG, PNG or WebP photo");
  }
}
export const photoBytes = (dataUrl:string) => Buffer.from(dataUrl.slice(dataUrl.indexOf(",")+1),"base64");
export const asPhotoUrl = (data:Buffer) => "data:image/webp;base64,"+data.toString("base64");
export async function gradePhoto(input:z.infer<typeof photoSchema>,analyzer:QualityAnalyzer=visualAnalyzer) {
  const raw = "preset" in input ? await readFile(join(process.cwd(),"public",photoPresets[input.preset])) : photoBytes(input.dataUrl);
  const cleaned = await normalizePhoto(raw);
  return {...await analyzer.analyze(cleaned),imageUrl:asPhotoUrl(cleaned)};
}
