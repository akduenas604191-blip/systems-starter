import { describe, expect, it } from "vitest";
import { holidayNear, holidaysFrom, holidayWarnings, parseHolidays } from "./holidays";
import { DEFAULT_SETTINGS } from "./expenses";

const THANKSGIVING = { date: "2026-11-26", name: "Thanksgiving Day" };
const CHRISTMAS = { date: "2026-12-25", name: "Christmas Day" };

describe("parseHolidays", () => {
  it("keeps only date and name, drops duplicates, and sorts by date", () => {
    const raw = [
      { date: "2026-12-25", name: "Christmas Day", global: true },
      { date: "2026-04-03", name: "Good Friday", counties: ["US-CT"] },
      { date: "2026-04-03", name: "Good Friday", counties: ["US-TX"] },
    ];
    expect(parseHolidays(raw)).toEqual([
      { date: "2026-04-03", name: "Good Friday" },
      { date: "2026-12-25", name: "Christmas Day" },
    ]);
  });

  it("rejects data that isn't an array, or entries missing a date or name", () => {
    expect(parseHolidays({ holidays: [] })).toBeNull();
    expect(parseHolidays("<html>")).toBeNull();
    expect(parseHolidays([{ name: "No date" }])).toBeNull();
    expect(parseHolidays([{ date: "2026-12-25" }])).toBeNull();
    expect(parseHolidays([{ date: "Dec 25", name: "Christmas" }])).toBeNull();
    expect(parseHolidays([null])).toBeNull();
  });
});

describe("holidaysFrom and holidayNear", () => {
  it("lists holidays on or after a date", () => {
    expect(holidaysFrom([THANKSGIVING, CHRISTMAS], "2026-11-27")).toEqual([CHRISTMAS]);
    expect(holidaysFrom([THANKSGIVING, CHRISTMAS], "2026-11-26")).toEqual([THANKSGIVING, CHRISTMAS]);
  });

  it("matches a date on the holiday or up to 3 days after, not before", () => {
    const list = [THANKSGIVING, CHRISTMAS];
    expect(holidayNear("2026-11-25", list)).toBeNull();
    expect(holidayNear("2026-11-26", list)).toEqual(THANKSGIVING);
    expect(holidayNear("2026-11-29", list)).toEqual(THANKSGIVING);
    expect(holidayNear("2026-11-30", list)).toBeNull();
  });
});

describe("holidayWarnings", () => {
  it("warns when the deadline or auto-approval date falls near a holiday", () => {
    // Charged Oct 28: deadline (day 30) is Nov 27, the day after Thanksgiving.
    expect(holidayWarnings({ chargeDate: "2026-10-28" }, "2026-11-20", DEFAULT_SETTINGS, [THANKSGIVING])).toEqual([
      "Deadline falls near Thanksgiving Day.",
    ]);
    // Charged Oct 12: auto-approval (day 45) is Nov 26, Thanksgiving itself.
    expect(holidayWarnings({ chargeDate: "2026-10-12" }, "2026-11-20", DEFAULT_SETTINGS, [THANKSGIVING])).toEqual([
      "Auto-approval falls near Thanksgiving Day.",
    ]);
  });

  it("doesn't warn about dates that have already passed", () => {
    expect(holidayWarnings({ chargeDate: "2026-10-28" }, "2026-12-01", DEFAULT_SETTINGS, [THANKSGIVING])).toEqual([]);
  });
});
