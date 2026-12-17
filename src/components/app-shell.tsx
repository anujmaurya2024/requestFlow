"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import type { UserRole } from "@/lib/types";
import { createClient } from "@/lib/supabase/client";

export function AppShell({ role, children }: { role: UserRole; children: ReactNode }) {
  const router = useRouter();
  const roleLabel = role === "creator" ? "Creator" : "Reviewer";

  async function signOut() {
    await createClient().auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-top">
          <Link href="/dashboard" className="wordmark">RequestFlow</Link>
          <span className="role-label">{roleLabel} workspace</span>
        </div>
        <nav className="primary-nav" aria-label="Main navigation">
          <Link href="/dashboard" className="nav-link">Requests</Link>
          {role === "creator" && <Link href="/dashboard/requests/new" className="nav-link">New request</Link>}
        </nav>
        <button className="signout-button" type="button" onClick={signOut}>Sign out</button>
      </aside>
      <div className="main-column">
        <header className="mobile-header">
          <Link href="/dashboard" className="wordmark">RequestFlow</Link>
          <span className="role-label">{roleLabel}</span>
          <button className="signout-button" type="button" onClick={signOut}>Sign out</button>
        </header>
        <main className="main-content">{children}</main>
      </div>
    </div>
  );
}
