import { Market } from "@/components/market";
import { pageUser } from "@/server/page-user";
export const metadata = {title:"Marketplace"};
export default async function Page() {
  const user = await pageUser("CONSUMER");
  return <Market viewerId={user.id}/>;
}
