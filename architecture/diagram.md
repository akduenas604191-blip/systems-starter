# Architecture diagrams: Expense Deadline Tracker

Built from `code-base-analysis.md` and `data-flow.md`. Diagram 1 is the app as it runs today
(v1). Diagram 2 is the plan for after Supabase is added in Lab 6.

**How to read them:** each box is a piece of the system, and each grey area groups the pieces
that run in the same place. Solid arrows are requests and responses while someone uses the app,
numbered in the order they happen. Dotted arrows happen only when the app is built and deployed,
not while someone uses it.

> **To view the diagrams:** GitHub draws Mermaid diagrams automatically, so they appear once
> this file is pushed. In VS Code, the built-in preview (Cmd+Shift+V) shows only the code unless
> you install the **Markdown Preview Mermaid Support** extension.

---

## Diagram 1: Today (v1, data in the browser)

```mermaid
flowchart LR
    User(["Compliance specialist"])

    subgraph Browser["User's browser (one computer)"]
        direction TB
        Tracker["Tracker component<br/>src/app/tracker.tsx<br/>(the screen)"]
        Rules["Business rules<br/>src/lib/expenses.ts<br/>validateNewItem, groupOpenItems,<br/>daysLeft, statusOf"]
        Storage["src/lib/storage.ts<br/>loadData / saveData"]
        LS[("localStorage<br/>key: expense-deadline-tracker-v1<br/>ALL app data lives here")]
        Tracker -->|"uses"| Rules
        Tracker -->|"5. loadData()"| Storage
        Storage -->|"6. getItem(key)"| LS
        LS -.->|"7. JSON text, or nothing"| Storage
        Tracker -->|"9. saveData() after every change"| Storage
        Storage -->|"10. setItem(key, JSON)"| LS
    end

    subgraph Vercel["Vercel (hosting): systems-starter.vercel.app"]
        direction TB
        Server["Next.js server code<br/>src/app/layout.tsx<br/>src/app/page.tsx<br/>(builds the page shell)"]
        Static["Built files<br/>JavaScript, CSS, fonts"]
    end

    subgraph Build["Build and deploy (not while the app is in use)"]
        direction TB
        Laptop["Your laptop<br/>VS Code + Claude Code"]
        GitHub["GitHub<br/>systems-starter repo"]
        Fonts["Google Fonts<br/>(Geist font files)"]
    end

    User -->|"opens the URL"| Browser
    Browser -->|"1. GET / (HTTPS request)"| Server
    Server -->|"2. HTML response:<br/>heading + 'Loading…'"| Browser
    Browser -->|"3. GET JavaScript, CSS, fonts"| Static
    Static -->|"4. files response"| Browser
    User -->|"8. clicks Add item"| Tracker

    Laptop -.->|"git push"| GitHub
    GitHub -.->|"Vercel builds the app<br/>from the app/ folder"| Vercel
    Fonts -.->|"downloaded once at build time<br/>by next/font"| Static
```

### What the numbers mean

| # | From → To | What it is |
|---|---|---|
| 1 | Browser → Vercel | The only page request: "give me the home page." |
| 2 | Vercel → Browser | `RootLayout` and `Home` send back HTML. The tracker shows only "Loading…" because the server can't see the user's data. |
| 3–4 | Browser ↔ Vercel | The browser downloads the JavaScript for the `"use client"` code, plus the CSS and fonts. **After this, the app never talks to the server again.** |
| 5–7 | Inside the browser | The load effect (`tracker.tsx:64`) calls `loadData()`, which reads localStorage. This is not a network request. |
| 8 | User → Tracker | The main action: **Add item** (`tracker.tsx:259`). `validateNewItem()` checks the input, and `setItems` adds the item. |
| 9–10 | Inside the browser | The save effect (`tracker.tsx:73`) calls `saveData()`, which overwrites localStorage with all the data as one block of JSON. |

### What to notice

- **No database and no data requests.** Steps 5 to 10 never leave the browser. Vercel sends the
  app once, and then all the work happens on the user's computer.
- **The server code is tiny:** just `layout.tsx` and `page.tsx`, which build the page shell.
- **External services:** **Vercel** (hosting), **GitHub** (where Vercel gets the code), and
  **Google Fonts**. The fonts are downloaded once while the app is built and then served from
  Vercel, so the browser never contacts Google.
- **Weak point:** localStorage is the only copy of the data. Clearing site data loses everything
  (see `data-flow.md`, section 3).

---

## Diagram 2: After Lab 6 (planned, with Supabase)

> **This is a plan, not the built system.** Draw it again from the real code once Lab 6 is done.
> It assumes the browser talks to Supabase **through your Next.js server code** (option A below).
> That's a design choice you still need to make.

```mermaid
flowchart LR
    User(["Compliance specialist"])

    subgraph Browser["User's browser (any computer)"]
        direction TB
        Tracker["Tracker component<br/>src/app/tracker.tsx<br/>(the screen)"]
        Cookie[("Sign-in cookie<br/>(who you are, NOT your data)")]
    end

    subgraph Vercel["Vercel (hosting): systems-starter.vercel.app"]
        direction TB
        Server["Next.js server code<br/>page.tsx: loads your items<br/>+ new server actions:<br/>addItem, logFollowUp, ..."]
        Rules["Business rules<br/>src/lib/expenses.ts<br/>validateNewItem runs here too:<br/>never trust the browser"]
        Env["Environment variables<br/>Supabase URL and key<br/>(app/.env.local on your laptop,<br/>Vercel settings when deployed)"]
        Server -->|"uses"| Rules
        Server -.->|"reads"| Env
    end

    subgraph Supabase["Supabase (external service)"]
        direction TB
        Auth["Supabase Auth<br/>(sign-in)"]
        DB[("PostgreSQL database<br/>tables from architecture/schema.sql:<br/>expense items, follow-ups, settings")]
        RLS{{"Row Level Security<br/>architecture/policies.sql:<br/>each user sees only their rows"}}
        RLS --- DB
    end

    User -->|"opens URL, signs in"| Browser
    Browser -->|"1. sign-in request<br/>(email + password or link)"| Auth
    Auth -->|"2. session token → saved as cookie"| Cookie

    Browser -->|"3. GET / + cookie"| Server
    Server -->|"4. SELECT items for this user"| RLS
    RLS -->|"5. rows (only yours)"| Server
    Server -->|"6. HTML with your real items<br/>(no more 'Loading…' only)"| Browser

    User -->|"7. clicks Add item"| Tracker
    Tracker -->|"8. POST: call server action addItem"| Server
    Server -->|"9. INSERT INTO expense_items ..."| RLS
    RLS -->|"10. saved row with id + created_at"| Server
    Server -->|"11. response: OK → screen updates"| Tracker
```

### What the numbers mean

| # | From → To | What it is |
|---|---|---|
| 1–2 | Browser ↔ Supabase Auth | **New:** signing in. Supabase checks who the user is and returns a session token, which is stored as a cookie. The cookie says *who you are*. It doesn't hold your data. |
| 3 | Browser → Vercel | Same page request as before, but now the cookie goes with it. |
| 4–5 | Vercel ↔ Supabase | **New:** the server asks the database for this user's items. Row Level Security returns only rows this user may see. |
| 6 | Vercel → Browser | The page arrives **already filled in** with real data. |
| 7–8 | User → Browser → Vercel | **Add item now goes over the network.** Before, it stayed inside the browser. |
| 9–10 | Vercel ↔ Supabase | **New:** an SQL `INSERT` saves one row. The database fills in the `id` and timestamp, then sends back the saved row. |
| 11 | Vercel → Browser | The server replies and the screen redraws with the saved item. |

### What changes from v1

| | v1 (today) | After Lab 6 |
|---|---|---|
| Where data lives | localStorage, one browser | Supabase PostgreSQL database |
| Clearing the browser | Loses everything | Loses only the sign-in. Sign in again and the data is still there |
| Other computers or phone | See an empty tracker | See the same data (helps NFR-6) |
| Sign-in | None | Supabase Auth |
| Network requests per action | 0 | 1 per change (steps 8–11) |
| Server code | `layout.tsx`, `page.tsx` | Those, plus code that reads and writes the database |
| `storage.ts` | Saves to localStorage | Replaced by database calls |
| Secrets | None | Supabase keys, kept only in `app/.env.local` and Vercel settings, never committed |
| Privacy (NFR-1) | Data never leaves the computer | Data is stored by Supabase. Still initials or IDs only. NFR-1's wording ("all data stays in the browser") will need updating |

### Design choice to make in Lab 6: who talks to Supabase?

| | Option A: through server code (drawn above) | Option B: browser talks to Supabase directly |
|---|---|---|
| How | The browser calls your Next.js server actions, and they call Supabase | `tracker.tsx` uses the Supabase JavaScript library to query the database from the browser |
| Good | Rules like `validateNewItem` run on the server, where users can't skip them. Fewer moving parts in the browser | Less server code to write. The UI can update straight from the database reply |
| Watch out | A bit more code: one server action per button | The database is reachable from the browser, so Row Level Security policies are the **only** protection and must be correct. Validation needs to be repeated in the database |
| Diagram change | None | Arrows 8–11 would go from the browser straight to Supabase |

Either way, Row Level Security (`policies.sql`) should be turned on. It's also how NFR-4
(managers see only their own department) would be enforced later.
