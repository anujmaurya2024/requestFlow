import { redirect } from "next/navigation";
import { DashboardClient } from "@/components/dashboard-client";
import { getAuthContext } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const auth = await getAuthContext();
  if (!auth.ok) redirect("/login");
  return <DashboardClient role={auth.context.profile.role} />;
}
