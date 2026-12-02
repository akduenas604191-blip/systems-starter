-- Expense Deadline Tracker: Row Level Security policies (Supabase Postgres)
-- Run after schema.sql.
-- Rule for every table: a signed-in user can select, insert, update, and
-- delete only their own rows, where user_id = auth.uid().
-- (In the users table the owner column is id, because each row IS a user.)
--
-- USING      = which existing rows the user can see / change / delete
-- WITH CHECK = what a new or updated row must look like to be saved
-- (select auth.uid()) is the same as auth.uid(); the select wrapper makes
-- Postgres work it out once per query instead of once per row.


-- Part 1: make sure RLS is on for every table
alter table users           enable row level security;
alter table employees       enable row level security;
alter table settings        enable row level security;
alter table expense_items   enable row level security;
alter table follow_ups      enable row level security;
alter table follow_up_items enable row level security;


-- Part 1b: let signed-in users use the tables at all
-- This project doesn't give the API roles table access by default, so
-- without these grants every query fails with "permission denied" before
-- the policies are even checked. The policies below then limit which rows.
-- The anon role (not signed in) gets nothing.
grant select, insert, update, delete
  on users, employees, settings, expense_items, follow_ups, follow_up_items
  to authenticated, service_role;


-- Part 2: policies

-- users (owner column is id)
create policy "Users can view own user row" on users
  for select to authenticated using ((select auth.uid()) = id);
create policy "Users can insert own user row" on users
  for insert to authenticated with check ((select auth.uid()) = id);
create policy "Users can update own user row" on users
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "Users can delete own user row" on users
  for delete to authenticated using ((select auth.uid()) = id);

-- employees
create policy "Users can view own employees" on employees
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users can insert own employees" on employees
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users can update own employees" on employees
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can delete own employees" on employees
  for delete to authenticated using ((select auth.uid()) = user_id);

-- settings
create policy "Users can view own settings" on settings
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users can insert own settings" on settings
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users can update own settings" on settings
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can delete own settings" on settings
  for delete to authenticated using ((select auth.uid()) = user_id);

-- expense_items
create policy "Users can view own expense items" on expense_items
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users can insert own expense items" on expense_items
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users can update own expense items" on expense_items
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can delete own expense items" on expense_items
  for delete to authenticated using ((select auth.uid()) = user_id);

-- follow_ups
create policy "Users can view own follow-ups" on follow_ups
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users can insert own follow-ups" on follow_ups
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users can update own follow-ups" on follow_ups
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can delete own follow-ups" on follow_ups
  for delete to authenticated using ((select auth.uid()) = user_id);

-- follow_up_items
create policy "Users can view own follow-up items" on follow_up_items
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users can insert own follow-up items" on follow_up_items
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users can update own follow-up items" on follow_up_items
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can delete own follow-up items" on follow_up_items
  for delete to authenticated using ((select auth.uid()) = user_id);


-- Part 3: link sign-in accounts to the users table
-- When someone is added in Authentication -> Users, create their row in
-- public.users (same id as auth.uid()) and a default settings row.
-- Without this, every insert fails, because user_id must point to a row
-- in public.users.
-- Note: test users must not reuse the seed emails (specialist1-5@example.com).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.users (id, email) values (new.id, new.email);
  insert into public.settings (user_id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Only the trigger should run this function, not someone calling the API.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
