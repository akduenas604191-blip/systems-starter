// One shared Supabase client for the browser.
//
// It uses only the PUBLISHABLE key, which is safe in browser code: on its own it can do
// nothing, and row level security (architecture/policies.sql) limits every signed-in user
// to their own rows. The SECRET key skips those rules, so it must never appear here or in
// any NEXT_PUBLIC_ variable.
//
// Both values come from app/.env.local (git-ignored). They are written out in full as
// process.env.NEXT_PUBLIC_... because Next.js only copies a value into the browser bundle
// when it sees that exact text.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

let client: SupabaseClient | null = null;

// A message to show if either setting is missing, otherwise null.
export function supabaseConfigError(): string | null {
  return url && key
    ? null
    : "Missing Supabase settings. Add NEXT_PUBLIC_SUPABASE_URL and " +
        "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to app/.env.local, then restart `npm run dev`.";
}

export function getSupabase(): SupabaseClient {
  if (client) return client;
  const problem = supabaseConfigError();
  if (problem) throw new Error(problem);
  client = createClient(url!, key!);
  return client;
}
