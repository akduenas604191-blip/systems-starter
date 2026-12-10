// Server side only: asks Claude to write the escalation. Used by src/app/api/escalation/route.ts.
// The API key is read from ANTHROPIC_API_KEY on the server and never reaches the browser.
import Anthropic from "@anthropic-ai/sdk";
import { buildEscalationPrompt, ESCALATION_SYSTEM_PROMPT, type EscalationFacts } from "./escalation";

// Haiku: the fastest, cheapest Claude model, and plenty for a short message.
export const ESCALATION_MODEL = "claude-haiku-5-5";

// The browser gives up after 30 seconds (S4 criterion 6), so the server must finish first:
// at most 2 tries of 12 seconds each.
const TIMEOUT_MS = 12_000;
const MAX_RETRIES = 1;

export class EscalationError extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = "EscalationError";
  }
}

// Returns the message text. Throws if Claude declines, gets cut off, or the request fails.
// `client` is passed in so tests can use a fake one.
export async function writeEscalation(facts: EscalationFacts, client: Anthropic): Promise<string> {
  const response = await client.messages.create(
    {
      model: ESCALATION_MODEL,
      max_tokens: 4000, // includes Claude's thinking; the message itself is under 150 words
      output_config: { effort: "low" }, // a short, simple message doesn't need deep thinking
      system: ESCALATION_SYSTEM_PROMPT,
      messages: [{ role: "user", content: buildEscalationPrompt(facts) }],
    },
    { timeout: TIMEOUT_MS, maxRetries: MAX_RETRIES },
  );

  if (response.stop_reason === "refusal") throw new EscalationError("Claude declined the request");
  if (response.stop_reason === "max_tokens") throw new EscalationError("Message was cut off");

  const text = response.content
    .map((block) => (block.type === "text" ? block.text : ""))
    .join("")
    .trim();
  if (text === "") throw new EscalationError("Claude sent back an empty message");
  return text;
}
