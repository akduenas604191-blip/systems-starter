"use client";

import { useEffect, useId, useState } from "react";
import {
  AUTO_APPROVE_DAYS,
  buildReminder,
  CHANNELS,
  DEFAULT_SETTINGS,
  daysLeft,
  groupOpenItems,
  ITEM_TYPES,
  money,
  sampleItems,
  shortDate,
  STAGE_LABELS,
  stageDays,
  stageSummary,
  STATUS_LABELS,
  statusOf,
  todayISO,
  TYPE_LABELS,
  validateNewItem,
  validateSettings,
  type Channel,
  type EmployeeGroup,
  type ExpenseItem,
  type ItemType,
  type Settings,
  type Stage,
  type Status,
} from "@/lib/expenses";
import type { NewItem, TrackerStore } from "@/lib/db";
import { holidaysFrom, holidayWarnings, type Holiday, type HolidayResult } from "@/lib/holidays";
import { loadHolidays as loadHolidaysFromApi } from "@/lib/holiday-client";
import {
  ESCALATION_MESSAGES,
  escalationFacts,
  missingMerchants,
  type EscalationFacts,
} from "@/lib/escalation";
import { requestEscalation, type EscalationResult } from "@/lib/escalation-client";
import { requestClassification, type ClassifyResponse } from "@/lib/classify-client";
import {
  CLASSIFY_MESSAGES,
  REPLY_MAX_CHARS,
  replyProblem,
  type ReplyClassification,
  type ReplyLabel,
} from "@/lib/reply-labels";

const input =
  "rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900";
const button =
  "rounded border border-zinc-300 px-3 py-1.5 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800";
const primary =
  "rounded bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900";

const STATUS_STYLES: Record<Status, string> = {
  on_track: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200",
  overdue: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
  urgent: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  past: "bg-zinc-800 text-white dark:bg-zinc-200 dark:text-zinc-900",
};

const EMPTY_FORM = {
  employee: "",
  department: "",
  merchant: "",
  amount: "",
  chargeDate: "",
  type: "card" as ItemType,
};

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

// `store` is where the data lives: Supabase in the app, an in-memory copy in the tests.
// `today` can be passed in by tests; the app uses the real date.
// `loadHolidays` can also be swapped by tests; the app calls /api/holidays.
// `writeEscalation` likewise; the app calls /api/escalation, which asks Claude (S4).
// `classifyReply` likewise; the app calls /api/classify, which asks Claude (S5).
export default function Tracker({
  store,
  today: fixedToday,
  loadHolidays = loadHolidaysFromApi,
  writeEscalation = requestEscalation,
  classifyReply = requestClassification,
}: {
  store: TrackerStore;
  today?: string;
  loadHolidays?: () => Promise<HolidayResult>;
  writeEscalation?: (facts: EscalationFacts) => Promise<EscalationResult>;
  classifyReply?: (reply: string) => Promise<ClassifyResponse>;
}) {
  const [loaded, setLoaded] = useState(false);
  const [today, setToday] = useState(fixedToday ?? "");
  const [items, setItems] = useState<ExpenseItem[]>([]);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [error, setError] = useState<string | null>(null);
  // null while loading. Loaded separately from the user's data, so a holiday problem only
  // changes the holiday box and never blocks the tracker.
  const [holidays, setHolidays] = useState<HolidayResult | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadHolidays().then((result) => {
      if (!cancelled) setHolidays(result);
    });
    return () => {
      cancelled = true;
    };
  }, [loadHolidays]);

  // Load this user's data from the database (S1 criterion 5).
  useEffect(() => {
    let cancelled = false;
    store.load().then(
      (data) => {
        if (cancelled) return;
        if (!fixedToday) setToday(todayISO());
        setItems(data.items);
        setSettings(data.settings);
        setLoaded(true);
      },
      (e) => {
        if (!cancelled) setError(`Couldn't load your data: ${errorText(e)}`);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [store, fixedToday]);

  // Runs one change against the database, then reloads so the screen shows what was saved.
  // Returns false (and shows the error) if anything failed.
  async function run(change: () => Promise<void>): Promise<boolean> {
    try {
      await change();
      const data = await store.load();
      setItems(data.items);
      setSettings(data.settings);
      setError(null);
      return true;
    } catch (e) {
      setError(`Something went wrong: ${errorText(e)}. Reload the page to see what was saved.`);
      return false;
    }
  }

  if (!loaded || today === "") {
    return error ? (
      <p role="alert" className="text-sm text-red-700 dark:text-red-400">
        {error}
      </p>
    ) : (
      <p className="text-sm text-zinc-500">Loading…</p>
    );
  }

  const groups = groupOpenItems(items, today, settings);
  const submitted = items
    .filter((item) => item.submittedOn !== null)
    .sort((a, b) => (b.submittedOn ?? "").localeCompare(a.submittedOn ?? ""));

  return (
    <div className="flex flex-col gap-8">
      {error && (
        <p role="alert" className="rounded border border-red-300 p-3 text-sm text-red-700 dark:border-red-800 dark:text-red-400">
          {error}
        </p>
      )}

      <ProcessFlow items={items} today={today} settings={settings} />

      <HolidayBox result={holidays} today={today} />

      <SettingsForm settings={settings} onSave={(s) => run(() => store.saveSettings(s))} />

      <AddItemForm today={today} onAdd={(item) => run(() => store.addItems([item]))} />

      <section className="flex flex-col gap-4" aria-labelledby="open-heading">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="open-heading" className="text-lg font-semibold">
            Open items
          </h2>
          <p className="text-sm text-zinc-500" aria-live="polite">
            {countLabel(groups.reduce((n, g) => n + g.items.length, 0), "open item")},{" "}
            {countLabel(groups.length, "employee")}
          </p>
        </div>

        {groups.length === 0 ? (
          <div className="flex flex-col items-start gap-3 rounded border border-dashed border-zinc-300 p-6 dark:border-zinc-700">
            <p>No open items. Add one above, or load sample data.</p>
            <button
              type="button"
              className={button}
              onClick={() =>
                run(() =>
                  store.addItems(
                    // The database gives each item its own id, so drop the sample ids.
                    sampleItems(today).map(({ employee, department, merchant, amount, chargeDate, type }) => ({
                      employee,
                      department,
                      merchant,
                      amount,
                      chargeDate,
                      type,
                    })),
                  ),
                )
              }
            >
              Load sample data
            </button>
          </div>
        ) : (
          <ul className="flex flex-col gap-4">
            {groups.map((group) => (
              <EmployeeCard
                key={group.employee.trim().toUpperCase()}
                group={group}
                today={today}
                settings={settings}
                holidays={holidays?.ok ? holidays.holidays : []}
                writeEscalation={writeEscalation}
                classifyReply={classifyReply}
                onLogFollowUp={(channel) =>
                  run(() => store.logFollowUp(group.employee, channel, new Date().toISOString()))
                }
                onSubmitted={(id) => run(() => store.setSubmitted(id, today))}
                onDelete={(id) => run(() => store.deleteItem(id))}
              />
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="submitted-heading">
        <h2 id="submitted-heading" className="text-lg font-semibold">
          Submitted
        </h2>
        {submitted.length === 0 ? (
          <p className="text-sm text-zinc-500">Nothing marked submitted yet.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {submitted.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded border border-zinc-200 px-3 py-2 text-sm dark:border-zinc-800"
              >
                <span>
                  {item.employee}: {item.merchant}, {money(item.amount)}. Submitted{" "}
                  {shortDate(item.submittedOn!)}
                </span>
                <button
                  type="button"
                  className={button}
                  onClick={() => run(() => store.setSubmitted(item.id, null))}
                >
                  Undo
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

// ---------- Process flow (S7) ----------

// One color per stage, in the same color family as that status's label on the items. The color
// is a 4px bar and an icon badge only; names and numbers stay in normal text color, and every
// stage has an icon and a name, so color is never the only cue (S7 criterion 4).
// On track, Overdue, and Urgent use the standard good / warning / critical status colors.
// Past auto-approval and Submitted are grays on purpose: they're outside the active flow.
const STAGE_STYLES: Record<Stage, { bar: string; badge: string; icon: string }> = {
  on_track: { bar: "bg-[#0aac23]", badge: "bg-[#0aac23] text-white", icon: "✓" },
  overdue: { bar: "bg-[#fbb315]", badge: "bg-[#fbb315] text-[#0b0b0b]", icon: "!" },
  urgent: { bar: "bg-[#dc3c3d]", badge: "bg-[#dc3c3d] text-white", icon: "⚠" },
  past: {
    bar: "bg-[#3f3f46] dark:bg-[#d4d4d8]",
    badge: "bg-[#3f3f46] text-white dark:bg-[#d4d4d8] dark:text-[#0b0b0b]",
    icon: "✕",
  },
  submitted: {
    bar: "bg-[#a1a1aa] dark:bg-[#71717a]",
    badge: "bg-[#a1a1aa] text-[#0b0b0b] dark:bg-[#71717a] dark:text-white",
    icon: "✉",
  },
};

function ProcessFlow({
  items,
  today,
  settings,
}: {
  items: ExpenseItem[];
  today: string;
  settings: Settings;
}) {
  const summary = stageSummary(items, today, settings);
  const open = summary.filter((s) => s.stage !== "submitted");
  const submitted = summary.find((s) => s.stage === "submitted")!;

  return (
    <section className="flex flex-col gap-3" aria-labelledby="flow-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="flow-heading" className="text-lg font-semibold">
          Process flow
        </h2>
        <p className="text-sm text-zinc-500">Days since the charge · items move right as time passes</p>
      </div>
      {/* Phone width: stages stack with ↓ arrows. Wider screens: one row of equal tiles with →
          arrows in the gaps (NFR-6). Submitted sits apart, after a dashed divider. */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-[1fr_1fr_1fr_1fr_auto]">
        <ol className="contents">
          {open.map((s, i) => (
            <li key={s.stage} className="relative flex">
              <StageTile summary={s} days={stageDays(s.stage, settings)} />
              {i < open.length - 1 && (
                <span
                  aria-hidden="true"
                  className="absolute -bottom-6 left-1/2 flex h-6 w-6 -translate-x-1/2 items-center justify-center text-zinc-400 md:-right-6 md:bottom-auto md:left-auto md:top-1/2 md:-translate-y-1/2 md:translate-x-0"
                >
                  <span className="md:hidden">↓</span>
                  <span className="hidden md:inline">→</span>
                </span>
              )}
            </li>
          ))}
        </ol>
        <div className="flex border-t border-dashed border-zinc-300 pt-6 md:w-40 md:border-l md:border-t-0 md:pl-6 md:pt-0 dark:border-zinc-700">
          <StageTile summary={submitted} days="From any stage" />
        </div>
      </div>
    </section>
  );
}

function StageTile({ summary, days }: { summary: { stage: Stage; count: number; total: number }; days: string | null }) {
  const style = STAGE_STYLES[summary.stage];
  const label = STAGE_LABELS[summary.stage];
  const items = `${summary.count} item${summary.count === 1 ? "" : "s"}`;
  return (
    <div
      className="flex min-w-0 flex-1 flex-col overflow-hidden rounded border border-zinc-200 dark:border-zinc-800"
      aria-label={`${label}: ${items}, ${money(summary.total)}`}
    >
      <div aria-hidden="true" className={`h-1 ${style.bar}`} />
      <div className="flex flex-col gap-1 p-3">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-bold ${style.badge}`}
          >
            {style.icon}
          </span>
          <span className="text-sm font-medium">{label}</span>
        </div>
        <p className="text-xs text-zinc-500">{days ?? "—"}</p>
        <p className="text-2xl font-semibold tabular-nums">
          {summary.count}{" "}
          <span className="text-sm font-normal text-zinc-500">{summary.count === 1 ? "item" : "items"}</span>
        </p>
        <p className="text-sm tabular-nums">{money(summary.total)}</p>
      </div>
    </div>
  );
}

// ---------- Upcoming holidays ----------

function HolidayBox({ result, today }: { result: HolidayResult | null; today: string }) {
  const next = result?.ok ? holidaysFrom(result.holidays, today).slice(0, 3) : [];
  return (
    <section
      aria-labelledby="holidays-heading"
      className="flex flex-col gap-2 rounded border border-sky-200 bg-sky-50 p-4 dark:border-sky-900 dark:bg-sky-950"
    >
      <h2 id="holidays-heading" className="font-medium">
        Upcoming holidays
      </h2>
      {result === null ? (
        <p className="text-sm text-zinc-500">Loading holidays…</p>
      ) : !result.ok ? (
        <p role="status" className="text-sm text-amber-800 dark:text-amber-300">
          {result.message}
        </p>
      ) : next.length === 0 ? (
        <p className="text-sm text-zinc-500">No upcoming holidays found.</p>
      ) : (
        <ul className="flex flex-col gap-1 text-sm">
          {next.map((h) => (
            <li key={`${h.date}-${h.name}`}>
              <span className="font-medium">{shortDate(h.date)}</span> · {h.name}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// ---------- Settings (S1 criteria 4 and 8) ----------

function SettingsForm({
  settings,
  onSave,
}: {
  settings: Settings;
  onSave: (settings: Settings) => Promise<boolean>;
}) {
  const [deadline, setDeadline] = useState(String(settings.deadlineDays));
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  return (
    <details className="rounded border border-zinc-200 p-4 dark:border-zinc-800">
      <summary className="cursor-pointer font-medium">
        Settings: report due day {settings.deadlineDays}, auto-approves day{" "}
        {settings.autoApproveDays}
      </summary>
      <form
        className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"
        onSubmit={async (event) => {
          event.preventDefault();
          const d = Number(deadline);
          const problem = validateSettings(d, AUTO_APPROVE_DAYS);
          setError(problem);
          setSaved(false);
          if (problem === null) {
            setSaved(await onSave({ deadlineDays: d, autoApproveDays: AUTO_APPROVE_DAYS }));
          }
        }}
      >
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">Report due (days after charge)</span>
          <input
            type="number"
            value={deadline}
            onChange={(e) => {
              setDeadline(e.target.value);
              setSaved(false);
            }}
            className={input}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">Auto-approves (days after charge)</span>
          <input
            type="number"
            value={AUTO_APPROVE_DAYS}
            readOnly
            aria-readonly="true"
            className={`${input} cursor-not-allowed bg-zinc-100 text-zinc-500 dark:bg-zinc-800`}
          />
          <span className="text-xs text-zinc-500">Fixed by the expense platform</span>
        </label>
        <button type="submit" className={primary}>
          Save settings
        </button>
      </form>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-400">
          {error}
        </p>
      )}
      {saved && <p className="mt-2 text-sm text-emerald-700 dark:text-emerald-400">Saved.</p>}
    </details>
  );
}

// ---------- Add item (S1 criteria 1, 6, 7) ----------

function AddItemForm({
  today,
  onAdd,
}: {
  today: string;
  onAdd: (item: NewItem) => Promise<boolean>;
}) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState<string[]>([]);
  const set = (field: keyof typeof EMPTY_FORM) => (value: string) =>
    setForm((current) => ({ ...current, [field]: value }));

  return (
    <section className="flex flex-col gap-3" aria-labelledby="add-heading">
      <h2 id="add-heading" className="text-lg font-semibold">
        Add an open item
      </h2>
      <form
        noValidate
        className="grid grid-cols-1 gap-3 sm:grid-cols-3"
        onSubmit={async (event) => {
          event.preventDefault();
          const result = validateNewItem(form, today);
          if (!result.ok) {
            setErrors(result.errors);
            return;
          }
          setErrors([]);
          // Clear the form only once the item is saved, so nothing typed is lost on an error.
          if (await onAdd(result.item)) setForm({ ...EMPTY_FORM, type: form.type });
        }}
      >
        <Field label="Employee (initials or ID)" value={form.employee} onChange={set("employee")} placeholder="e.g. E-1042" />
        <Field label="Department" value={form.department} onChange={set("department")} placeholder="optional" />
        <Field label="Merchant" value={form.merchant} onChange={set("merchant")} placeholder="e.g. Harbor Hotel" />
        <Field label="Amount ($)" value={form.amount} onChange={set("amount")} placeholder="e.g. 128.50" inputMode="decimal" />
        <Field label="Charge date" value={form.chargeDate} onChange={set("chargeDate")} type="date" max={today} />
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">Type</span>
          <select
            value={form.type}
            onChange={(e) => set("type")(e.target.value)}
            className={input}
          >
            {ITEM_TYPES.map((t) => (
              <option key={t} value={t}>
                {TYPE_LABELS[t]}
              </option>
            ))}
          </select>
        </label>
        <div className="sm:col-span-3">
          <button type="submit" className={primary}>
            Add item
          </button>
        </div>
      </form>
      {errors.length > 0 && (
        <ul role="alert" className="list-disc pl-5 text-sm text-red-700 dark:text-red-400">
          {errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Field({
  label,
  value,
  onChange,
  ...rest
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
  max?: string;
  inputMode?: "decimal";
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-sm font-medium">{label}</span>
      <input value={value} onChange={(e) => onChange(e.target.value)} className={input} {...rest} />
    </label>
  );
}

// ---------- One employee's open items (S2 and S3) ----------

function EmployeeCard({
  group,
  today,
  settings,
  holidays,
  writeEscalation,
  classifyReply,
  onLogFollowUp,
  onSubmitted,
  onDelete,
}: {
  group: EmployeeGroup;
  today: string;
  settings: Settings;
  holidays: Holiday[];
  writeEscalation: (facts: EscalationFacts) => Promise<EscalationResult>;
  classifyReply: (reply: string) => Promise<ClassifyResponse>;
  onLogFollowUp: (channel: Channel) => void;
  onSubmitted: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const [showReminder, setShowReminder] = useState(false);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const [channel, setChannel] = useState<Channel>("Teams");
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const uid = useId();
  const reminder = buildReminder(group, today, settings);
  const departments = [...new Set(group.items.map((i) => i.department).filter(Boolean))];

  const [escalation, setEscalation] = useState<EscalationState>({ state: "idle" });
  const [showClassify, setShowClassify] = useState(false);

  // S4: ask Claude for the escalation, then check it mentions every item (criterion 7).
  async function escalate() {
    const facts = escalationFacts(group, today, settings);
    setEscalation({ state: "writing" });
    const result = await writeEscalation(facts);
    setEscalation(
      result.ok
        ? { state: "done", text: result.message, missing: missingMerchants(result.message, facts), copy: "idle" }
        : { state: "failed", error: result.message },
    );
  }

  async function copyEscalation() {
    if (escalation.state !== "done") return;
    try {
      await navigator.clipboard.writeText(escalation.text);
      setEscalation({ ...escalation, copy: "copied" });
    } catch {
      setEscalation({ ...escalation, copy: "failed" });
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(reminder);
      setCopyState("copied");
    } catch {
      setCopyState("failed");
    }
  }

  return (
    <li className="flex flex-col gap-3 rounded border border-zinc-200 p-4 dark:border-zinc-800">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold">
            {group.employee}
            {departments.length > 0 && (
              <span className="font-normal text-zinc-500"> · {departments.join(", ")}</span>
            )}
          </h3>
          <p className="text-sm text-zinc-500">
            {group.lastFollowUp
              ? `Last contacted ${formatDateTime(group.lastFollowUp.at)} via ${group.lastFollowUp.channel} · ${group.followUpCount} follow-up${group.followUpCount === 1 ? "" : "s"}`
              : "Not contacted yet"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className={primary}
            onClick={() => {
              setShowReminder((s) => !s);
              setCopyState("idle");
            }}
          >
            {showReminder ? "Hide reminder" : "Write reminder"}
          </button>
          <button
            type="button"
            className={`${button} disabled:opacity-50`}
            disabled={escalation.state === "writing"}
            onClick={escalate}
          >
            {escalation.state === "writing" ? "Writing…" : "Write escalation"}
          </button>
          <button
            type="button"
            className={button}
            aria-expanded={showClassify}
            onClick={() => setShowClassify((s) => !s)}
          >
            {showClassify ? "Hide classify" : "Classify reply"}
          </button>
          <label className="sr-only" htmlFor={`${uid}-channel`}>
            Channel
          </label>
          <select
            id={`${uid}-channel`}
            value={channel}
            onChange={(e) => setChannel(e.target.value as Channel)}
            className="rounded border border-zinc-300 px-2 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
          >
            {CHANNELS.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <button type="button" className={button} onClick={() => onLogFollowUp(channel)}>
            Log follow-up
          </button>
        </div>
      </div>

      {showReminder && (
        <div className="flex flex-col gap-2">
          <label className="sr-only" htmlFor={`${uid}-reminder`}>
            Reminder message
          </label>
          <textarea
            id={`${uid}-reminder`}
            readOnly
            value={reminder}
            rows={group.items.length * 2 + 4}
            className={`${input} font-mono text-sm`}
            onFocus={(e) => e.currentTarget.select()}
          />
          <div className="flex items-center gap-3">
            <button type="button" className={primary} onClick={copy}>
              Copy
            </button>
            <span aria-live="polite" className="text-sm">
              {copyState === "copied" && "Copied"}
              {copyState === "failed" && "Couldn't copy. Select the text and copy it yourself."}
            </span>
          </div>
        </div>
      )}

      {showClassify && <ClassifyPanel id={`${uid}-classify`} classifyReply={classifyReply} />}

      {escalation.state === "failed" && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-400">
          {escalation.error}
        </p>
      )}
      {escalation.state === "done" && (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-zinc-500">
            Escalation to the {departments[0] ? `${departments[0]} ` : ""}manager, written by AI.
            Read it before you send it.
          </p>
          {escalation.missing.length > 0 && (
            <p role="alert" className="text-sm text-amber-700 dark:text-amber-400">
              ⚠ {ESCALATION_MESSAGES.missing}
            </p>
          )}
          <label className="sr-only" htmlFor={`${uid}-escalation`}>
            Escalation message
          </label>
          <textarea
            id={`${uid}-escalation`}
            value={escalation.text}
            onChange={(e) => setEscalation({ ...escalation, text: e.target.value })}
            rows={group.items.length * 2 + 8}
            className={`${input} text-sm`}
          />
          <div className="flex items-center gap-3">
            <button type="button" className={primary} onClick={copyEscalation}>
              Copy escalation
            </button>
            <button type="button" className={button} onClick={() => setEscalation({ state: "idle" })}>
              Close
            </button>
            <span aria-live="polite" className="text-sm">
              {escalation.copy === "copied" && "Copied"}
              {escalation.copy === "failed" &&
                "Couldn't copy. Select the text and copy it yourself."}
            </span>
          </div>
        </div>
      )}

      <ul className="flex flex-col divide-y divide-zinc-200 dark:divide-zinc-800">
        {group.items.map((item) => {
          const left = daysLeft(item, today, settings);
          const status = statusOf(item, today, settings);
          const warnings = holidayWarnings(item, today, settings, holidays);
          return (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div className="flex flex-col">
                <span>
                  {item.merchant} · {money(item.amount)}
                </span>
                <span className="text-xs text-zinc-500">
                  {TYPE_LABELS[item.type]} · charged {shortDate(item.chargeDate)} ·{" "}
                  {left > 0 ? `${left} day${left === 1 ? "" : "s"} left` : "past auto-approval"}
                </span>
                {warnings.map((w) => (
                  <span key={w} className="text-xs text-amber-700 dark:text-amber-400">
                    ⚠ {w}
                  </span>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[status]}`}
                >
                  {STATUS_LABELS[status]}
                </span>
                {confirmDelete === item.id ? (
                  <>
                    <span className="text-sm">Delete this item?</span>
                    <button type="button" className={button} onClick={() => onDelete(item.id)}>
                      Yes, delete
                    </button>
                    <button type="button" className={button} onClick={() => setConfirmDelete(null)}>
                      Cancel
                    </button>
                  </>
                ) : (
                  <>
                    <button type="button" className={button} onClick={() => onSubmitted(item.id)}>
                      Submitted
                    </button>
                    <button type="button" className={button} onClick={() => setConfirmDelete(item.id)}>
                      Delete
                    </button>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </li>
  );
}

// ---------- Classify an employee's reply (S5) ----------

const LABEL_STYLES: Record<ReplyLabel, string> = {
  "Will submit": "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200",
  "Needs help": "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
  "Disputes charge": "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  "Away / later": "bg-sky-100 text-sky-800 dark:bg-sky-900 dark:text-sky-200",
  Unclear: "bg-zinc-200 text-zinc-800 dark:bg-zinc-700 dark:text-zinc-100",
};

function ClassifyPanel({
  id,
  classifyReply,
}: {
  id: string;
  classifyReply: (reply: string) => Promise<ClassifyResponse>;
}) {
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ReplyClassification | null>(null);

  async function classify() {
    setResult(null);
    // Empty or too long: say so without calling the AI (criteria 2 and 3).
    const problem = replyProblem(reply);
    setError(problem);
    if (problem) return;
    setBusy(true);
    const response = await classifyReply(reply.trim());
    setBusy(false);
    if (response.ok) setResult(response.classification);
    else setError(response.message);
  }

  return (
    <div className="flex flex-col gap-2 rounded border border-zinc-200 p-3 dark:border-zinc-800">
      <label htmlFor={id} className="text-sm font-medium">
        Employee&apos;s reply
      </label>
      <p className="text-xs text-zinc-500">{CLASSIFY_MESSAGES.privacy}</p>
      <textarea
        id={id}
        value={reply}
        onChange={(e) => setReply(e.target.value)}
        rows={3}
        maxLength={REPLY_MAX_CHARS + 500}
        className={`${input} text-sm`}
        placeholder="Paste their Teams message or text here"
      />
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className={`${primary} disabled:opacity-50`}
          disabled={busy}
          onClick={classify}
        >
          {busy ? "Classifying…" : "Classify"}
        </button>
        {result && (
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-medium ${LABEL_STYLES[result.label]}`}
          >
            {result.label}
          </span>
        )}
      </div>
      {result && (
        <p className="text-sm">
          <span className="text-zinc-500">Why: </span>
          {result.reason}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}

type EscalationState =
  | { state: "idle" }
  | { state: "writing" }
  | { state: "failed"; error: string }
  | { state: "done"; text: string; missing: string[]; copy: "idle" | "copied" | "failed" };

// 1 -> "1 open item", 2 -> "2 open items"
function countLabel(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
