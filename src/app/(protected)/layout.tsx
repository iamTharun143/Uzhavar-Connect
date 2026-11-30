import { redirect } from "next/navigation";
import { currentUser } from "@/server/auth";
import { Shell } from "@/components/shell";
export default async function Protected({children}:{children:React.ReactNode}) {
  const user = await currentUser();
  if (!user) redirect("/login");
  return <Shell user={{...user,kycSubmittedAt:user.kycSubmittedAt?.toISOString()??null}}>{children}</Shell>;
}
