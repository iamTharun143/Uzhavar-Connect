import { TracePage } from "@/components/phase-two/trace";
import { pageUser } from "@/server/page-user";
export const metadata = {title:"Batch traceability"};
export default async function Page({params}:{params:Promise<{code:string}>}) {
  await pageUser("FARMER","CONSUMER","B2B_BUYER","LOGISTICS","ADMIN");
  return <TracePage code={(await params).code}/>;
}
