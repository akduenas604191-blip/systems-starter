# Data flow: Expense Deadline Tracker v1

How data moves through the app, step by step, with the files and functions involved. Written for
someone learning how web apps are built. See `code-base-analysis.md` for what each file is.

Traced on 2026-12-01 against the v1 code (no server database yet).

## Words used below

- **Component:** a function that returns a piece of the page. `Tracker` and `AddItemForm` are
  components.
- **State:** values a component remembers while the page is open, created with React's
  `useState`. When state changes, React redraws the component. That redraw is called a
  **re-render**.
- **Effect:** code inside `useEffect` that React runs *in the browser after* the page has been
  drawn.
- **localStorage:** a small storage area built into each browser, saved on the computer's disk.
  It holds text under a name, called a **key**. It survives closing the tab, but only that
  browser on that computer can read it.
- **JSON:** a text format for data. `JSON.stringify` turns data into text, and `JSON.parse`
  turns the text back into data.

---

## 1. When a user first loads the app

### On the server

1. The browser asks the server (Vercel, or your laptop when you run `npm run dev`) for `/`.
2. Next.js runs `RootLayout` in `src/app/layout.tsx`. It produces the `<html>` and `<body>` tags,
   the page title "Expense Deadline Tracker," and the fonts.
3. Inside it, Next.js runs `Home` in `src/app/page.tsx`, which draws the heading and the privacy
   note and places `<Tracker />` (line 16).
4. Next.js also runs `Tracker` (`src/app/tracker.tsx:57`) once on the server, to give the page a
   first draft. Its state starts empty: `loaded` is `false` and `items` is `[]`. So the check at
   **line 77** (`if (!loaded || today === "")`) is true, and the draft shows only **"Loading…"**.
   The server can't read localStorage, so it never sees the user's data.
5. The server sends this HTML to the browser, along with the JavaScript for the `"use client"`
   files: `tracker.tsx` and the `lib/` files it imports.

### In the browser

6. The browser shows the HTML right away: heading, note, "Loading…".
7. React attaches itself to that HTML so the buttons will work. This step is called
   **hydration**.
8. The **load effect** at `tracker.tsx:64–70` runs, now in the browser:
   - It calls `loadData()` (`src/lib/storage.ts:15`).
     - `loadData` reads `window.localStorage.getItem("expense-deadline-tracker-v1")`. The key is
       defined at `storage.ts:11`.
     - **Nothing saved** (a first visit): it returns no items and `DEFAULT_SETTINGS`
       (`expenses.ts:48`), meaning the report is due at day 30 and auto-approval is at day 45.
     - **Something saved:** `JSON.parse` turns the text back into data. A private helper
       function, `loadSettings`, checks the settings with `validateSettings`
       (`expenses.ts:165`) and always forces auto-approval to 45.
     - **Unreadable data** (storage blocked or text damaged): the `catch` returns empty data
       instead of crashing.
   - It puts the result into state with `setItems(...)` and `setSettings(...)`.
   - It sets today's date with `todayISO()` (`expenses.ts:66`), which uses the computer's own
     clock in local time.
   - It calls `setLoaded(true)`.
9. Because state changed, React **re-renders** `Tracker`. This time line 77 is false, so it
   draws the real screen:
   - `groupOpenItems(items, today, settings)` (`expenses.ts:197`, called at `tracker.tsx:81`)
     takes the items not yet submitted and groups them by employee. Inside each group the items
     are sorted by fewest days left, and the groups are sorted the same way, so the person to
     chase first is on top (story S1).
   - For each item, `daysLeft` (`expenses.ts:83`) and `statusOf` (`expenses.ts:92`) work out the
     number of days and the On track, Overdue, Urgent or Past auto-approval badge.
   - Submitted items are listed separately (`tracker.tsx:82`).
10. The **save effect** at `tracker.tsx:73–75` also runs once now that `loaded` is true. It writes
    the same data straight back to localStorage. That's harmless: it just saves what was loaded.

**No network request is made for data at any point.** After the page arrives, everything
happens inside the browser.

---

## 2. The main action: adding an expense item

The user fills in the "Add an open item" form and clicks **Add item**.

### Step A: Typing (before the click)

- Each box is a `Field` component (`tracker.tsx:307`). Every key press calls `setForm`
  (`tracker.tsx:248–249`), which stores the text in `AddItemForm`'s `form` state.
- Nothing is saved yet. The text lives only in memory.

### Step B: The click

The button is `type="submit"`, so clicking it (or pressing Enter) triggers the form's
`onSubmit` handler at `tracker.tsx:259`.

| Where | What happens |
|---|---|
| `tracker.tsx:260` | `event.preventDefault()` stops the browser's default behavior, which would reload the page and send the form to a server. This app has no server to send it to. |
| `tracker.tsx:261` | Calls `validateNewItem(form, today)` (`expenses.ts:133`). |
| `expenses.ts:133–162` | Removes spaces at the ends (`.trim()`). Checks that **employee** and **merchant** aren't empty, that the **amount** is a number above 0, and that the **charge date** is a real date and not in the future. Rounds the amount to cents. Returns either `{ ok: false, errors }` or `{ ok: true, item }`. |
| `tracker.tsx:262–265` | **If invalid:** `setErrors(result.errors)` shows the red messages, and `return` stops. Nothing is added or saved. |
| `tracker.tsx:266` | **If valid:** builds the full item by adding `id: newId()` (`storage.ts:47`, a random unique ID from `crypto.randomUUID()`), `followUps: []` and `submittedOn: null`. Then it calls `onAdd(item)`. |
| `tracker.tsx:267–268` | Clears the errors and empties the form. It keeps the chosen Type, so adding several items of the same type is faster. |

### Step C: Handing the item up to `Tracker`

`onAdd` was passed in by `Tracker` at **`tracker.tsx:92`**:

```tsx
onAdd={(item) => setItems((current) => [...current, item])}
```

This makes a **new list**: all the current items plus the new one. It then replaces the `items`
state. React works this way on purpose: it never changes the old list in place, so it can tell
that something changed.

### Step D: Saving

Because `items` changed, the **save effect** at `tracker.tsx:73–75` runs:

```tsx
useEffect(() => {
  if (loaded) saveData({ items, settings });
}, [loaded, items, settings]);
```

- `[loaded, items, settings]` is the effect's watch list: it runs whenever any of these
  change.
- `saveData` (`storage.ts:39`) does
  `window.localStorage.setItem("expense-deadline-tracker-v1", JSON.stringify(data))`. It turns
  **all** items and settings into one block of JSON text and overwrites the old copy. It doesn't
  add one row the way a database would. It rewrites everything every time.
- If storage is full or blocked, the `catch` ignores the error. The app keeps working for this
  visit, but the change won't be there after a reload.

### Step E: Back on screen

React re-renders `Tracker` with the new `items`:

- `groupOpenItems` runs again, so the new item appears under its employee, in the right order.
- `daysLeft` and `statusOf` work out its badge.
- The count line ("3 open items, 2 employees") updates. It has `aria-live`, so screen readers
  announce the new count.

### The whole loop in one picture

```
 User clicks "Add item"
        │
        ▼
 AddItemForm onSubmit (tracker.tsx:259)
        │  validateNewItem()  ── invalid ──▶ show errors, stop
        │  (expenses.ts:133)
        ▼  valid
 newId() adds an id (storage.ts:47)
        │
        ▼
 onAdd → setItems([...current, item])  (tracker.tsx:92)
        │
        ├──▶ save effect (tracker.tsx:73) → saveData() → localStorage  (on disk)
        │
        └──▶ re-render → groupOpenItems() → new item appears on screen
```

**The same loop drives every other button.** Each calls `setItems` with a rule function from
`expenses.ts`, and the save effect and re-render follow automatically:

| Button | Rule function | Called at |
|---|---|---|
| Log follow-up | `logFollowUp` (`expenses.ts:240`) | `tracker.tsx:130–134` |
| Submitted | `markSubmitted` (`expenses.ts:254`) | `tracker.tsx:135` |
| Yes, delete | `deleteItem` (`expenses.ts:262`) | `tracker.tsx:136` |
| Undo | `undoSubmitted` (`expenses.ts:258`) | `tracker.tsx:163` |
| Load sample data | `sampleItems` (`expenses.ts:295`) | `tracker.tsx:112–116` |
| Save settings | `validateSettings`, then `setSettings` (no `setItems`) | `tracker.tsx:197–204` |

Two actions **don't** change saved data. **Write reminder** builds text with `buildReminder`
(`expenses.ts:271`) to show on screen. **Copy** puts that text on the clipboard with
`navigator.clipboard.writeText` (`tracker.tsx:356`).

### Compared with a server app

In an app with a server, Step D would send an HTTP request, such as `POST /items`, to a server.
The server would run SQL to insert a row and send a reply. In v1 there is **no request, no
server and no SQL** in this loop: the "database" is localStorage in the same browser.

---

## 3. Where data is stored today

| What | Where it lives | Lasts until |
|---|---|---|
| Expense items (employee, department, merchant, amount, charge date, type, follow-ups, submitted date) | localStorage key `expense-deadline-tracker-v1`, as one JSON block | The browser's site data is cleared |
| Settings (report due day) | Same key, same JSON block | Same |
| What you're typing in the Add form, error messages, which reminders are open, "Copied" | React state (memory only) | The tab is reloaded or closed |
| Today's date | Read from the computer's clock on every load | Not stored |
| Reminder text | Rebuilt each time by `buildReminder` | Not stored |

Nothing is stored on the server, in Supabase, or in the code. The server knows nothing about any
user's items.

### If the user clears their browser data

Clearing **cookies and site data** (or "browsing data" including site data) for this site
deletes the `expense-deadline-tracker-v1` key. The next time the page loads, `loadData` finds
nothing and the app starts empty. **All of this is permanently lost:**

- Every open expense item
- Every follow-up record: when each employee was contacted and on which channel
- The list of submitted items
- The custom report due day (it goes back to 30)

There is no backup, no undo and no way to recover it. It was never saved anywhere else.

The same "lost" problem shows up in other ways too, because the data is tied to *one browser on
one computer*:

- **Private or incognito windows** start empty, and their data is wiped when the window closes.
- **A different browser or computer** (say, Chrome at work and Safari at home) sees a separate,
  empty tracker. Nothing is shared.
- **A different web address**, such as `localhost:3000` versus the Vercel URL, has its own
  separate storage.
- Clearing only **history** or **cache** usually does *not* delete localStorage. Clearing
  **cookies and site data** does.

### Why it's built this way, and what changes next

Keeping data in the browser was a deliberate v1 choice. Your `storage.ts` comment ties it to
**NFR-1**: data stays on the coordinator's own computer. That means no employee data goes to any
server, and there's nothing to sign into. The cost is the loss risk above. Lab 6 moves storage to
Supabase, a hosted database. Then Step D will become a request to the database, and the data
will survive cleared browsers and follow the user to other computers. Update this document when
that happens.
