-- Eclipse Stream: friends by public user ID
-- Run once in Supabase -> SQL Editor -> New query.

create table if not exists public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  handle text unique not null,
  display_name text,
  hours numeric default 0,
  episodes int default 0,
  chapters int default 0,
  completed int default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.friends (
  owner_id uuid not null references auth.users (id) on delete cascade,
  friend_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (owner_id, friend_id)
);

alter table public.profiles enable row level security;
alter table public.friends enable row level security;

-- Any signed-in person can look up a user ID. Nobody can read emails here.
drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles
  for select to authenticated using (true);

drop policy if exists "profiles insert own" on public.profiles;
create policy "profiles insert own" on public.profiles
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- A person sees and changes only their own friend list.
drop policy if exists "friends read own" on public.friends;
create policy "friends read own" on public.friends
  for select to authenticated using (auth.uid() = owner_id);

drop policy if exists "friends add own" on public.friends;
create policy "friends add own" on public.friends
  for insert to authenticated with check (auth.uid() = owner_id);

drop policy if exists "friends remove own" on public.friends;
create policy "friends remove own" on public.friends
  for delete to authenticated using (auth.uid() = owner_id);
