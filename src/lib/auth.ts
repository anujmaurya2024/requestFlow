import "server-only";

import { createContextClient, verifyCredentials } from "@supabase/server/core";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createClient, getServerSupabaseEnv } from "./supabase/server";
import type { Database } from "./database.types";
import type { UserRole } from "./types";

export type UserProfile = Database["public"]["Tables"]["profiles"]["Row"];
export type AuthContext = { supabase: SupabaseClient<Database>; user: User; profile: UserProfile };
export type AuthResult =
  | { ok: true; context: AuthContext }
  | { ok: false; reason: "configuration" | "unauthenticated" | "profile" | "database" };

export async function getAuthContext(): Promise<AuthResult> {
  const env = getServerSupabaseEnv();
  if (!env) return { ok: false, reason: "configuration" };

  const cookieClient = await createClient();
  const { data: { session }, error: sessionError } = await cookieClient.auth.getSession();
  if (sessionError || !session?.access_token) return { ok: false, reason: "unauthenticated" };

  const { data: verified, error: verificationError } = await verifyCredentials(
    { token: session.access_token, apikey: null },
    { auth: "user", env },
  );
  if (verificationError || !verified?.token || !verified.userClaims) {
    return { ok: false, reason: "unauthenticated" };
  }

  const supabase = createContextClient<Database>({ auth: { token: verified.token }, env });
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user || user.id !== verified.userClaims.id) return { ok: false, reason: "unauthenticated" };

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("id, role, created_at")
    .eq("id", user.id)
    .maybeSingle();
  if (error) return { ok: false, reason: "database" };
  if (!profile || !isUserRole(profile.role)) return { ok: false, reason: "profile" };
  return { ok: true, context: { supabase, user, profile } };
}

export function isUserRole(role: string): role is UserRole {
  return role === "creator" || role === "reviewer";
}
