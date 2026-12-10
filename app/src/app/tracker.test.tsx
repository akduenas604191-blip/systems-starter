import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import Tracker from "./tracker";
import { createMemoryStore } from "@/lib/memory-store";
import type { TrackerStore } from "@/lib/db";
import { HOLIDAY_MESSAGES, type HolidayResult } from "@/lib/holidays";
import { ESCALATION_MESSAGES } from "@/lib/escalation";
import { CLASSIFY_MESSAGES } from "@/lib/reply-labels";
import type { ClassifyResponse } from "@/lib/classify-client";

const TODAY = "2026-11-20";

// Each test gets its own empty in-memory store in place of Supabase.
let store: TrackerStore;
beforeEach(() => {
  store = createMemoryStore();
  // Fake /api/holidays answer (no holidays) so tests never touch the network.
  vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(Response.json({ holidays: [] }))));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  // Remove any fake clipboard a test added.
  Reflect.deleteProperty(navigator, "clipboard");
});

function setClipboard(value: unknown) {
  Object.defineProperty(navigator, "clipboard", { value, configurable: true });
}

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

async function addItem(employee = "E-7", merchant = "Harbor Hotel", chargeDate = "2026-10-09") {
  fill("Employee (initials or ID)", employee);
  fill("Merchant", merchant);
  fill("Amount ($)", "412.80");
  fill("Charge date", chargeDate);
  fireEvent.click(screen.getByRole("button", { name: "Add item" }));
  await screen.findByText(`${merchant} · $412.80`);
}

describe("Tracker", () => {
  it("shows the empty state, and sample data fills the list (S1 criterion 9)", async () => {
    render(<Tracker store={store} today={TODAY} />);
    expect(await screen.findByText("No open items. Add one above, or load sample data.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Load sample data" }));
    expect(await screen.findByText("6 open items, 4 employees")).toBeTruthy();
  });

  it("names missing fields and does not save (S1 criterion 6)", async () => {
    render(<Tracker store={store} today={TODAY} />);
    await screen.findByText("Add an open item");
    fireEvent.click(screen.getByRole("button", { name: "Add item" }));
    expect(screen.getByText("Employee is required.")).toBeTruthy();
    expect(screen.getByText("Merchant is required.")).toBeTruthy();
    expect(screen.getByText("0 open items, 0 employees")).toBeTruthy();
  });

  it("adds an item with its days left and status, and keeps it after a reload (S1)", async () => {
    render(<Tracker store={store} today={TODAY} />);
    await screen.findByText("Add an open item");
    await addItem();
    expect(screen.getByText(/3 days left/)).toBeTruthy();
    const row = screen.getByText("Harbor Hotel · $412.80").closest("li")!;
    expect(within(row).getByText("Urgent")).toBeTruthy();

    // A fresh screen reading the same store, like reloading the page.
    cleanup();
    render(<Tracker store={store} today={TODAY} />);
    expect(await screen.findByText("Harbor Hotel · $412.80")).toBeTruthy();
  });

  it("shows the saved report due day, with the auto-approval day locked at 45", async () => {
    render(<Tracker store={createMemoryStore({ deadlineDays: 20 })} today={TODAY} />);
    expect(await screen.findByText("Settings: report due day 20, auto-approves day 45")).toBeTruthy();
    const field = screen.getByLabelText(/Auto-approves/) as HTMLInputElement;
    expect(field.readOnly).toBe(true);
    expect(field.value).toBe("45");
  });

  it("rejects a report due day of 45 or more and keeps the old settings (S1 criterion 8)", async () => {
    render(<Tracker store={store} today={TODAY} />);
    await screen.findByText("Settings: report due day 30, auto-approves day 45");
    fireEvent.change(screen.getByLabelText(/Report due/), { target: { value: "45" } });
    fireEvent.click(screen.getByRole("button", { name: "Save settings" }));
    expect(screen.getByRole("alert").textContent).toBe("Report due day must be less than the auto-approval day (45).");
    expect(screen.getByText("Settings: report due day 30, auto-approves day 45")).toBeTruthy();
  });

  it("writes a reminder and reports a failed copy (S2 criteria 1 and 5)", async () => {
    setClipboard(undefined);
    render(<Tracker store={store} today={TODAY} />);
    await screen.findByText("Add an open item");
    await addItem();
    fireEvent.click(screen.getByRole("button", { name: "Write reminder" }));
    const box = screen.getByLabelText("Reminder message") as HTMLTextAreaElement;
    expect(box.value).toContain("Hi E-7, you have 1 open expense item");
    fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    expect(
      await screen.findByText("Couldn't copy. Select the text and copy it yourself."),
    ).toBeTruthy();
  });

  it("shows Copied when the clipboard works (S2 criterion 4)", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    setClipboard({ writeText });
    render(<Tracker store={store} today={TODAY} />);
    await screen.findByText("Add an open item");
    await addItem();
    fireEvent.click(screen.getByRole("button", { name: "Write reminder" }));
    fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    expect(await screen.findByText("Copied")).toBeTruthy();
    expect(writeText).toHaveBeenCalledOnce();
  });

  it("logs a follow-up (S3 criteria 1–3)", async () => {
    render(<Tracker store={store} today={TODAY} />);
    await screen.findByText("Add an open item");
    await addItem();
    expect(screen.getByText("Not contacted yet")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Channel"), { target: { value: "Text" } });
    fireEvent.click(screen.getByRole("button", { name: "Log follow-up" }));
    expect(await screen.findByText(/Last contacted .* via Text · 1 follow-up$/)).toBeTruthy();
  });

  it("marks an item submitted and undoes it (S3 criteria 4–5)", async () => {
    render(<Tracker store={store} today={TODAY} />);
    await screen.findByText("Add an open item");
    await addItem();
    fireEvent.click(screen.getByRole("button", { name: "Submitted" }));
    expect(await screen.findByText("E-7: Harbor Hotel, $412.80. Submitted Nov 20")).toBeTruthy();
    expect(screen.getByText("0 open items, 0 employees")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(await screen.findByText("1 open item, 1 employee")).toBeTruthy();
  });

  it("asks before deleting, and Cancel keeps the item (S3 criteria 6–7)", async () => {
    render(<Tracker store={store} today={TODAY} />);
    await screen.findByText("Add an open item");
    await addItem();
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(screen.getByText("Delete this item?")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByText("Harbor Hotel · $412.80")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, delete" }));
    await screen.findByText("0 open items, 0 employees");
    expect(screen.queryByText("Harbor Hotel · $412.80")).toBeNull();
  });

  it("rejects a full name as the employee, to match the database rule (NFR-1)", async () => {
    render(<Tracker store={store} today={TODAY} />);
    await screen.findByText("Add an open item");
    fill("Employee (initials or ID)", "Jane Smith");
    fireEvent.click(screen.getByRole("button", { name: "Add item" }));
    expect(screen.getByText(/Employee must be initials or an ID/)).toBeTruthy();
  });

  it("shows an error and keeps the typed item when saving fails", async () => {
    const failing: TrackerStore = {
      ...store,
      addItems: () => Promise.reject(new Error("network down")),
    };
    render(<Tracker store={failing} today={TODAY} />);
    await screen.findByText("Add an open item");
    fill("Employee (initials or ID)", "E-7");
    fill("Merchant", "Harbor Hotel");
    fill("Amount ($)", "412.80");
    fill("Charge date", "2026-10-09");
    fireEvent.click(screen.getByRole("button", { name: "Add item" }));
    expect(await screen.findByText(/Something went wrong: network down/)).toBeTruthy();
    expect((screen.getByLabelText("Merchant") as HTMLInputElement).value).toBe("Harbor Hotel");
  });
});

describe("Holidays", () => {
  const holidays: HolidayResult = {
    ok: true,
    holidays: [
      { date: "2026-11-11", name: "Veterans Day" }, // already past on TODAY
      { date: "2026-11-26", name: "Thanksgiving Day" },
      { date: "2026-12-25", name: "Christmas Day" },
      { date: "2027-01-01", name: "New Year's Day" },
      { date: "2027-01-18", name: "Martin Luther King, Jr. Day" },
    ],
  };

  it("shows the next 3 holidays and warns on items due near one", async () => {
    render(<Tracker store={store} today={TODAY} loadHolidays={() => Promise.resolve(holidays)} />);
    await screen.findByText("Upcoming holidays");
    expect(await screen.findByText("Thanksgiving Day", { exact: false })).toBeTruthy();
    expect(screen.getByText("Christmas Day", { exact: false })).toBeTruthy();
    expect(screen.getByText("New Year's Day", { exact: false })).toBeTruthy();
    expect(screen.queryByText("Veterans Day", { exact: false })).toBeNull();
    expect(screen.queryByText("Martin Luther King, Jr. Day", { exact: false })).toBeNull();

    // Charged Oct 28: the day-30 deadline is Nov 27, the day after Thanksgiving.
    await addItem("E-7", "Harbor Hotel", "2026-10-28");
    expect(screen.getByText("⚠ Deadline falls near Thanksgiving Day.")).toBeTruthy();
  });

  it("shows the failure message and the tracker keeps working", async () => {
    render(
      <Tracker
        store={store}
        today={TODAY}
        loadHolidays={() => Promise.resolve({ ok: false, message: HOLIDAY_MESSAGES.timeout })}
      />,
    );
    expect((await screen.findByRole("status")).textContent).toBe("Holiday info took too long to load.");
    await addItem("E-7", "Harbor Hotel", "2026-10-28");
    expect(screen.queryByText(/falls near/)).toBeNull();
  });
});

describe("Escalation (S4)", () => {
  // A fake in place of /api/escalation, so these tests never call Claude.
  function fakeWriter(result: { ok: boolean; message: string }) {
    let finish: () => void = () => {};
    const writer = vi.fn(
      () => new Promise<typeof result>((resolve) => (finish = () => resolve(result))),
    );
    return { writer, finish: () => finish() };
  }

  it("shows Writing… then the message, and copies it (criteria 1, 5, 8)", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    setClipboard({ writeText });
    const { writer, finish } = fakeWriter({ ok: true, message: "Hi,\n• Harbor Hotel, $412.80\nThanks," });
    render(<Tracker store={store} today={TODAY} writeEscalation={writer} />);
    await screen.findByText("Add an open item");
    await addItem();

    fireEvent.click(screen.getByRole("button", { name: "Write escalation" }));
    const busy = screen.getByRole("button", { name: "Writing…" }) as HTMLButtonElement;
    expect(busy.disabled).toBe(true);
    expect(writer).toHaveBeenCalledWith(
      expect.objectContaining({ employee: "E-7", items: [expect.objectContaining({ merchant: "Harbor Hotel" })] }),
    );

    finish();
    const box = (await screen.findByLabelText("Escalation message")) as HTMLTextAreaElement;
    expect(box.value).toContain("Harbor Hotel");
    expect(screen.queryByText(/may be missing an item/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Copy escalation" }));
    expect(await screen.findByText("Copied")).toBeTruthy();
    expect(writeText).toHaveBeenCalledWith(box.value);
  });

  it("warns when the message leaves out an item (criterion 7)", async () => {
    const { writer, finish } = fakeWriter({ ok: true, message: "Hi, please follow up. Thanks," });
    render(<Tracker store={store} today={TODAY} writeEscalation={writer} />);
    await screen.findByText("Add an open item");
    await addItem();
    fireEvent.click(screen.getByRole("button", { name: "Write escalation" }));
    finish();
    expect(await screen.findByText(/Check this message: it may be missing an item\./)).toBeTruthy();
  });

  it("shows the failure message and the tracker keeps working (criterion 6)", async () => {
    const { writer, finish } = fakeWriter({ ok: false, message: ESCALATION_MESSAGES.failed });
    render(<Tracker store={store} today={TODAY} writeEscalation={writer} />);
    await screen.findByText("Add an open item");
    await addItem();
    fireEvent.click(screen.getByRole("button", { name: "Write escalation" }));
    finish();
    expect(await screen.findByText(ESCALATION_MESSAGES.failed)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Write escalation" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Write reminder" }));
    expect(screen.getByLabelText("Reminder message")).toBeTruthy();
  });
});

describe("Classify reply (S5)", () => {
  async function openPanel(classifyReply: (reply: string) => Promise<ClassifyResponse>) {
    render(<Tracker store={store} today={TODAY} classifyReply={classifyReply} />);
    await screen.findByText("Add an open item");
    await addItem();
    fireEvent.click(screen.getByRole("button", { name: "Classify reply" }));
    expect(screen.getByText(CLASSIFY_MESSAGES.privacy)).toBeTruthy(); // criterion 4
  }

  it("shows Classifying…, then the label chip and reason (criteria 1 and 5)", async () => {
    let finish: () => void = () => {};
    const classify = vi.fn(
      () =>
        new Promise<ClassifyResponse>(
          (resolve) =>
            (finish = () =>
              resolve({ ok: true, classification: { label: "Away / later", reason: "On leave until the 30th." } })),
        ),
    );
    await openPanel(classify);
    fireEvent.change(screen.getByLabelText("Employee's reply"), {
      target: { value: "  I'm on leave until the 30th  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Classify" }));
    expect((screen.getByRole("button", { name: "Classifying…" }) as HTMLButtonElement).disabled).toBe(true);
    expect(classify).toHaveBeenCalledWith("I'm on leave until the 30th");
    finish();
    expect(await screen.findByText("Away / later")).toBeTruthy();
    expect(screen.getByText("On leave until the 30th.")).toBeTruthy();
    // The label is only a suggestion: the item is still open (criterion 7).
    expect(screen.getByText("1 open item, 1 employee")).toBeTruthy();
  });

  it("doesn't call the AI for an empty or too-long reply (criteria 2 and 3)", async () => {
    const classify = vi.fn();
    await openPanel(classify);
    fireEvent.click(screen.getByRole("button", { name: "Classify" }));
    expect(screen.getByText(CLASSIFY_MESSAGES.empty)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Employee's reply"), { target: { value: "x".repeat(2001) } });
    fireEvent.click(screen.getByRole("button", { name: "Classify" }));
    expect(screen.getByText(CLASSIFY_MESSAGES.tooLong)).toBeTruthy();
    expect(classify).not.toHaveBeenCalled();
  });

  it("shows the failure message and the tracker keeps working (criterion 6)", async () => {
    await openPanel(() => Promise.resolve({ ok: false, message: CLASSIFY_MESSAGES.failed }));
    fireEvent.change(screen.getByLabelText("Employee's reply"), { target: { value: "ok" } });
    fireEvent.click(screen.getByRole("button", { name: "Classify" }));
    expect(await screen.findByText(CLASSIFY_MESSAGES.failed)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Write reminder" }));
    expect(screen.getByLabelText("Reminder message")).toBeTruthy();
  });
});

describe("Process flow (S7)", () => {
  function tile(name: string) {
    return screen.getByLabelText(new RegExp(`^${name}:`));
  }

  it("shows each stage's count, total, and time frame, and updates on submit (criteria 1–3, 5, 6)", async () => {
    render(<Tracker store={store} today={TODAY} />);
    expect(await screen.findByText("Process flow")).toBeTruthy();
    // Empty tracker: every stage shows 0 and $0.00 (criterion 6).
    expect(tile("Urgent").getAttribute("aria-label")).toBe("Urgent: 0 items, $0.00");

    fireEvent.click(screen.getByRole("button", { name: "Load sample data" }));
    await screen.findByText("6 open items, 4 employees");
    expect(tile("On track").getAttribute("aria-label")).toBe("On track: 2 items, $132.65");
    expect(tile("Overdue").getAttribute("aria-label")).toBe("Overdue: 1 item, $128.50");
    expect(tile("Urgent").getAttribute("aria-label")).toBe("Urgent: 2 items, $448.80");
    expect(tile("Past auto-approval").getAttribute("aria-label")).toBe("Past auto-approval: 1 item, $289.99");
    expect(tile("Submitted").getAttribute("aria-label")).toBe("Submitted: 0 items, $0.00");
    expect(tile("Overdue").textContent).toContain("Day 30–39");

    // Mark the rental car (past auto-approval) submitted: it moves to Submitted.
    const rental = screen.getByText("Rental car · $289.99").closest("li")!;
    fireEvent.click(within(rental).getByRole("button", { name: "Submitted" }));
    await screen.findByText("5 open items, 3 employees");
    expect(tile("Past auto-approval").getAttribute("aria-label")).toBe("Past auto-approval: 0 items, $0.00");
    expect(tile("Submitted").getAttribute("aria-label")).toBe("Submitted: 1 item, $289.99");
  });
});
