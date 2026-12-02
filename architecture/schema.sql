-- Expense Deadline Tracker: database schema (Supabase Postgres)
-- Matches architecture/erd.md.
-- Every table has user_id = the compliance specialist who owns the row.
-- Composite foreign keys on (id, user_id) make sure a child row always has
-- the same owner as its parent (the 2NF/3NF fix listed in erd.md).

-- 1. users: the compliance specialists who use the app
create table users (
  id          uuid primary key default gen_random_uuid(),
  email       text not null unique,
  created_at  timestamptz not null default now()
);

-- 2. employees: people who owe expense reports
create table employees (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references users (id) on delete cascade,
  employee_code  text not null
                 check (employee_code ~ '^[A-Za-z0-9-]{1,12}$'),  -- initials or employee ID, no full names (NFR-1)
  department     text,
  created_at     timestamptz not null default now(),
  unique (user_id, employee_code),  -- stops the same employee being added twice
  unique (id, user_id)              -- lets child tables check the owner matches
);

-- 3. settings: one row per user
create table settings (
  user_id            uuid primary key references users (id) on delete cascade,
  deadline_days      int not null default 30,
  auto_approve_days  int not null default 45 check (auto_approve_days = 45),
  created_at         timestamptz not null default now(),
  check (deadline_days > 0 and deadline_days < auto_approve_days)
);

-- 4. expense_items: one open charge
create table expense_items (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references users (id) on delete cascade,
  employee_id   uuid not null,
  merchant      text not null check (length(trim(merchant)) > 0),
  amount        numeric(10, 2) not null check (amount > 0),
  charge_date   date not null,  -- "not in the future" is checked in the app
  type          text not null check (type in ('card', 'reimbursement')),
  submitted_on  date,           -- null = still open
  created_at    timestamptz not null default now(),
  check (submitted_on is null or submitted_on >= charge_date),
  foreign key (employee_id, user_id)
    references employees (id, user_id) on delete cascade,
  unique (id, user_id)
);

-- 5. follow_ups: one reminder sent to an employee
create table follow_ups (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references users (id) on delete cascade,
  employee_id   uuid not null,
  contacted_at  timestamptz not null default now(),  -- NFR-3
  channel       text not null
                check (channel in ('Teams', 'Text', 'Email', 'In person')),
  created_at    timestamptz not null default now(),
  foreign key (employee_id, user_id)
    references employees (id, user_id) on delete cascade,
  unique (id, user_id)
);

-- 6. follow_up_items: which items each follow-up covered (many to many)
-- Note: checking that every item belongs to the follow-up's employee
-- is left to the app (see erd.md).
create table follow_up_items (
  follow_up_id  uuid not null,
  item_id       uuid not null,
  user_id       uuid not null references users (id) on delete cascade,
  created_at    timestamptz not null default now(),
  primary key (follow_up_id, item_id),
  foreign key (follow_up_id, user_id)
    references follow_ups (id, user_id) on delete cascade,
  foreign key (item_id, user_id)
    references expense_items (id, user_id) on delete cascade
);

-- Indexes on foreign keys (Postgres doesn't create these on its own)
create index on expense_items (employee_id);
create index on follow_ups (employee_id);
create index on follow_up_items (item_id);

-- Row level security, the policies, and the sign-up trigger are in policies.sql,
-- so each signed-in user only sees rows where user_id = auth.uid().
