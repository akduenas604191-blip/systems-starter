# Expense Deadline Tracker v2, spec (as built)

This describes the system as it is built and deployed at the end of Lab 8. The original plan is in [v1-spec.md](v1-spec.md), which is kept as written. What changed since v1: data moved from the browser to a Supabase database behind email/password sign-in, and three features were added (manager escalation, holiday warnings, and the AI reply classifier).

## Intent
The Expense Deadline Tracker is for the expense compliance specialist in Finance / Accounts Payable: the person who chases employees when expense reports are late. It shows every open expense item sorted by how close it is to the expense platform's auto-approval date, writes a personal reminder for each late employee, records who has been contacted and when, and now also helps with the next step: an AI-written escalation to the employee's manager, an AI label for what an employee's reply means, and a warning when a deadline lands near a holiday. The job is unchanged: keep reports from being auto-approved without compliance review, and cut down the repetitive individual follow-ups. Requirements, interviews, and sources: [discovery/requirements.md](../discovery/requirements.md).

## Stories and acceptance criteria
Full stories and EARS criteria: [user-stories.md](user-stories.md).
- **S1 (FR-1, FR-2): See who to chase first.** Add open items and see them grouped by employee, most urgent first, with days left and a status label.
- **S2 (FR-3): Write a personal reminder.** One click writes a message listing everything an employee still owes, ready to copy into Teams or a text.
- **S3 (FR-4): Log follow-ups and close items.** Record each contact and its channel, mark items submitted (with Undo), and delete with confirmation.
- **S4 (FR-5): Write an AI escalation message to the manager.** Claude writes a message to the employee's department manager listing their open items and days left; the app warns if the message leaves out an item.
- **S5 (FR-13): Classify an employee's reply with AI.** Paste a reply and get one of five labels (Will submit, Needs help, Disputes charge, Away / later, Unclear) with a one-sentence reason. Details, failure handling, and cost: [ai-feature.md](ai-feature.md).
- **S6 (FR-14): Warn about deadlines near holidays.** An "Upcoming holidays" box, and a warning on any item whose deadline or auto-approval date falls on or up to 3 days after a holiday.

## Screens and flow
One page. Before sign-in it shows a **Sign in / Create an account** form (email and password). After sign-in, top to bottom:
1. **Signed in as …** with **Sign out**.
2. **Upcoming holidays** (S6): the next 3 US public holidays, or a message if they can't be loaded.
3. **Settings** (collapsed): the report due day (editable) and the auto-approval day (shown, locked at 45).
4. **Add an open item** form.
5. **Open items:** one card per employee, most urgent first. Each card has:
   - **Write reminder** (S2), **Write escalation** (S4), **Classify reply** (S5), a channel picker, and **Log follow-up** (S3).
   - The escalation and classify panels open inside the card. The escalation can be edited and copied; the classifier shows its label as a colored chip with the reason.
   - Each item shows its status label, any holiday warning (S6), and Submitted and Delete buttons.
6. **Submitted:** items marked submitted, each with Undo.

## Architecture
Diagram: [architecture/diagram.md](../architecture/diagram.md), Diagram 2 (as built).
- **Next.js on Vercel** serves the page and three server routes. The browser calls only these routes, never an outside API directly:
  - `/api/holidays` calls the Nager.Date public holiday API (no key) and caches a successful answer for a day.
  - `/api/escalation` and `/api/classify` call the Anthropic API (Claude Haiku 5.5). Each one checks the caller's Supabase sign-in **before** calling Claude, so strangers can't spend the API credits.
- **Supabase** provides sign-in (email and password) and the PostgreSQL database. The browser reads and writes the database directly with the Supabase library and the publishable key (`src/lib/db.ts`); Row Level Security (`architecture/policies.sql`) limits each user to their own rows.
- **Secrets:** `ANTHROPIC_API_KEY` exists only on the server (`app/.env.local` locally, Vercel environment variables when deployed), never in the browser or the repo. The Supabase publishable key is in the browser by design; it can do nothing on its own without Row Level Security allowing it.

## Data
Stored in Supabase PostgreSQL. Tables: [architecture/schema.sql](../architecture/schema.sql); access rules: [architecture/policies.sql](../architecture/policies.sql); diagram: [architecture/erd.md](../architecture/erd.md).

| Table | Holds | Key rules |
|---|---|---|
| users | one row per signed-in account, created by a trigger at sign-up | |
| employees | employee code and department, per user | code is initials or an ID only, 1–12 letters, numbers, or dashes (NFR-1) |
| settings | the report due day, per user | due day > 0 and < 45; auto-approval day fixed at 45 |
| expense_items | merchant, amount, charge date, type, submitted date | amount > 0; type is card or reimbursement; submitted date not before the charge date |
| follow_ups | when and by which channel an employee was contacted | channel is Teams, Text, Email, or In person |
| follow_up_items | which open items each follow-up covered | |

Every table has a `user_id`, and Row Level Security lets a user see and change only rows with their own id.

**Calculated, not stored:** days since charge, days left, status, and holiday warnings (rules at the top of [user-stories.md](user-stories.md) and in S6).

**Not stored:** escalation messages, pasted replies, and AI labels. They exist only on screen until the user copies them.

**Sent to Anthropic:** for an escalation, the employee's code, department, and item details; for a classification, only the pasted reply text. No names, emails, or phone numbers (NFR-1).

## Decisions made
- **Stack:** Next.js (TypeScript) with Tailwind on Vercel, Supabase for sign-in and the database, Vitest for tests.
- **The browser talks to Supabase directly** (Option B in the Lab 6 design choice), with Row Level Security as the protection and the same checks repeated in the database (for example, the employee code rule).
- **Outside APIs are called only from server routes,** so keys stay secret, inputs are checked, and the browser gets only what it needs.
- **The tool writes the message; the compliance specialist sends it.** This applies to reminders and to AI escalations.
- **AI output is a suggestion, never an action.** A label never changes an item's status, and an escalation must be read and copied by a person.
- **Claude Haiku 5.5** for both AI features: the cheapest model, and enough for short messages and five labels. Cost is capped at $5/month (NFR-5); the classifier costs about $0.000085 per call.
- **The classifier's answer is forced into one of five labels** (structured outputs plus a Zod schema), so a wrong answer can only be a wrong label, not arbitrary text.
- **AI quality is measured with an eval** (`npm run eval` in `app/`), not by eye: [ai-eval.csv](ai-eval.csv), results in [ai-eval-results.md](ai-eval-results.md).
- **Tests never call real services.** Anthropic and Supabase are mocked in every test, so CI (`.github/workflows/test.yml`) runs on every push and pull request with no secrets. The eval is not run in CI because it costs money.

## Considered and rejected
- **The browser calling Anthropic directly:** the API key would be visible to anyone.
- **Routing all database access through server code** (Option A): more code for each button; Row Level Security already protects the data.
- **Forcing a tool call to get structured classifier output:** the current models reject a forced tool choice; structured outputs do the same job.
- **Letting the AI label change an item's status:** a wrong label would then change data.
- **Sending Teams messages or texts automatically:** still needs IT approval (FR-11).

## Out of scope for v2
- manager view (FR-6)
- CSV import (FR-7)
- employee self-service and phone receipt upload (FR-8, FR-9)
- monthly on-time reporting (FR-10)
- automatic sending (FR-11)
- changing the platform's auto-approval rule (FR-12)
- a way to correct a wrong AI label and save it for the eval

## Open questions
- What is the real submission deadline at this company? 30 is still a placeholder, editable in Settings.
- Do employees respond better to Teams or to text? The riskiest-assumption test should answer this.
- How many days before auto-approval should managers be told (FR-5)? The escalation can be written at any time; there's no rule for when.
- How should the same employee typed two ways be matched (for example "E-1042" and "E1042")?
- How accurate is the classifier on real, messy replies? The eval's 13 cases are mostly clear-cut.
- Should a wrong AI label be saved, so it can become a new eval case?
