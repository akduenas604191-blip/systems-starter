// Browser side: asks our own /api/holidays route for holidays. Never throws, so a holiday
// problem can only ever show a message; it can't stop the tracker from working.
import { HOLIDAY_MESSAGES, parseHolidays, type HolidayResult } from "./holidays";

export async function loadHolidays(): Promise<HolidayResult> {
  let response: Response;
  try {
    response = await fetch("/api/holidays");
  } catch {
    return { ok: false, message: HOLIDAY_MESSAGES.down }; // our own server unreachable
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    body = null;
  }
  const fields = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;

  if (!response.ok) {
    // The route sends one of the three messages; fall back to "unavailable" if it didn't.
    const message = typeof fields.error === "string" ? fields.error : HOLIDAY_MESSAGES.down;
    return { ok: false, message };
  }
  const holidays = parseHolidays(fields.holidays);
  if (holidays === null) return { ok: false, message: HOLIDAY_MESSAGES.unexpected };
  return { ok: true, holidays };
}
