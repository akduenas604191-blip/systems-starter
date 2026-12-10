// Browser side: asks our own /api/escalation route for an AI-written escalation. Never throws,
// so a problem can only show a message; it can't stop the tracker from working (S4 criterion 6).
import { ESCALATION_MESSAGES, type EscalationFacts } from "./escalation";
import { getSupabase } from "./supabase";

export type EscalationResult = { ok: true; message: string } | { ok: false; message: string };

export const ESCALATION_TIMEOUT_MS = 30_000;

export async function requestEscalation(
  facts: EscalationFacts,
  timeoutMs: number = ESCALATION_TIMEOUT_MS,
): Promise<EscalationResult> {
  // The route only answers signed-in users, so send this user's access token with the request.
  let token: string | undefined;
  try {
    token = (await getSupabase().auth.getSession()).data.session?.access_token;
  } catch {
    token = undefined;
  }
  if (!token) return { ok: false, message: ESCALATION_MESSAGES.signedOut };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch("/api/escalation", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(facts),
      signal: controller.signal,
    });
    const body = (await response.json().catch(() => null)) as Record<string, unknown> | null;
    if (response.ok && typeof body?.message === "string") return { ok: true, message: body.message };
    const error = typeof body?.error === "string" ? body.error : ESCALATION_MESSAGES.failed;
    return { ok: false, message: error };
  } catch {
    return { ok: false, message: ESCALATION_MESSAGES.failed }; // network error or timed out
  } finally {
    clearTimeout(timer);
  }
}
