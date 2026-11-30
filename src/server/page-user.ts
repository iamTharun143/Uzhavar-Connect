import { redirect } from "next/navigation";
import type { Role } from "@prisma/client";
import { home } from "@/lib/catalog";
import { currentUser } from "./auth";

export async function pageUser(...roles:Role[]) {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (!roles.includes(user.role)) redirect(home[user.role]);
  return user;
}
