import { describe, expect, it } from "vitest";
import {
  employeeRow,
  expenseItemRow,
  followUpItemRows,
  followUpRow,
  itemFromRow,
  type ExpenseItemRow,
} from "./db";

const USER = "11111111-1111-1111-1111-111111111111";

describe("rows the app inserts", () => {
  it("always set user_id to the signed-in user's id", () => {
    const item = {
      employee: "E-7",
      department: "Sales",
      merchant: "Harbor Hotel",
      amount: 412.8,
      chargeDate: "2026-10-09",
      type: "card" as const,
    };
    const rows = [
      employeeRow(USER, "E-7", "Sales"),
      expenseItemRow(USER, "emp-1", item),
      followUpRow(USER, "emp-1", "Teams", "2026-11-20T09:00:00.000Z"),
      ...followUpItemRows(USER, "fu-1", ["item-1", "item-2"]),
    ];
    expect(rows).toHaveLength(5);
    for (const row of rows) expect(row.user_id).toBe(USER);
  });

  it("saves employee codes in one format, and an empty department as null", () => {
    expect(employeeRow(USER, " e-7 ", "  ")).toEqual({
      user_id: USER,
      employee_code: "E-7",
      department: null,
    });
  });
});

describe("itemFromRow", () => {
  const row: ExpenseItemRow = {
    id: "item-1",
    merchant: "Harbor Hotel",
    amount: "412.80",
    charge_date: "2026-10-09",
    type: "reimbursement",
    submitted_on: null,
    employees: { employee_code: "E-7", department: null },
    follow_up_items: [
      { follow_ups: { contacted_at: "2026-11-20T15:00:00+00:00", channel: "Text" } },
      { follow_ups: { contacted_at: "2026-11-18T09:00:00+00:00", channel: "Teams" } },
    ],
  };

  it("turns a database row into the app's ExpenseItem", () => {
    const item = itemFromRow(row);
    expect(item).toMatchObject({
      id: "item-1",
      employee: "E-7",
      department: "",
      merchant: "Harbor Hotel",
      amount: 412.8,
      chargeDate: "2026-10-09",
      type: "reimbursement",
      submittedOn: null,
    });
  });

  it("lists follow-ups oldest first, so the last one is the most recent", () => {
    expect(itemFromRow(row).followUps.map((f) => f.channel)).toEqual(["Teams", "Text"]);
  });
});
