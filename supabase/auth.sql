-- Eclipse Stream: accounts and per-user library
-- Run this once in Supabase -> SQL Editor -> New query.
-- Also turn OFF "Confirm email" in Authentication -> Sign In / Providers ->
-- Email, unless you want every new account to click a link in its inbox.

create table if not exists public.user_libraries (
  user_id uuid primary key references auth.users (id) on delete cascade,
  items jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_libraries enable row level security;

-- Each person can read and write only their own row.
drop policy if exists "own library read" on public.user_libraries;
create policy "own library read" on public.user_libraries
  for select using (auth.uid() = user_id);

drop policy if exists "own library insert" on public.user_libraries;
create policy "own library insert" on public.user_libraries
  for insert with check (auth.uid() = user_id);

drop policy if exists "own library update" on public.user_libraries;
create policy "own library update" on public.user_libraries
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
