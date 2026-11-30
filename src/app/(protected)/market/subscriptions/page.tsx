import { Baskets } from "@/components/phase-two/subscriptions";
import { pageUser } from "@/server/page-user";
export const metadata = {title:"Weekly farm baskets"};
export default async function Page() {
  await pageUser("CONSUMER");
  return <Baskets/>;
}
