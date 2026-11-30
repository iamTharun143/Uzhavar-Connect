import { redirect } from "next/navigation";
import { AuthPage } from "@/components/auth-form";
import { home } from "@/lib/catalog";
import { currentUser } from "@/server/auth";
export const metadata = {title:"Create account"};
export default async function Register() {
  const user = await currentUser();
  if (user) redirect(home[user.role]);
  return <AuthPage register/>;
}
