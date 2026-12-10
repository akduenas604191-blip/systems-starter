# Architecture diagrams: Expense Deadline Tracker

Built from `code-base-analysis.md` and `data-flow.md`. Diagram 1 is v1, the app before Lab 6,
when all data stayed in the browser. Diagram 2 is the app **as built** at the end of Lab 8, drawn
from the real code: Supabase sign-in and database, plus three server routes.

**How to read them:** each box is a piece of the system, and each grey area groups the pieces
that run in the same place. Solid arrows are requests and responses while someone uses the app,
numbered in the order they happen. Dotted arrows happen only when the app is built and deployed,
not while someone uses it.

> **To view the diagrams:** GitHub draws Mermaid diagrams automatically, so they appear once
> this file is pushed. In VS Code, the built-in preview (Cmd+Shift+V) shows only the code unless
> you install the **Markdown Preview Mermaid Support** extension.

---

## Diagram 1: v1, before Lab 6 (data in the browser)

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

## Diagram 2: As built (end of Lab 8)

> Drawn from the code in `app/src`. In Lab 6 the plan showed the browser reaching Supabase
> **through the server** (Option A). The app was built with **Option B**: the browser talks to
> Supabase directly, and Row Level Security protects the data. Outside APIs (holidays and
> Anthropic) are called only from server routes.

```mermaid
flowchart LR
    User(["Compliance specialist"])

    subgraph Browser["User's browser"]
        direction TB
        Gate["Sign-in screen<br/>src/app/auth-gate.tsx"]
        Tracker["Tracker screen<br/>src/app/tracker.tsx"]
        DBLib["Database calls<br/>src/lib/db.ts<br/>publishable Supabase key"]
        Session[("Supabase session<br/>who you are, not your data")]
        Tracker -->|"uses"| DBLib
    end

    subgraph Vercel["Vercel: systems-starter.vercel.app"]
        direction TB
        Page["Page<br/>layout.tsx, page.tsx"]
        Holidays["Route: /api/holidays<br/>route.ts, caches 1 day"]
        Escalation["Route: /api/escalation<br/>src/lib/escalation-api.ts"]
        Classify["Route: /api/classify<br/>src/lib/classify-reply.ts"]
        AuthCheck{{"Sign-in check<br/>src/lib/auth-server.ts"}}
        Env["Server-only secret<br/>ANTHROPIC_API_KEY<br/>.env.local or Vercel settings"]
        Escalation --> AuthCheck
        Classify --> AuthCheck
        Escalation -.->|"reads"| Env
        Classify -.->|"reads"| Env
    end

    subgraph Supabase["Supabase"]
        direction TB
        Auth["Supabase Auth<br/>email and password"]
        DB[("PostgreSQL<br/>architecture/schema.sql")]
        RLS{{"Row Level Security<br/>architecture/policies.sql<br/>each user sees only their rows"}}
        RLS --- DB
    end

    Nager["Nager.Date API<br/>US public holidays, no key"]
    Anthropic["Anthropic API<br/>Claude Haiku 5.5"]

    User -->|"opens URL"| Page
    Page -->|"1. HTML and app code"| Gate
    Gate -->|"2. sign in: email + password"| Auth
    Auth -->|"3. session token"| Session
    Gate -->|"4. signed in: show tracker"| Tracker

    DBLib -->|"5. SELECT / INSERT / UPDATE / DELETE<br/>with session token"| RLS
    RLS -->|"6. only this user's rows"| DBLib

    Tracker -->|"7. GET"| Holidays
    Holidays -->|"8. GET PublicHolidays/year/US"| Nager
    Nager -->|"9. holidays JSON"| Holidays
    Holidays -->|"10. date + name only"| Tracker

    Tracker -->|"11. POST item facts + token"| Escalation
    Tracker -->|"11. POST reply text + token"| Classify
    AuthCheck -->|"12. is this token signed in?"| Auth
    Escalation -->|"13. Messages API: write escalation"| Anthropic
    Classify -->|"13. Messages API: label the reply"| Anthropic
    Anthropic -->|"14. message, or label + reason"| Escalation
    Anthropic -->|"14."| Classify
    Escalation -->|"15. message text"| Tracker
    Classify -->|"15. label + reason"| Tracker
```

### What the numbers mean

| # | From → To | What it is |
|---|---|---|
| 1 | Vercel → Browser | The page and app code. Nothing about your data is in it. |
| 2–3 | Browser ↔ Supabase Auth | Signing in with email and password. Supabase returns a session token that the browser keeps. It says *who you are*; it doesn't hold your data. |
| 4 | Browser | Once signed in, the sign-in screen shows the tracker. |
| 5–6 | Browser ↔ Supabase database | **Every read and save goes straight from the browser to Supabase**, using the publishable key and the session token. Row Level Security returns or changes only rows with this user's id. |
| 7–10 | Browser → `/api/holidays` → Nager.Date | The browser asks our own route, which calls Nager.Date from the server, keeps only the date and name, and caches a good answer for a day (S6). |
| 11 | Browser → `/api/escalation` or `/api/classify` | The AI routes get the escalation facts (employee code, department, items) or the pasted reply, plus the session token. |
| 12 | Vercel → Supabase Auth | **The sign-in check runs first.** If the token isn't a signed-in user, the route answers 401 and Claude is never called. |
| 13–14 | Vercel ↔ Anthropic | The route calls Claude Haiku 5.5 with the server-only API key. The classifier's answer must match a fixed shape (one of five labels and a reason). |
| 15 | Vercel → Browser | The message or the label and reason. Nothing is saved; the user decides what to do with it. |

### What changed from v1

| | v1 | As built |
|---|---|---|
| Where data lives | localStorage, one browser | Supabase PostgreSQL database |
| Sign-in | None | Supabase Auth, email and password |
| Who talks to the database | Nobody (no database) | The browser, directly, protected by Row Level Security |
| Server code | `layout.tsx`, `page.tsx` | Those, plus `/api/holidays`, `/api/escalation`, `/api/classify` |
| Outside services while using the app | None | Supabase, Nager.Date (through the server), Anthropic (through the server) |
| Secrets | None | `ANTHROPIC_API_KEY`, server only. The Supabase publishable key is in the browser by design |
| Data sent to an AI | None | Escalation facts or a pasted reply; initials or IDs only, never names (NFR-1) |
| Checks on every push | None | GitHub Actions runs the tests, with Anthropic and Supabase mocked (`.github/workflows/test.yml`) |

### Design choice made in Lab 6: who talks to Supabase?

**Chosen: Option B, the browser talks to Supabase directly.**

| | Option A: through server code | Option B: browser talks to Supabase directly (built) |
|---|---|---|
| How | The browser calls Next.js server actions, and they call Supabase | `src/lib/db.ts` uses the Supabase library from the browser |
| Good | Rules run on the server, where users can't skip them | Less server code; the screen updates straight from the database reply |
| Watch out | One server action per button | Row Level Security is the **only** protection, so `policies.sql` must be correct, and rules are repeated in the database (for example, the employee-code check in `schema.sql`) |

Outside APIs don't follow Option B: the holidays and Anthropic calls go through server routes,
because the Anthropic key must stay secret and the AI routes must check sign-in before spending
money.
