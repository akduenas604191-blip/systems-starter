// Browser side: sends JSON to one of our own AI routes with the signed-in user's token.
// Never throws: any problem comes back as { ok: false }.
import { getSupabase } from "./supabase";

export const AI_TIMEOUT_MS = 30_000;

export type PostResult =
  | { ok: true; body: Record<string, unknown> }
  | { ok: false; reason: "signed-out" | "failed"; error?: string };

export async function postSignedIn(
  path: string,
  payload: unknown,
  timeoutMs: number = AI_TIMEOUT_MS,
): Promise<PostResult> {
  // The AI routes only answer signed-in users, so send this user's access token.
  let token: string | undefined;
  try {
    token = (await getSupabase().auth.getSession()).data.session?.access_token;
  } catch {
    token = undefined;
  }
  if (!token) return { ok: false, reason: "signed-out" };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    const body = (await response.json().catch(() => null)) as Record<string, unknown> | null;
    if (response.ok && body) return { ok: true, body };
    const error = typeof body?.error === "string" ? body.error : undefined;
    return { ok: false, reason: response.status === 401 ? "signed-out" : "failed", error };
  } catch {
    return { ok: false, reason: "failed" }; // network error or timed out
  } finally {
    clearTimeout(timer);
  }
}
