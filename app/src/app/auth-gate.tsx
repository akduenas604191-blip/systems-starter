"use client";

// Sign-in with email and password. Shows the tracker only to a signed-in user, and gives the
// tracker a store tied to that user's id, so every row it inserts has user_id = their id.
//
// Signing up needs nothing else from the app: a trigger in the database (on_auth_user_created,
// see architecture/policies.sql) adds the matching users row and settings row.
import { useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { getSupabase, supabaseConfigError } from "@/lib/supabase";
import { createSupabaseStore } from "@/lib/db";
import Tracker from "./tracker";

const input =
  "rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900";
const button =
  "rounded border border-zinc-300 px-3 py-1.5 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800";
const primary =
  "rounded bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900";

export default function AuthGate() {
  const [session, setSession] = useState<Session | null>(null);
  const [checking, setChecking] = useState(true);
  const configError = supabaseConfigError();

  // Find out whether someone is already signed in, and follow sign-in / sign-out after that.
  useEffect(() => {
    if (supabaseConfigError()) return;
    const supabase = getSupabase();
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setChecking(false);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, newSession) => setSession(newSession));
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id ?? null;
  // A new store only when a different person signs in (not on every token refresh).
  const store = useMemo(
    () => (userId ? createSupabaseStore(getSupabase(), userId) : null),
    [userId],
  );

  if (configError) {
    return (
      <p role="alert" className="text-sm text-red-700 dark:text-red-400">
        {configError}
      </p>
    );
  }
  if (checking) return <p className="text-sm text-zinc-500">Loading…</p>;
  if (!session || !store) return <SignInForm />;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-zinc-500">
        <span>Signed in as {session.user.email}</span>
        <button type="button" className={button} onClick={() => getSupabase().auth.signOut()}>
          Sign out
        </button>
      </div>
      <Tracker store={store} />
    </div>
  );
}

function SignInForm() {
  const [mode, setMode] = useState<"sign-in" | "sign-up">("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const signingUp = mode === "sign-up";

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    if (email.trim() === "" || password === "") {
      setError("Enter your email and a password.");
      return;
    }
    setBusy(true);
    const auth = getSupabase().auth;
    const { data, error } = signingUp
      ? await auth.signUp({ email: email.trim(), password })
      : await auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);

    if (error) {
      setError(error.message);
    } else if (signingUp && !data.session) {
      // The project asks new users to confirm their email before they can sign in.
      setNotice("Account created. Check your email for a confirmation link, then sign in.");
      setMode("sign-in");
    }
    // On success, AuthGate sees the new session and shows the tracker.
  }

  return (
    <section className="flex max-w-sm flex-col gap-4" aria-labelledby="auth-heading">
      <h2 id="auth-heading" className="text-lg font-semibold">
        {signingUp ? "Create an account" : "Sign in"}
      </h2>
      <form noValidate className="flex flex-col gap-3" onSubmit={submit}>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">Email</span>
          <input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={input}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">Password</span>
          <input
            type="password"
            autoComplete={signingUp ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={input}
          />
        </label>
        <button type="submit" className={primary} disabled={busy}>
          {busy ? "Please wait…" : signingUp ? "Create account" : "Sign in"}
        </button>
      </form>
      {error && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-400">
          {error}
        </p>
      )}
      {notice && <p className="text-sm text-emerald-700 dark:text-emerald-400">{notice}</p>}
      <button
        type="button"
        className="self-start text-sm underline"
        onClick={() => {
          setMode(signingUp ? "sign-in" : "sign-up");
          setError(null);
        }}
      >
        {signingUp ? "Already have an account? Sign in" : "New here? Create an account"}
      </button>
    </section>
  );
}
