import { Orders } from "@/components/orders";
import { pageUser } from "@/server/page-user";
export const metadata = {title:"Orders"};
export default async function Page() {
  const user = await pageUser("FARMER","CONSUMER","B2B_BUYER");
  return <Orders canReport={user.role!=="FARMER"}/>;
}
