import { Logistics } from "@/components/logistics";
import { pageUser } from "@/server/page-user";
export const metadata = {title:"Logistics"};
export default async function Page() {
  await pageUser("LOGISTICS");
  return <Logistics/>;
}
