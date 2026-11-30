import { GroupBuy } from "@/components/group-buy";
import { pageUser } from "@/server/page-user";
export const metadata = {title:"Group buys"};
export default async function Page() {
  await pageUser("CONSUMER");
  return <GroupBuy/>;
}
