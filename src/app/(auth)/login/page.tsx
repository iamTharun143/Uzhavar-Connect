import { redirect } from "next/navigation";
import { AuthPage } from "@/components/auth-form";
import { home } from "@/lib/catalog";
import { demoEnabled } from "@/lib/session";
import { currentUser } from "@/server/auth";
export const metadata = {title:"Sign in"};
export default async function Login({searchParams}:{searchParams:Promise<{returnTo?:string|string[]}>}) {
  const user = await currentUser();
  const {returnTo:requested} = await searchParams;
  const returnTo = typeof requested==="string" && /^\/trace\/[a-z0-9-]{4,120}$/i.test(requested)?requested:undefined;
  if (user) redirect(returnTo??home[user.role]);
  return <AuthPage returnTo={returnTo} showDemo={demoEnabled()}/>;
}
