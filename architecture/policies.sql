-- Expense Deadline Tracker: row level security (Supabase Postgres)
-- Copied from the live database so the repo matches it. Run after schema.sql.
--
-- Row level security (RLS) means every query is checked against these rules, even ones sent
-- from the browser with the publishable key. Each signed-in user can see and change only rows
-- whose user_id is their own id (auth.uid()). Signed-out visitors get nothing.

-- 1. Turn on RLS for every table
alter table users            enable row level security;
alter table employees        enable row level security;
alter table settings         enable row level security;
alter table expense_items    enable row level security;
alter table follow_ups       enable row level security;
alter table follow_up_items  enable row level security;

-- 2. users: the row's id is the user's own id
create policy "Users can view own user row" on users
  for select to authenticated using ((select auth.uid()) = id);
create policy "Users can insert own user row" on users
  for insert to authenticated with check ((select auth.uid()) = id);
create policy "Users can update own user row" on users
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "Users can delete own user row" on users
  for delete to authenticated using ((select auth.uid()) = id);

-- 3. employees
create policy "Users can view own employees" on employees
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users can insert own employees" on employees
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users can update own employees" on employees
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can delete own employees" on employees
  for delete to authenticated using ((select auth.uid()) = user_id);

-- 4. settings
create policy "Users can view own settings" on settings
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users can insert own settings" on settings
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users can update own settings" on settings
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can delete own settings" on settings
  for delete to authenticated using ((select auth.uid()) = user_id);

-- 5. expense_items
create policy "Users can view own expense items" on expense_items
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users can insert own expense items" on expense_items
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users can update own expense items" on expense_items
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can delete own expense items" on expense_items
  for delete to authenticated using ((select auth.uid()) = user_id);

-- 6. follow_ups
create policy "Users can view own follow-ups" on follow_ups
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users can insert own follow-ups" on follow_ups
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users can update own follow-ups" on follow_ups
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can delete own follow-ups" on follow_ups
  for delete to authenticated using ((select auth.uid()) = user_id);

-- 7. follow_up_items
create policy "Users can view own follow-up items" on follow_up_items
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users can insert own follow-up items" on follow_up_items
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users can update own follow-up items" on follow_up_items
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can delete own follow-up items" on follow_up_items
  for delete to authenticated using ((select auth.uid()) = user_id);

-- 8. On sign-up, add the new user's users row and settings row.
-- security definer lets this run with the owner's rights, because the new user isn't signed
-- in yet when Supabase Auth creates them. search_path = '' stops it using look-alike tables.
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
