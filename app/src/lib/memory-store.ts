// A TrackerStore that keeps data in memory. Used by the tests, so they can check the screen
// without a real Supabase database. It follows the same rules as the database: the
// auto-approval day is always 45, and employee codes are saved in one format.
import {
  AUTO_APPROVE_DAYS,
  DEFAULT_SETTINGS,
  deleteItem,
  employeeKey,
  logFollowUp,
  markSubmitted,
  undoSubmitted,
  type ExpenseItem,
  type Settings,
} from "./expenses";
import type { TrackerStore } from "./db";

export function createMemoryStore(
  start: { items?: ExpenseItem[]; deadlineDays?: number } = {},
): TrackerStore {
  let items: ExpenseItem[] = start.items ?? [];
  let settings: Settings = {
    deadlineDays: start.deadlineDays ?? DEFAULT_SETTINGS.deadlineDays,
    autoApproveDays: AUTO_APPROVE_DAYS,
  };
  let nextId = 1;

  return {
    async load() {
      return { items: structuredClone(items), settings: { ...settings } };
    },
    async addItems(newItems) {
      items = [
        ...items,
        ...newItems.map((item) => ({
          ...item,
          employee: employeeKey(item.employee),
          id: `m${nextId++}`,
          followUps: [],
          submittedOn: null,
        })),
      ];
    },
    async logFollowUp(employee, channel, at) {
      items = logFollowUp(items, employee, channel, at);
    },
    async setSubmitted(id, submittedOn) {
      items = submittedOn ? markSubmitted(items, id, submittedOn) : undoSubmitted(items, id);
    },
    async deleteItem(id) {
      items = deleteItem(items, id);
    },
    async saveSettings(next) {
      settings = { deadlineDays: next.deadlineDays, autoApproveDays: AUTO_APPROVE_DAYS };
    },
  };
}
