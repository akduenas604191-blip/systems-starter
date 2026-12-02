import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchHolidays, HolidayApiError } from "./holiday-api";

// Each test swaps in a fake fetch, so the real Nager.Date API is never called.
afterEach(() => {
  vi.unstubAllGlobals();
});

function fakeFetch(respond: (url: string) => Response | Promise<Response>) {
  const mock = vi.fn((url: string) => Promise.resolve(respond(url)));
  vi.stubGlobal("fetch", mock);
  return mock;
}

async function problemOf(promise: Promise<unknown>) {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(HolidayApiError);
  return (error as HolidayApiError).problem;
}

describe("fetchHolidays", () => {
  it("asks for each year and returns date and name only", async () => {
    const mock = fakeFetch((url) =>
      Response.json(
        url.includes("/2026/")
          ? [{ date: "2026-12-25", name: "Christmas Day", global: true }]
          : [{ date: "2027-01-01", name: "New Year's Day", global: true }],
      ),
    );
    const holidays = await fetchHolidays("https://example.test/api/v3", [2026, 2027]);
    expect(mock.mock.calls.map((c) => c[0])).toEqual([
      "https://example.test/api/v3/PublicHolidays/2026/US",
      "https://example.test/api/v3/PublicHolidays/2027/US",
    ]);
    expect(holidays).toEqual([
      { date: "2026-12-25", name: "Christmas Day" },
      { date: "2027-01-01", name: "New Year's Day" },
    ]);
  });

  it("reports 'down' for a 5xx status", async () => {
    fakeFetch(() => new Response("oops", { status: 503 }));
    expect(await problemOf(fetchHolidays("https://x.test", [2026]))).toBe("down");
  });

  it("reports 'down' for a network error", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new TypeError("fetch failed"))));
    expect(await problemOf(fetchHolidays("https://x.test", [2026]))).toBe("down");
  });

  it("reports 'timeout' when the API is slower than the limit", async () => {
    // A fetch that never answers, but stops when the AbortController cancels it.
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_url: string, init: RequestInit) =>
          new Promise((_resolve, reject) => {
            init.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
          }),
      ),
    );
    expect(await problemOf(fetchHolidays("https://x.test", [2026], 20))).toBe("timeout");
  });

  it("reports 'unexpected' for non-JSON, non-arrays, and missing fields", async () => {
    fakeFetch(() => new Response("<html>hello</html>", { status: 200 }));
    expect(await problemOf(fetchHolidays("https://x.test", [2026]))).toBe("unexpected");

    fakeFetch(() => Response.json({ holidays: [] }));
    expect(await problemOf(fetchHolidays("https://x.test", [2026]))).toBe("unexpected");

    fakeFetch(() => Response.json([{ date: "2026-12-25" }]));
    expect(await problemOf(fetchHolidays("https://x.test", [2026]))).toBe("unexpected");
  });
});
