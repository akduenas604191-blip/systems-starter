// Eval for the reply classifier (S5). Run from app/ with: npm run eval
//
// Reads specs/ai-eval.csv (columns: input, expected), sends each input through classifyReply,
// the same prompt and model /api/classify uses, and prints pass or fail per row, the total
// score, and the tokens used. Then appends the result to specs/ai-eval-results.md with
// today's date and the git commit of the prompt file.
//
// Every row is a real API call, so running this costs a little money (well under a cent for
// a few dozen rows with Haiku). Needs ANTHROPIC_API_KEY in app/.env.local.
import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { CLASSIFY_MODEL, classifyReply } from "../src/lib/classify-reply";
import { REPLY_LABELS } from "../src/lib/reply-labels";

// npm runs scripts from app/, so the repo root is one level up.
const APP_DIR = process.cwd();
const ROOT = path.resolve(APP_DIR, "..");
const CSV_PATH = path.join(ROOT, "specs/ai-eval.csv");
const RESULTS_PATH = path.join(ROOT, "specs/ai-eval-results.md");
const PROMPT_FILE = "app/src/lib/classify-reply.ts";

type Row = { input: string; expected: string };
type Outcome = Row & {
  actual: string;
  reason: string;
  pass: boolean;
  inputTokens: number;
  outputTokens: number;
};

// A small CSV reader: handles quoted fields with commas and "" for a quote inside quotes.
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((f) => f.trim() !== ""));
}

function readRows(): Row[] {
  if (!existsSync(CSV_PATH)) throw new Error(`Can't find ${CSV_PATH}`);
  const [header, ...data] = parseCsv(readFileSync(CSV_PATH, "utf8"));
  const inputCol = header.findIndex((h) => h.trim().toLowerCase() === "input");
  const expectedCol = header.findIndex((h) => h.trim().toLowerCase() === "expected");
  if (inputCol < 0 || expectedCol < 0) {
    throw new Error('specs/ai-eval.csv needs a header row with "input" and "expected" columns');
  }
  return data.map((r, i) => {
    const row = { input: (r[inputCol] ?? "").trim(), expected: (r[expectedCol] ?? "").trim() };
    if (!REPLY_LABELS.includes(row.expected as (typeof REPLY_LABELS)[number])) {
      throw new Error(
        `Row ${i + 2}: expected "${row.expected}" isn't one of: ${REPLY_LABELS.join(", ")}`,
      );
    }
    return row;
  });
}

// The last commit that changed the prompt file, plus a note if it has uncommitted edits, so
// each result says exactly which prompt it measured.
function promptVersion(): string {
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd: ROOT, encoding: "utf8" }).trim();
  try {
    const hash = git("log", "-1", "--format=%h", "--", PROMPT_FILE);
    const dirty = git("status", "--porcelain", "--", PROMPT_FILE) !== "";
    if (!hash) return "not committed yet";
    return dirty ? `${hash} + uncommitted changes` : hash;
  } catch {
    return "unknown (git not available)";
  }
}

function todayISO(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

// Escapes text for a markdown table cell.
function cell(text: string): string {
  return text.replace(/\|/g, "\\|").replace(/\s+/g, " ");
}

async function main() {
  const rows = readRows();
  const client = new Anthropic();
  const version = promptVersion();
  console.log(`Eval: ${rows.length} rows · model ${CLASSIFY_MODEL} · prompt ${version}\n`);

  const outcomes: Outcome[] = [];
  for (const [i, row] of rows.entries()) {
    let outcome: Outcome;
    try {
      const { classification, usage } = await classifyReply(row.input, client);
      outcome = {
        ...row,
        actual: classification.label,
        reason: classification.reason,
        pass: classification.label === row.expected,
        inputTokens: usage.inputTokens,
        outputTokens: usage.outputTokens,
      };
    } catch (error) {
      // A failed call counts as a fail, so a broken prompt or key can't look like a pass.
      const message = error instanceof Error ? error.message : String(error);
      outcome = { ...row, actual: "ERROR", reason: message, pass: false, inputTokens: 0, outputTokens: 0 };
    }
    outcomes.push(outcome);
    console.log(
      `${outcome.pass ? "PASS" : "FAIL"}  #${i + 1}  expected ${outcome.expected}, got ${outcome.actual}` +
        `  (in ${outcome.inputTokens}, out ${outcome.outputTokens} tokens)`,
    );
    if (!outcome.pass) console.log(`        "${row.input}"\n        reason: ${outcome.reason}`);
  }

  const passed = outcomes.filter((o) => o.pass).length;
  const totalIn = outcomes.reduce((sum, o) => sum + o.inputTokens, 0);
  const totalOut = outcomes.reduce((sum, o) => sum + o.outputTokens, 0);
  const percent = rows.length ? Math.round((passed / rows.length) * 100) : 0;
  console.log(`\nScore: ${passed}/${rows.length} (${percent}%)`);
  console.log(`Tokens: ${totalIn} input, ${totalOut} output, ${totalIn + totalOut} total`);

  const lines = [
    "",
    `## ${todayISO()} · prompt ${version}`,
    "",
    `- Model: ${CLASSIFY_MODEL}`,
    `- Score: ${passed}/${rows.length} (${percent}%)`,
    `- Tokens: ${totalIn} input, ${totalOut} output, ${totalIn + totalOut} total`,
    "",
    "| # | Input | Expected | Got | Result | Input tokens | Output tokens |",
    "|---|---|---|---|---|---|---|",
    ...outcomes.map(
      (o, i) =>
        `| ${i + 1} | ${cell(o.input)} | ${o.expected} | ${cell(o.actual)} | ${o.pass ? "PASS" : "FAIL"} | ${o.inputTokens} | ${o.outputTokens} |`,
    ),
    `| | **Total** | | | **${passed}/${rows.length}** | **${totalIn}** | **${totalOut}** |`,
    "",
  ];
  if (!existsSync(RESULTS_PATH)) {
    lines.unshift(
      "# AI eval results: reply classifier (S5)",
      "",
      "Each run of `npm run eval` (in `app/`) adds a section. Test cases: [ai-eval.csv](ai-eval.csv).",
    );
  }
  appendFileSync(RESULTS_PATH, lines.join("\n"));
  console.log(`\nAdded results to specs/ai-eval-results.md`);
}

main().catch((error) => {
  console.error(`Eval stopped: ${error instanceof Error ? error.message : error}`);
  process.exitCode = 1;
});
