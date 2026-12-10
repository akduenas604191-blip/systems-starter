// The reply labels for S5 (specs/user-stories.md), shared by the browser and the server.
// No network calls or API key here, so the browser can import it.
import { z } from "zod";

export const REPLY_LABELS = [
  "Will submit",
  "Needs help",
  "Disputes charge",
  "Away / later",
  "Unclear",
] as const;
export type ReplyLabel = (typeof REPLY_LABELS)[number];

// The exact shape Claude must answer with. The API enforces it (structured outputs), and Zod
// checks it again, so anything other than one of the five labels is rejected (S5 criterion 6).
export const ReplyClassificationSchema = z.object({
  label: z.enum(REPLY_LABELS),
  reason: z.string().min(1).max(300),
});
export type ReplyClassification = z.infer<typeof ReplyClassificationSchema>;

export const REPLY_MAX_CHARS = 2000;

export const CLASSIFY_MESSAGES = {
  empty: "Paste the employee's reply first.",
  tooLong: "That reply is too long (2,000 characters max).",
  privacy: "Remove names, emails, and phone numbers before classifying.",
  failed: "Couldn't classify this reply right now. Read it and decide yourself.",
  signedOut: "Sign in again to classify a reply.",
} as const;

// Checks a reply before sending it. Returns a message to show, or null if it's fine
// (S5 criteria 2 and 3).
export function replyProblem(reply: string): string | null {
  const text = reply.trim();
  if (text === "") return CLASSIFY_MESSAGES.empty;
  if (text.length > REPLY_MAX_CHARS) return CLASSIFY_MESSAGES.tooLong;
  return null;
}
