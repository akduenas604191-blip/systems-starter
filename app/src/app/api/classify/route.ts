// POST /api/classify: labels an employee's reply with Claude (S5).
// Send { reply } as JSON and the signed-in user's Supabase access token as
// "Authorization: Bearer <token>". Answers { label, reason } or { error } with status:
// 401 not signed in, 400 empty or too-long reply, 502 Claude failed.
import Anthropic from "@anthropic-ai/sdk";
import { isSignedIn } from "@/lib/auth-server";
import { classifyReply } from "@/lib/classify-reply";
import { CLASSIFY_MESSAGES, replyProblem } from "@/lib/reply-labels";

export async function POST(request: Request) {
  // Sign-in check first, so strangers can't spend our API credits (S5 criterion 8).
  if (!(await isSignedIn(request))) {
    return Response.json({ error: CLASSIFY_MESSAGES.signedOut }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    body = null;
  }
  const reply = (body as { reply?: unknown } | null)?.reply;
  if (typeof reply !== "string") {
    return Response.json({ error: CLASSIFY_MESSAGES.empty }, { status: 400 });
  }
  const problem = replyProblem(reply);
  if (problem) return Response.json({ error: problem }, { status: 400 });

  try {
    const { classification } = await classifyReply(reply, new Anthropic());
    return Response.json(classification);
  } catch (error) {
    console.error("[api/classify]", error instanceof Error ? error.message : error);
    return Response.json({ error: CLASSIFY_MESSAGES.failed }, { status: 502 });
  }
}
