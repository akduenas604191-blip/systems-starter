// Server-side call to the Nager.Date public holiday API (no key needed). Used only by
// src/app/api/holidays/route.ts; the browser never calls Nager.Date directly.
import { HOLIDAY_MESSAGES, parseHolidays, type Holiday, type HolidayProblem } from "./holidays";

export const DEFAULT_HOLIDAY_API_URL = "https://date.nager.at/api/v3";
export const HOLIDAY_TIMEOUT_MS = 5000;

// A failure we know how to describe. `problem` says which of the three messages to show.
export class HolidayApiError extends Error {
  constructor(public problem: HolidayProblem) {
    super(HOLIDAY_MESSAGES[problem]);
    this.name = "HolidayApiError";
  }
}

// Fetches US public holidays for each year in `years` and returns them as one sorted list of
// { date, name }. Throws a HolidayApiError if the API is down, slow, or sends odd data.
export async function fetchHolidays(
  baseUrl: string,
  years: number[],
  timeoutMs: number = HOLIDAY_TIMEOUT_MS,
): Promise<Holiday[]> {
  // One AbortController for all the requests: when the timer fires, it cancels every
  // request still running, and the waiting `fetch` or `.json()` call throws.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const lists = await Promise.all(
      years.map((year) => fetchYear(`${baseUrl}/PublicHolidays/${year}/US`, controller.signal)),
    );
    return parseHolidays(lists.flat()) ?? [];
  } catch (error) {
    if (error instanceof HolidayApiError) throw error;
    // Any other error means the request itself failed. If our timer fired, it was too slow;
    // otherwise the network failed (no connection, DNS error, refused, and so on).
    throw new HolidayApiError(controller.signal.aborted ? "timeout" : "down");
  } finally {
    clearTimeout(timer);
  }
}

async function fetchYear(url: string, signal: AbortSignal): Promise<unknown[]> {
  const response = await fetch(url, { signal, headers: { Accept: "application/json" } });
  // 5xx: the API is having trouble. Other non-OK codes (404 and so on) mean we didn't get
  // holiday data we can use, so we treat those as an unexpected response.
  if (response.status >= 500) throw new HolidayApiError("down");
  if (!response.ok) throw new HolidayApiError("unexpected");

  const text = await response.text();
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new HolidayApiError("unexpected"); // not JSON
  }
  // Check the shape here too, so a bad answer for either year is caught.
  if (parseHolidays(data) === null) throw new HolidayApiError("unexpected");
  return data as unknown[];
}
