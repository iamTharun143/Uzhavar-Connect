import { Farmer } from "@/components/farmer";
import { pageUser } from "@/server/page-user";
import { cropFor } from "@/lib/catalog";
export const metadata = {title:"Farm overview"};
export default async function Page({searchParams}:{searchParams:Promise<{crop?:string}>}) {
  const user = await pageUser("FARMER");
  const {crop} = await searchParams;
  const suggested = typeof crop==="string"?cropFor(crop):undefined;
  const initialCrop = suggested?{cropName:suggested.cropName,tamilName:suggested.tamilName,category:suggested.category}:undefined;
  return <Farmer key={suggested?.slug??"overview"} user={{...user,kycSubmittedAt:user.kycSubmittedAt?.toISOString()??null}} initialCrop={initialCrop}/>;
}
