import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CLASSIFY_MESSAGES } from "@/lib/reply-labels";

// Fake Claude: records calls and answers with a fixed label.
const parse = vi.fn();
vi.mock("@anthropic-ai/sdk", () => ({
  default: class {
    messages = { parse };
  },
}));

// Fake Supabase: "good-token" belongs to a signed-in user, anything else doesn't.
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    auth: {
      getUser: async (token: string) =>
        token === "good-token"
          ? { data: { user: { id: "user-1" } }, error: null }
          : { data: { user: null }, error: new Error("invalid token") },
    },
  }),
}));

const { POST } = await import("./route");

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.test");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "test-publishable-key");
  parse.mockReset();
});
afterEach(() => vi.unstubAllEnvs());

function post(body: unknown, headers: Record<string, string> = {}) {
  return POST(
    new Request("http://localhost/api/classify", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
    }),
  );
}

describe("POST /api/classify", () => {
  it("refuses a request with no sign-in and never calls Claude (S5 criterion 8)", async () => {
    const response = await post({ reply: "I'll submit tonight" });
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: CLASSIFY_MESSAGES.signedOut });
    expect(parse).not.toHaveBeenCalled();
  });

  it("refuses a token Supabase doesn't recognize", async () => {
    const response = await post({ reply: "I'll submit tonight" }, { Authorization: "Bearer bad-token" });
    expect(response.status).toBe(401);
    expect(parse).not.toHaveBeenCalled();
  });

  it("rejects an empty reply from a signed-in user without calling Claude (S5 criterion 2)", async () => {
    const response = await post({ reply: "   " }, { Authorization: "Bearer good-token" });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: CLASSIFY_MESSAGES.empty });
    expect(parse).not.toHaveBeenCalled();
  });

  it("returns the label and reason to a signed-in user", async () => {
    parse.mockResolvedValue({
      stop_reason: "end_turn",
      parsed_output: { label: "Will submit", reason: "They say they'll submit tonight." },
      usage: { input_tokens: 580, output_tokens: 40 },
    });
    const response = await post({ reply: "I'll submit tonight" }, { Authorization: "Bearer good-token" });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      label: "Will submit",
      reason: "They say they'll submit tonight.",
    });
  });
});
