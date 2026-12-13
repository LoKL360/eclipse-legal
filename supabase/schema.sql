-- Eclipse Stream (Supabase build)
-- Run this once in Supabase -> SQL Editor -> New query.

create table if not exists public.libraries (
  code text primary key,
  items jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.library_members (
  code text not null,
  member_id text not null,
  name text,
  hours numeric default 0,
  episodes int default 0,
  chapters int default 0,
  completed int default 0,
  updated_at timestamptz not null default now(),
  primary key (code, member_id)
);

create index if not exists library_members_code_idx on public.library_members (code);

alter table public.libraries enable row level security;
alter table public.library_members enable row level security;

-- A sync code is the only secret. Anyone who has it can read and write that
-- library, which is how sharing works. Do not store private data here.
drop policy if exists "libraries read" on public.libraries;
create policy "libraries read" on public.libraries for select using (true);
drop policy if exists "libraries insert" on public.libraries;
create policy "libraries insert" on public.libraries for insert with check (true);
drop policy if exists "libraries update" on public.libraries;
create policy "libraries update" on public.libraries for update using (true) with check (true);

drop policy if exists "members read" on public.library_members;
create policy "members read" on public.library_members for select using (true);
drop policy if exists "members insert" on public.library_members;
create policy "members insert" on public.library_members for insert with check (true);
drop policy if exists "members update" on public.library_members;
create policy "members update" on public.library_members for update using (true) with check (true);
