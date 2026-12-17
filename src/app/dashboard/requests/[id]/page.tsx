import { redirect } from "next/navigation";
import { RequestDetails } from "@/components/request-details";
import { AppShell } from "@/components/app-shell";
import { getAuthContext } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function RequestDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthContext();
  if (!auth.ok) redirect("/login");
  const { id } = await params;
  return <AppShell role={auth.context.profile.role}><RequestDetails id={id} role={auth.context.profile.role} /></AppShell>;
}
