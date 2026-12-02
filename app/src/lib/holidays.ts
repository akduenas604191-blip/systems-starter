// Holiday rules shared by the server route (src/app/api/holidays/route.ts) and the tracker.
// Plain functions only, no network code, so they can be tested directly.
import { shiftDate, type ExpenseItem, type Settings } from "./expenses";

export type Holiday = { date: string; name: string }; // date = YYYY-MM-DD

export type HolidayProblem = "down" | "timeout" | "unexpected";

// The message the user sees for each kind of failure.
export const HOLIDAY_MESSAGES: Record<HolidayProblem, string> = {
  down: "Holiday info is unavailable right now.",
  timeout: "Holiday info took too long to load.",
  unexpected: "Holiday info came back in an unexpected format.",
};

// What the tracker gets back: the holidays, or a message to show in their place.
export type HolidayResult = { ok: true; holidays: Holiday[] } | { ok: false; message: string };

// A date counts as "near" a holiday if it falls on the holiday or up to this many days after
// it. 3 covers a Thursday holiday plus the long weekend after it (Thanksgiving to Sunday).
export const NEAR_HOLIDAY_DAYS = 3;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

// Checks the raw API data and keeps only date and name. Returns null if the data isn't an
// array of objects that each have a YYYY-MM-DD date and a non-empty name. Removes duplicates
// (the API lists some holidays twice, once per group of states) and sorts by date.
export function parseHolidays(data: unknown): Holiday[] | null {
  if (!Array.isArray(data)) return null;
  const seen = new Set<string>();
  const holidays: Holiday[] = [];
  for (const entry of data) {
    if (typeof entry !== "object" || entry === null) return null;
    const { date, name } = entry as Record<string, unknown>;
    if (typeof date !== "string" || !ISO_DATE.test(date)) return null;
    if (typeof name !== "string" || name.trim() === "") return null;
    const key = `${date}|${name}`;
    if (seen.has(key)) continue;
    seen.add(key);
    holidays.push({ date, name });
  }
  return holidays.sort((a, b) => a.date.localeCompare(b.date));
}

// Holidays on or after `fromDate`, soonest first. Dates are YYYY-MM-DD, so comparing them as
// text gives the same order as comparing them as dates.
export function holidaysFrom(holidays: Holiday[], fromDate: string): Holiday[] {
  return holidays.filter((h) => h.date >= fromDate);
}

// Whole days from one YYYY-MM-DD date to another, ignoring time zones.
function daysBetween(from: string, to: string): number {
  const day = (iso: string) => {
    const [y, m, d] = iso.split("-").map(Number);
    return Date.UTC(y, m - 1, d) / 86_400_000;
  };
  return Math.round(day(to) - day(from));
}

// The holiday that `date` falls on or up to NEAR_HOLIDAY_DAYS after, or null if there isn't
// one. If several match, the closest one wins.
export function holidayNear(date: string, holidays: Holiday[]): Holiday | null {
  let closest: Holiday | null = null;
  for (const h of holidays) {
    const after = daysBetween(h.date, date);
    if (after >= 0 && after <= NEAR_HOLIDAY_DAYS) {
      if (closest === null || h.date > closest.date) closest = h;
    }
  }
  return closest;
}

// Warnings for an open item whose report deadline or auto-approval date (still to come)
// falls on or just after a holiday, e.g. "Deadline falls near Thanksgiving Day."
export function holidayWarnings(
  item: Pick<ExpenseItem, "chargeDate">,
  today: string,
  settings: Settings,
  holidays: Holiday[],
): string[] {
  const dates = [
    { label: "Deadline", date: shiftDate(item.chargeDate, settings.deadlineDays) },
    { label: "Auto-approval", date: shiftDate(item.chargeDate, settings.autoApproveDays) },
  ];
  const warnings: string[] = [];
  for (const { label, date } of dates) {
    if (date < today) continue; // already passed, nothing to plan around
    const holiday = holidayNear(date, holidays);
    if (holiday) warnings.push(`${label} falls near ${holiday.name}.`);
  }
  return warnings;
}
