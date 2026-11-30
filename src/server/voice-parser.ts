import { crops } from "@/lib/catalog";
import { ApiError } from "./auth";

const tamilDigits = "௦௧௨௩௪௫௬௭௮௯";
export function parseVoice(input:string) {
  const transcript = input.normalize("NFC").toLowerCase().replace(/[௦-௯]/g,digit=>String(tamilDigits.indexOf(digit))).replace(/[,;]+/g," ");
  const aliases = crops.flatMap(crop=>[crop.tamilName,...crop.aliases].map(alias=>({alias,crop}))).sort((a,b)=>b.alias.length-a.alias.length);
  const match = aliases.find(({alias})=>(" "+transcript.replace(/[^\p{L}\p{M}\p{N}]+/gu," ")+" ").includes(" "+alias+" "));
  const quantity = transcript.match(/(\d+)\s*(?:kgs?\b|kilos?\b|kilograms?\b|கிலோ|கிலோகிராம்)/u)?.[1];
  const amount = transcript.match(/(?:₹|\brs\.?|\bat\b|விலை|ரூபாய்|கிலோ|\bkilo\b|\bkg\b)\s*(\d+)(?:\s*\/\s*kg)?\s*$/u)?.[1] ??
    transcript.match(/(\d+)\s*(?:ரூபாய்|ரூ|rupees)\s*$/u)?.[1] ??
    (transcript.match(/\d+/g)?.length === 2 ? transcript.match(/\d+\s*$/)?.[0] : undefined);
  if (!match || !quantity || !amount || +quantity<1 || +quantity>10000 || +amount<1 || +amount>10000) {
    throw new ApiError(422,"Include a crop, its weight in kg, and the price per kg");
  }
  const {cropName,tamilName,category} = match.crop;
  return {cropName,tamilName,category,availableKg:Number(quantity),farmerPricePerKg:Number(amount)};
}
