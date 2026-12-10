// Browser side: asks our own /api/classify route to label a reply. Never throws, so a problem
// can only show a message; it can't stop the tracker from working (S5 criterion 6).
import { postSignedIn } from "./api-client";
import {
  CLASSIFY_MESSAGES,
  ReplyClassificationSchema,
  type ReplyClassification,
} from "./reply-labels";

export type ClassifyResponse =
  | { ok: true; classification: ReplyClassification }
  | { ok: false; message: string };

export async function requestClassification(reply: string): Promise<ClassifyResponse> {
  const result = await postSignedIn("/api/classify", { reply });
  if (result.ok) {
    const parsed = ReplyClassificationSchema.safeParse(result.body);
    if (parsed.success) return { ok: true, classification: parsed.data };
    return { ok: false, message: CLASSIFY_MESSAGES.failed };
  }
  if (result.reason === "signed-out") return { ok: false, message: CLASSIFY_MESSAGES.signedOut };
  // 400s carry a message meant for the user (empty or too long); anything else is a failure.
  return { ok: false, message: result.error ?? CLASSIFY_MESSAGES.failed };
}
