// GET /api/holidays: upcoming US public holidays as { holidays: [{ date, name }, ...] }.
// On failure it answers with { error: "<message for the user>" } and status
// 502 (API down or unexpected data) or 504 (API too slow).
import { cacheLife } from "next/cache";
import { connection } from "next/server";
import { DEFAULT_HOLIDAY_API_URL, fetchHolidays, HolidayApiError } from "@/lib/holiday-api";
import {
  HOLIDAY_MESSAGES,
  holidaysFrom,
  NEAR_HOLIDAY_DAYS,
  type Holiday,
  type HolidayProblem,
} from "@/lib/holidays";

const STATUS: Record<HolidayProblem, number> = { down: 502, timeout: 504, unexpected: 502 };

export async function GET() {
  // Run at request time, not during `next build`, so the date is today's and an API outage
  // can't break a deploy.
  await connection();

  // Optional override so failures can be tested; see app/README.md.
  const baseUrl = (process.env.HOLIDAY_API_URL || DEFAULT_HOLIDAY_API_URL).replace(/\/+$/, "");
  const now = new Date();
  const year = now.getUTCFullYear();

  const result = await cachedHolidays(baseUrl, [year, year + 1]);
  if (!result.ok) {
    return Response.json(
      { error: HOLIDAY_MESSAGES[result.problem] },
      { status: STATUS[result.problem] },
    );
  }
  // Keep holidays from a few days ago too: a deadline today can still be "right after" one.
  const from = new Date(now.getTime() - NEAR_HOLIDAY_DAYS * 86_400_000).toISOString().slice(0, 10);
  return Response.json({ holidays: holidaysFrom(result.holidays, from) });
}

type CachedResult = { ok: true; holidays: Holiday[] } | { ok: false; problem: HolidayProblem };

// Remembers a successful answer for a day. baseUrl and years are part of the cache key, so a
// new year or a different HOLIDAY_API_URL gets its own entry.
//
// Failures are returned, not thrown: in production Next.js hides the message of any error
// thrown out of a "use cache" function, so we couldn't tell the three problems apart. A failure
// gets a zero cache lifetime instead, so it isn't kept and the next request tries again.
async function cachedHolidays(baseUrl: string, years: number[]): Promise<CachedResult> {
  "use cache";
  try {
    const holidays = await fetchHolidays(baseUrl, years);
    cacheLife("days");
    return { ok: true, holidays };
  } catch (error) {
    cacheLife({ stale: 0, revalidate: 0, expire: 0 });
    const problem = error instanceof HolidayApiError ? error.problem : "down";
    console.error(`[api/holidays] ${problem}:`, error);
    return { ok: false, problem };
  }
}
