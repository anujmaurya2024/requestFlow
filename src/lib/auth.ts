import "server-only";

import type { User } from "@supabase/supabase-js";
import { createClient, isSupabaseConfigured } from "./supabase/server";
import type { Database } from "./database.types";
import type { UserRole } from "./types";

export type UserProfile = Database["public"]["Tables"]["profiles"]["Row"];
export type AuthContext = { supabase: Awaited<ReturnType<typeof createClient>>; user: User; profile: UserProfile };
export type AuthResult =
  | { ok: true; context: AuthContext }
  | { ok: false; reason: "configuration" | "unauthenticated" | "profile" | "database" };

export async function getAuthContext(): Promise<AuthResult> {
  if (!isSupabaseConfigured()) return { ok: false, reason: "configuration" };

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { ok: false, reason: "unauthenticated" };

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
