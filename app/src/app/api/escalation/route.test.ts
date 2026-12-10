import { describe, expect, it, vi } from "vitest";
import { ESCALATION_MESSAGES } from "@/lib/escalation";

// If the route ever tried to call Claude, this fake would record it.
const create = vi.fn();
vi.mock("@anthropic-ai/sdk", () => ({
  default: class {
    messages = { create };
  },
}));

const { POST } = await import("./route");

function post(headers: Record<string, string> = {}) {
  return POST(
    new Request("http://localhost/api/escalation", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify({ employee: "E-1", department: "", items: [], followUpCount: 0, lastFollowUpDate: null }),
    }),
  );
}

describe("POST /api/escalation (S4 criterion 9)", () => {
  it("refuses a request with no sign-in and never calls Claude", async () => {
    const response = await post();
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: ESCALATION_MESSAGES.signedOut });
    expect(create).not.toHaveBeenCalled();
  });

  it("refuses a malformed Authorization header", async () => {
    const response = await post({ Authorization: "not-a-token" });
    expect(response.status).toBe(401);
    expect(create).not.toHaveBeenCalled();
  });
});
