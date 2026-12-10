// Rules for the AI-written manager escalation (S4 in specs/user-stories.md). Plain functions
// with no network calls, shared by the browser and the server, so they can be tested directly.
import {
  daysLeft,
  EMPLOYEE_CODE,
  isValidDate,
  money,
  shortDate,
  todayISO,
  TYPE_LABELS,
  ITEM_TYPES,
  type EmployeeGroup,
  type ItemType,
  type Settings,
} from "./expenses";

export const ESCALATION_MESSAGES = {
  failed: "Couldn't write the escalation right now. Try again, or send the reminder instead.",
  missing: "Check this message: it may be missing an item.",
  signedOut: "Sign in again to write an escalation.",
} as const;

// The only facts that leave the app for the AI (S4 criterion 4, NFR-1): the employee's
// initials or ID, department, and item details. No names, emails, or phone numbers.
export type EscalationItem = {
  merchant: string;
  amount: number;
  chargeDate: string; // YYYY-MM-DD
  daysLeft: number; // 0 or less means past auto-approval
  type: ItemType;
};

export type EscalationFacts = {
  employee: string;
  department: string;
  items: EscalationItem[];
  followUpCount: number;
  lastFollowUpDate: string | null; // YYYY-MM-DD, or null if never contacted
};

export function escalationFacts(
  group: EmployeeGroup,
  today: string,
  settings: Settings,
): EscalationFacts {
  return {
    employee: group.employee,
    department: group.items.map((i) => i.department).find((d) => d !== "") ?? "",
    items: group.items.map((item) => ({
      merchant: item.merchant,
      amount: item.amount,
      chargeDate: item.chargeDate,
      daysLeft: daysLeft(item, today, settings),
      type: item.type,
    })),
    followUpCount: group.followUpCount,
    lastFollowUpDate: group.lastFollowUp ? todayISO(new Date(group.lastFollowUp.at)) : null,
  };
}

// Limits on what the server accepts, so the route can't be used to send Claude anything else.
const MAX_ITEMS = 50;
const MAX_TEXT = 100;

// Checks data sent to /api/escalation. Returns the facts if every field is the right shape,
// otherwise null.
export function parseEscalationFacts(data: unknown): EscalationFacts | null {
  if (typeof data !== "object" || data === null) return null;
  const d = data as Record<string, unknown>;
  const text = (v: unknown) => typeof v === "string" && v.length <= MAX_TEXT;

  if (typeof d.employee !== "string" || !EMPLOYEE_CODE.test(d.employee)) return null;
  if (!text(d.department)) return null;
  if (!Number.isInteger(d.followUpCount) || (d.followUpCount as number) < 0) return null;
  if (d.lastFollowUpDate !== null && !(typeof d.lastFollowUpDate === "string" && isValidDate(d.lastFollowUpDate))) {
    return null;
  }
  if (!Array.isArray(d.items) || d.items.length === 0 || d.items.length > MAX_ITEMS) return null;

  const items: EscalationItem[] = [];
  for (const raw of d.items) {
    if (typeof raw !== "object" || raw === null) return null;
    const i = raw as Record<string, unknown>;
    if (!text(i.merchant) || (i.merchant as string).trim() === "") return null;
    if (typeof i.amount !== "number" || !Number.isFinite(i.amount) || i.amount <= 0) return null;
    if (typeof i.chargeDate !== "string" || !isValidDate(i.chargeDate)) return null;
    if (!Number.isInteger(i.daysLeft)) return null;
    if (!ITEM_TYPES.includes(i.type as ItemType)) return null;
    items.push({
      merchant: i.merchant as string,
      amount: i.amount,
      chargeDate: i.chargeDate,
      daysLeft: i.daysLeft as number,
      type: i.type as ItemType,
    });
  }

  return {
    employee: d.employee,
    department: d.department as string,
    items,
    followUpCount: d.followUpCount as number,
    lastFollowUpDate: d.lastFollowUpDate as string | null,
  };
}

// The exact timing phrase for one item. Claude is told to copy it word for word, so the
// "past the auto-approval date" wording (S4 criterion 3) doesn't depend on the AI.
export function timingPhrase(left: number): string {
  return left <= 0
    ? "past the auto-approval date"
    : `${left} day${left === 1 ? "" : "s"} left before it auto-approves`;
}

// Instructions for Claude. The system prompt never changes; the facts go in the user message.
export const ESCALATION_SYSTEM_PROMPT = `You write short escalation messages from an expense compliance specialist to a department manager. One of the manager's employees has open expense items that will be approved automatically, without compliance review, if no report is submitted in time.

Write a message the specialist can paste into Teams or an email:
- Plain text. No markdown, headings, or bold.
- Under 150 words. Polite and factual; don't blame the employee.
- Refer to the employee only by the code you are given. Address the manager as "Hi," with no name.
- List every item on its own line starting with "• ", giving merchant, amount, charge date, and the timing phrase copied exactly as given.
- Say how many times the employee has been followed up and when the last contact was, or that they haven't been contacted yet.
- If any item is a reimbursement, mention the employee won't be paid back until the report is submitted.
- Ask the manager to remind the employee to submit their report today.
- End with "Thanks," on its own line and no name after it.
- Use only the facts given. Don't invent names, dates, amounts, or policies.

Reply with the message only.`;

export function buildEscalationPrompt(facts: EscalationFacts): string {
  const contact =
    facts.followUpCount === 0 || facts.lastFollowUpDate === null
      ? "Not contacted yet."
      : `Followed up ${facts.followUpCount} time${facts.followUpCount === 1 ? "" : "s"}, last on ${shortDate(facts.lastFollowUpDate)}.`;
  const items = facts.items.map(
    (i) =>
      `- ${i.merchant} | ${money(i.amount)} | charged ${shortDate(i.chargeDate)} | ${TYPE_LABELS[i.type]} | ${timingPhrase(i.daysLeft)}`,
  );
  return [
    `Employee: ${facts.employee}`,
    `Department: ${facts.department || "(not recorded)"}`,
    `Follow-ups so far: ${contact}`,
    "Open items:",
    ...items,
  ].join("\n");
}

// Merchants the AI's message left out (S4 criterion 7). Case doesn't matter.
export function missingMerchants(message: string, facts: EscalationFacts): string[] {
  const text = message.toLowerCase();
  return [...new Set(facts.items.map((i) => i.merchant))].filter(
    (m) => !text.includes(m.trim().toLowerCase()),
  );
}
