import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "@/components/login-form";

export const metadata: Metadata = { title: "Sign in | RequestFlow" };
export const dynamic = "force-dynamic";

export default function LoginPage() {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  return (
    <main className="login-page">
      <section className="login-panel" aria-labelledby="login-title">
        <Link className="wordmark" href="/" aria-label="RequestFlow home">RequestFlow</Link>
        <div className="login-copy">
          <h1 id="login-title">Sign in to your workspace</h1>
          <p>Use your assigned Creator or Reviewer account.</p>
        </div>
        <LoginForm configured={configured} />
      </section>
    </main>
  );
}
