// Reads and writes the tracker's data in Supabase (tables in architecture/schema.sql).
//
// The rest of the app still works with the same ExpenseItem shape as v1, so the rules in
// expenses.ts did not change. This file turns database rows into ExpenseItems and back.
//
// Every insert sets user_id to the signed-in user's id. Row level security
// (architecture/policies.sql) rejects any row whose user_id is not auth.uid().
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  AUTO_APPROVE_DAYS,
  DEFAULT_SETTINGS,
  employeeKey,
  type Channel,
  type ExpenseItem,
  type FollowUp,
  type ItemType,
  type Settings,
} from "./expenses";

// A new item as the add form (or sample data) produces it, before the database gives it an id.
export type NewItem = Omit<ExpenseItem, "id" | "followUps" | "submittedOn">;

// Everything the tracker screen needs from storage. The app uses the Supabase version below;
// the tests use an in-memory version, so they don't need a real database.
export interface TrackerStore {
  load(): Promise<{ items: ExpenseItem[]; settings: Settings }>;
  addItems(items: NewItem[]): Promise<void>;
  logFollowUp(employee: string, channel: Channel, at: string): Promise<void>;
  setSubmitted(id: string, submittedOn: string | null): Promise<void>;
  deleteItem(id: string): Promise<void>;
  saveSettings(settings: Settings): Promise<void>;
}

// ---------- Row builders (each one always sets user_id) ----------

export function employeeRow(userId: string, employee: string, department: string) {
  return {
    user_id: userId,
    employee_code: employeeKey(employee), // one format, so "e-7" and "E-7" are the same person
    department: department.trim() || null,
  };
}

export function expenseItemRow(userId: string, employeeId: string, item: NewItem) {
  return {
    user_id: userId,
    employee_id: employeeId,
    merchant: item.merchant,
    amount: item.amount,
    charge_date: item.chargeDate,
    type: item.type,
  };
}

export function followUpRow(userId: string, employeeId: string, channel: Channel, at: string) {
  return { user_id: userId, employee_id: employeeId, channel, contacted_at: at };
}

export function followUpItemRows(userId: string, followUpId: string, itemIds: string[]) {
  return itemIds.map((itemId) => ({ user_id: userId, follow_up_id: followUpId, item_id: itemId }));
}

// ---------- Rows back into ExpenseItems ----------

export type ExpenseItemRow = {
  id: string;
  merchant: string;
  amount: number | string; // Postgres numeric can arrive as text
  charge_date: string;
  type: ItemType;
  submitted_on: string | null;
  employees: { employee_code: string; department: string | null } | null;
  follow_up_items: { follow_ups: { contacted_at: string; channel: Channel } | null }[] | null;
};

export function itemFromRow(row: ExpenseItemRow): ExpenseItem {
  const followUps: FollowUp[] = (row.follow_up_items ?? [])
    .map((link) => link.follow_ups)
    .filter((f): f is NonNullable<typeof f> => f !== null)
    .map((f) => ({ at: new Date(f.contacted_at).toISOString(), channel: f.channel }))
    .sort((a, b) => a.at.localeCompare(b.at)); // oldest first, so the last one is the latest

  return {
    id: row.id,
    employee: row.employees?.employee_code ?? "?",
    department: row.employees?.department ?? "",
    merchant: row.merchant,
    amount: Number(row.amount),
    chargeDate: row.charge_date,
    type: row.type,
    followUps,
    submittedOn: row.submitted_on,
  };
}

// ---------- The Supabase store ----------

const ITEM_COLUMNS =
  "id, merchant, amount, charge_date, type, submitted_on, " +
  "employees(employee_code, department), " +
  "follow_up_items(follow_ups(contacted_at, channel))";

// Turns a Supabase error into a normal thrown Error, so the screen can show it.
function check(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

export function createSupabaseStore(supabase: SupabaseClient, userId: string): TrackerStore {
  // Finds this user's employee by code, or adds them. Returns the employee's id.
  async function employeeId(employee: string, department: string): Promise<string> {
    const row = employeeRow(userId, employee, department);
    const { data: found, error } = await supabase
      .from("employees")
      .select("id, department")
      .eq("user_id", userId)
      .eq("employee_code", row.employee_code)
      .maybeSingle();
    check(error);

    if (found) {
      // Keep the department up to date if a new one was typed.
      if (row.department && row.department !== found.department) {
        const { error: updateError } = await supabase
          .from("employees")
          .update({ department: row.department })
          .eq("id", found.id);
        check(updateError);
      }
      return found.id;
    }

    const { data: created, error: insertError } = await supabase
      .from("employees")
      .insert(row)
      .select("id")
      .single();
    check(insertError);
    return created!.id;
  }

  return {
    async load() {
      const [itemsResult, settingsResult] = await Promise.all([
        supabase.from("expense_items").select(ITEM_COLUMNS).eq("user_id", userId).order("created_at"),
        supabase
          .from("settings")
          .select("deadline_days")
          .eq("user_id", userId)
          .maybeSingle(),
      ]);
      check(itemsResult.error);
      check(settingsResult.error);

      const rows = (itemsResult.data ?? []) as unknown as ExpenseItemRow[];
      const settings = settingsResult.data
        ? { deadlineDays: settingsResult.data.deadline_days, autoApproveDays: AUTO_APPROVE_DAYS }
        : DEFAULT_SETTINGS; // the sign-up trigger creates this row, so this is only a fallback
      return { items: rows.map(itemFromRow), settings };
    },

    async addItems(items) {
      if (items.length === 0) return;
      // Look up (or add) each employee once, then add all the items in one insert.
      const ids = new Map<string, string>();
      for (const item of items) {
        const key = employeeKey(item.employee);
        if (!ids.has(key)) ids.set(key, await employeeId(item.employee, item.department));
      }
      const rows = items.map((item) =>
        expenseItemRow(userId, ids.get(employeeKey(item.employee))!, item),
      );
      const { error } = await supabase.from("expense_items").insert(rows);
      check(error);
    },

    async logFollowUp(employee, channel, at) {
      const { data: emp, error } = await supabase
        .from("employees")
        .select("id")
        .eq("user_id", userId)
        .eq("employee_code", employeeKey(employee))
        .maybeSingle();
      check(error);
      if (!emp) return;

      // The follow-up covers every item this employee still has open (S3 criterion 1).
      const { data: open, error: openError } = await supabase
        .from("expense_items")
        .select("id")
        .eq("employee_id", emp.id)
        .is("submitted_on", null);
      check(openError);
      if (!open || open.length === 0) return;

      const { data: followUp, error: insertError } = await supabase
        .from("follow_ups")
        .insert(followUpRow(userId, emp.id, channel, at))
        .select("id")
        .single();
      check(insertError);

      const { error: linkError } = await supabase.from("follow_up_items").insert(
        followUpItemRows(
          userId,
          followUp!.id,
          open.map((o) => o.id),
        ),
      );
      if (linkError) {
        // Don't leave a follow-up that covers no items behind.
        await supabase.from("follow_ups").delete().eq("id", followUp!.id);
        check(linkError);
      }
    },

    async setSubmitted(id, submittedOn) {
      const { error } = await supabase
        .from("expense_items")
        .update({ submitted_on: submittedOn })
        .eq("id", id);
      check(error);
    },

    async deleteItem(id) {
      // follow_up_items rows for this item are removed too (on delete cascade).
      const { error } = await supabase.from("expense_items").delete().eq("id", id);
      check(error);
    },

    async saveSettings(settings) {
      const { error } = await supabase
        .from("settings")
        .update({ deadline_days: settings.deadlineDays })
        .eq("user_id", userId);
      check(error);
    },
  };
}
