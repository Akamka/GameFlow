import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { getSessionUser } from "@/lib/auth";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }
  if (!user.emailVerifiedAt) {
    redirect(`/verify?email=${encodeURIComponent(user.email)}`);
  }
  return <AppShell>{children}</AppShell>;
}

