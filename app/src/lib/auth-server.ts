// Server side only: checks that a request comes from a signed-in user of this app. The AI routes
// call this first, so a stranger who finds their URLs can't spend our API credits.

import { createClient } from "@supabase/supabase-js";

// Reads "Authorization: Bearer <token>" and asks Supabase whether the token belongs to a real,
// signed-in user.
export async function isSignedIn(request: Request): Promise<boolean> {
  const token = request.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!token || !url || !key) return false;
  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase.auth.getUser(token);
  return !error && data.user !== null;
}
