"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export function LoginForm({ configured }: { configured: boolean }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const supabase = createClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (signInError) {
        setError("We could not sign you in. Check your email and password.");
        return;
      }
      router.replace("/dashboard");
      router.refresh();
    } catch {
      setError("Supabase is not configured. Add the project URL and publishable key to .env.local.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="login-form" onSubmit={submit}>
      {!configured && <p className="notice notice-error" role="alert">Supabase is not configured. Add the project URL and publishable key to .env.local.</p>}
      <label htmlFor="email">Email</label>
      <input id="email" autoComplete="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
      <label htmlFor="password">Password</label>
      <input id="password" autoComplete="current-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} required />
      {error && <p className="notice notice-error" role="alert">{error}</p>}
      <button className="button button-primary button-wide" type="submit" disabled={loading || !configured}>
        {loading ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
