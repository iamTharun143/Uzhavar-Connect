import { BulkMarket } from "@/components/bulk-market";
import { pageUser } from "@/server/page-user";
export const metadata = {title:"Bulk market"};
export default async function Page() {
  await pageUser("B2B_BUYER");
  return <BulkMarket/>;
}
