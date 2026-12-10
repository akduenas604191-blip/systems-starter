import { describe, expect, it, vi } from "vitest";
import { CLASSIFY_MESSAGES } from "@/lib/reply-labels";

// If the route ever tried to call Claude, this fake would record it.
const parse = vi.fn();
vi.mock("@anthropic-ai/sdk", () => ({
  default: class {
    messages = { parse };
  },
}));

const { POST } = await import("./route");

describe("POST /api/classify (S5 criterion 8)", () => {
  it("refuses a request with no sign-in and never calls Claude", async () => {
    const response = await POST(
      new Request("http://localhost/api/classify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reply: "I'll submit tonight" }),
      }),
    );
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: CLASSIFY_MESSAGES.signedOut });
    expect(parse).not.toHaveBeenCalled();
  });
});
