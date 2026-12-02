# Lab 06: RLS two-account drill

**Test users:** A = a B=B

## Drill 1: RLS on (all tables)

**As A, I created:** _(employee code, merchant, amount)_

| As B, I tried to... fill out a reminder to an employee about a reimbursement| How: Filled out the form | What happened: The form was created |
|---|---|---|
| See A's item | Open items list | |
| Edit A's item | Screens / changing an id in the address bar | |
| Delete A's item | Screens | |

**Result:** _(Could B see, edit, or delete A's item? It should be no to all three.)_
B could not see nor edit A's items in the queue
## Drill 2: RLS off on `B` (temporary)

**How I turned it off:** _(Table Editor toggle, or `alter table ... disable row level security;`)_

| As B, I tried to create a reminder for an employee to complete a reimbursment | What happened the reminder was created |
|---|---|
| See A's rows |No|
| Edit A's rows |No|
| Delete A's rows |No |

**What B could see:**
Only what it created
**RLS turned back on:** ☐ yes,

## What I learned
I learned that the Users were completely separated from each other and nothing changed in terms of operational functionality when I switched users.