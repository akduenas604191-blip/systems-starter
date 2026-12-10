// Browser side: asks our own /api/escalation route for an AI-written escalation. Never throws,
// so a problem can only show a message; it can't stop the tracker from working (S4 criterion 6).
import { postSignedIn } from "./api-client";
import { ESCALATION_MESSAGES, type EscalationFacts } from "./escalation";

export type EscalationResult = { ok: true; message: string } | { ok: false; message: string };

export async function requestEscalation(facts: EscalationFacts): Promise<EscalationResult> {
  const result = await postSignedIn("/api/escalation", facts);
  if (result.ok && typeof result.body.message === "string") {
    return { ok: true, message: result.body.message };
  }
  if (!result.ok && result.reason === "signed-out") {
    return { ok: false, message: ESCALATION_MESSAGES.signedOut };
  }
  return { ok: false, message: ESCALATION_MESSAGES.failed };
}
