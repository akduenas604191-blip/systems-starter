import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS, groupOpenItems, sampleItems } from "@/lib/expenses";
import { ESCALATION_MESSAGES, escalationFacts } from "@/lib/escalation";

// Fake Claude: records calls and answers with a fixed message.
const create = vi.fn();
vi.mock("@anthropic-ai/sdk", () => ({
  default: class {
    messages = { create };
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
  create.mockReset();
});
afterEach(() => vi.unstubAllEnvs());

const TODAY = "2026-11-20";
const facts = escalationFacts(
  groupOpenItems(sampleItems(TODAY), TODAY, DEFAULT_SETTINGS).find((g) => g.employee === "E-1042")!,
  TODAY,
  DEFAULT_SETTINGS,
);

function post(body: unknown, headers: Record<string, string> = {}) {
  return POST(
    new Request("http://localhost/api/escalation", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
    }),
  );
}

describe("POST /api/escalation", () => {
  it("refuses a request with no sign-in and never calls Claude (S4 criterion 9)", async () => {
    const response = await post(facts);
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: ESCALATION_MESSAGES.signedOut });
    expect(create).not.toHaveBeenCalled();
  });

  it("refuses a token Supabase doesn't recognize", async () => {
    const response = await post(facts, { Authorization: "Bearer bad-token" });
    expect(response.status).toBe(401);
    expect(create).not.toHaveBeenCalled();
  });

  it("rejects bad data from a signed-in user without calling Claude", async () => {
    const response = await post({ ...facts, employee: "Jane Smith" }, { Authorization: "Bearer good-token" });
    expect(response.status).toBe(400);
    expect(create).not.toHaveBeenCalled();
  });

  it("returns Claude's message to a signed-in user", async () => {
    create.mockResolvedValue({
      stop_reason: "end_turn",
      content: [{ type: "text", text: "Hi,\n• Harbor Hotel …\nThanks," }],
    });
    const response = await post(facts, { Authorization: "Bearer good-token" });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ message: "Hi,\n• Harbor Hotel …\nThanks," });
  });
});
