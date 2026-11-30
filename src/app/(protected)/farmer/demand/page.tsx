import { DemandPlanner } from "@/components/phase-two/demand";
import { pageUser } from "@/server/page-user";
export const metadata = {title:"City demand"};
export default async function Page() {
  const user = await pageUser("FARMER","ADMIN");
  return <DemandPlanner canList={user.role==="FARMER"&&user.kycStatus==="VERIFIED"}/>;
}
