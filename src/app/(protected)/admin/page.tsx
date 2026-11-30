import { AdminDesk } from "@/components/phase-two/admin";
import { pageUser } from "@/server/page-user";
export const metadata = {title:"Admin desk"};
export default async function Page() {
  await pageUser("ADMIN");
  return <AdminDesk/>;
}
