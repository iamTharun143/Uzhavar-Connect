import { redirect } from "next/navigation";
import { home } from "@/lib/catalog";
import { currentUser } from "@/server/auth";
export default async function Index() {
  const user = await currentUser();
  redirect(user?home[user.role]:"/login");
}
