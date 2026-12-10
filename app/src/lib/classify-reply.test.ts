import { describe, expect, it, vi } from "vitest";
import type Anthropic from "@anthropic-ai/sdk";
import {
  CLASSIFY_MAX_TOKENS,
  CLASSIFY_MODEL,
  CLASSIFY_SYSTEM_PROMPT,
  ClassifyError,
  classifyReply,
} from "./classify-reply";
import { CLASSIFY_MESSAGES, REPLY_LABELS, replyProblem } from "./reply-labels";

// A stand-in for the Anthropic client, so these tests never call the real API.
function fakeClient(response: Record<string, unknown>) {
  const parse = vi.fn().mockResolvedValue({
    stop_reason: "end_turn",
    usage: { input_tokens: 420, output_tokens: 31 },
    ...response,
  });
  return { client: { messages: { parse } } as unknown as Anthropic, parse };
}

describe("replyProblem (S5 criteria 2 and 3)", () => {
  it("rejects empty and too-long replies, accepts normal ones", () => {
    expect(replyProblem("   ")).toBe(CLASSIFY_MESSAGES.empty);
    expect(replyProblem("x".repeat(2001))).toBe(CLASSIFY_MESSAGES.tooLong);
    expect(replyProblem("x".repeat(2000))).toBeNull();
    expect(replyProblem("Will do it tonight")).toBeNull();
  });
});

describe("classifyReply", () => {
  it("sends only the reply to Haiku with a small token limit, and returns label, reason, and tokens", async () => {
    const { client, parse } = fakeClient({
      parsed_output: { label: "Needs help", reason: "They can't find the hotel receipt." },
    });
    const result = await classifyReply("  I lost the hotel receipt, what do I do?  ", client);

    expect(result).toEqual({
      classification: { label: "Needs help", reason: "They can't find the hotel receipt." },
      usage: { inputTokens: 420, outputTokens: 31 },
    });
    const request = parse.mock.calls[0][0];
    expect(request.model).toBe(CLASSIFY_MODEL);
    expect(request.max_tokens).toBe(CLASSIFY_MAX_TOKENS);
    expect(request.system).toBe(CLASSIFY_SYSTEM_PROMPT);
    expect(request.messages).toEqual([
      { role: "user", content: "<reply>\nI lost the hotel receipt, what do I do?\n</reply>" },
    ]);
  });

  it("names every label in the prompt", () => {
    for (const label of REPLY_LABELS) expect(CLASSIFY_SYSTEM_PROMPT).toContain(`"${label}"`);
  });

  it("throws on a label outside the five, a refusal, or a cut-off answer (S5 criterion 6)", async () => {
    for (const response of [
      { parsed_output: { label: "Angry", reason: "Sounds upset." } },
      { parsed_output: null },
      { stop_reason: "refusal", parsed_output: null },
      { stop_reason: "max_tokens", parsed_output: null },
    ]) {
      await expect(classifyReply("ok", fakeClient(response).client)).rejects.toThrow(ClassifyError);
    }
  });
});
