import { redirect } from "next/navigation";
import { RequestForm } from "@/components/request-form";
import { AppShell } from "@/components/app-shell";
import { getAuthContext } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function NewRequestPage() {
  const auth = await getAuthContext();
  if (!auth.ok) redirect("/login");
  if (auth.context.profile.role !== "creator") redirect("/dashboard");

  return <AppShell role="creator"><RequestForm /></AppShell>;
}
