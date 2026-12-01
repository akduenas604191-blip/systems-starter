# Entity Relationship Diagram: Expense Deadline Tracker

Every table has a `user_id` that points to the compliance specialist who owns the row. This keeps each user's data separate once the app has sign-in and a real database (Lab 6).

```mermaid
erDiagram
    users ||--o{ employees : "owns"
    users ||--o{ expense_items : "owns"
    users ||--o{ follow_ups : "owns"
    users ||--o{ follow_up_items : "owns"
    users ||--|| settings : "has"
    employees ||--o{ expense_items : "owes"
    employees ||--o{ follow_ups : "is contacted in"
    follow_ups ||--|{ follow_up_items : "covers"
    expense_items ||--o{ follow_up_items : "is included in"

    users {
        uuid id PK "the user_id other tables point to"
        text email UK "compliance specialist's sign-in"
        timestamptz created_at
    }

    employees {
        uuid id PK
        uuid user_id FK "owner"
        text employee_code "initials or employee ID, never a name (NFR-1); unique per user"
        text department "optional"
        timestamptz created_at
    }

    expense_items {
        uuid id PK
        uuid user_id FK "owner"
        uuid employee_id FK
        text merchant "required"
        numeric amount "greater than 0, 2 decimals"
        date charge_date "not in the future"
        text type "card or reimbursement"
        date submitted_on "null = still open"
        timestamptz created_at
    }

    follow_ups {
        uuid id PK
        uuid user_id FK "owner"
        uuid employee_id FK
        timestamptz contacted_at "NFR-3"
        text channel "Teams, Text, Email, In person"
        timestamptz created_at
    }

    follow_up_items {
        uuid follow_up_id PK, FK
        uuid item_id PK, FK
        uuid user_id FK "owner"
        timestamptz created_at
    }

    settings {
        uuid user_id PK, FK "one row per user"
        int deadline_days "default 30, less than 45"
        int auto_approve_days "fixed at 45"
        timestamptz created_at
    }
```

## Relationships

| Relationship | Cardinality | Why |
|---|---|---|
| users → employees, expense_items, follow_ups, follow_up_items | one to many | Each user owns their own rows |
| users → settings | one to one | Each user has one settings row |
| employees → expense_items | one to many | One employee can owe many charges |
| employees → follow_ups | one to many | One employee can be contacted many times |
| follow_ups ↔ expense_items | many to many, via `follow_up_items` | One reminder covers several items, and one item can get several reminders |

**Not stored (calculated):** days since charge, days left, and status. They come from `charge_date`, `submitted_on`, and settings.

## Normal form check

### First normal form (1NF): one value per cell, no repeating groups
**Passes.** The v1 spec kept `followUps` as a list inside each expense item, which breaks 1NF. That list is now its own `follow_ups` table, linked through `follow_up_items`.

### Second normal form (2NF): no column depends on only part of a composite key
**One problem.** `follow_up_items` has a two-column key (`follow_up_id`, `item_id`), but `user_id` depends only on `follow_up_id`. This comes from the rule that every table has a `user_id`.

### Third normal form (3NF): no column depends on another non-key column
**Two problems.**
1. **`user_id` in child tables.** In `expense_items` and `follow_ups`, `user_id` can already be found through `employee_id` → `employees.user_id`. The data could disagree: an item could belong to user A while its employee belongs to user B.
2. **`employee_id` in `follow_ups`.** The employee can already be found through the items the follow-up covers. A follow-up for employee A could include an item that belongs to employee B.

### Other problems (not normal form, but worth fixing)
- **The same employee typed two ways** ("E-1042" and "E1042") would create two employees. Add a unique rule on (`user_id`, `employee_code`) and clean up the code before saving it.
- **`department` is free text.** "Ops" and "Operations" would count as different departments. That matters when the manager view (FR-6) is built; at that point, make a `departments` table.
- **`auto_approve_days` is the same 45 for everyone.** Storing it on every user's row repeats a constant. It could be a constant in code instead.

## Fixes

| Problem | Fix |
|---|---|
| `user_id` could disagree with the parent row (2NF and 3NF) | Keep `user_id` on purpose, so each table can be filtered by owner (row-level security). Make the database enforce it: add `UNIQUE (id, user_id)` on the parent, and use a foreign key on both columns, e.g. `FOREIGN KEY (employee_id, user_id) REFERENCES employees (id, user_id)`. |
| A follow-up's employee could disagree with its items | Check in the app (or a database trigger) that every item in a follow-up belongs to that follow-up's employee. |
| The same employee typed two ways | `UNIQUE (user_id, employee_code)`, and save codes in one format |
