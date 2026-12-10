// POST /api/escalation: writes a manager escalation with Claude (S4).
// Send the escalation facts as JSON and the signed-in user's Supabase access token as
// "Authorization: Bearer <token>". Answers { message } or { error } with status:
// 401 not signed in, 400 bad data, 502 Claude failed.
//
// The sign-in check comes first, so a stranger who finds this URL can't spend our API credits.
import Anthropic from "@anthropic-ai/sdk";
import { isSignedIn } from "@/lib/auth-server";
import { ESCALATION_MESSAGES, parseEscalationFacts } from "@/lib/escalation";
import { writeEscalation } from "@/lib/escalation-api";

export async function POST(request: Request) {
  if (!(await isSignedIn(request))) {
    return Response.json({ error: ESCALATION_MESSAGES.signedOut }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    body = null;
  }
  const facts = parseEscalationFacts(body);
  if (!facts) return Response.json({ error: ESCALATION_MESSAGES.failed }, { status: 400 });

  try {
    // Reads ANTHROPIC_API_KEY from the server's environment (app/.env.local, or Vercel's
    // Environment Variables once deployed).
    const message = await writeEscalation(facts, new Anthropic());
    return Response.json({ message });
  } catch (error) {
    // Log what went wrong for us; show the user the plain message. The SDK never puts the
    // API key in its error messages.
    console.error("[api/escalation]", error instanceof Error ? error.message : error);
    return Response.json({ error: ESCALATION_MESSAGES.failed }, { status: 502 });
  }
}
