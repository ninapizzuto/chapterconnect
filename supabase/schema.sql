-- ChapterConnect database schema
-- Run this once in Supabase > SQL Editor > New query > Run.
-- Then change the officer code at the bottom of this file (or with the UPDATE shown there).

-- ---------- Tables ----------

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  full_name text,
  role text not null default 'member' check (role in ('officer', 'member')),
  created_at timestamptz not null default now()
);

-- Private settings: RLS on and NO policies, so the browser can never read it.
create table if not exists public.app_secrets (
  key text primary key,
  value text not null
);

create table if not exists public.semesters (
  id bigint generated always as identity primary key,
  name text not null unique,                      -- e.g. 'Fall 2026'
  required_hours numeric(6, 2) not null default 0 check (required_hours >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.uploads (
  id bigint generated always as identity primary key,
  semester_id bigint not null references public.semesters (id) on delete cascade,
  file_name text,
  uploaded_by uuid references auth.users (id) on delete set null,
  rows_read int not null default 0,
  rows_added int not null default 0,
  rows_duplicate int not null default 0,
  rows_invalid int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.service_records (
  id bigint generated always as identity primary key,
  semester_id bigint not null references public.semesters (id) on delete cascade,
  email text not null,                            -- always stored lower-case
  member_name text,
  opportunity text,
  service_date date,
  hours numeric(7, 2) not null check (hours > 0),
  row_hash text not null,                         -- fingerprint used to prevent double-counting
  upload_id bigint references public.uploads (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (semester_id, row_hash)
);

create index if not exists service_records_email_idx on public.service_records (email);
create index if not exists service_records_semester_idx on public.service_records (semester_id);

-- ---------- Helpers ----------

create or replace function public.is_officer()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'officer'
  );
$$;

-- Creates a profile for every new auth user. Officer if they typed the right code.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  officer_code text;
begin
  select value into officer_code from public.app_secrets where key = 'officer_code';

  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    lower(new.email),
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    case
      when officer_code is not null
       and new.raw_user_meta_data ->> 'officer_code' = officer_code
      then 'officer'
      else 'member'
    end
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Row Level Security ----------

alter table public.profiles enable row level security;
alter table public.app_secrets enable row level security;
alter table public.semesters enable row level security;
alter table public.uploads enable row level security;
alter table public.service_records enable row level security;

drop policy if exists "profiles: self or officer" on public.profiles;
create policy "profiles: self or officer" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_officer());

drop policy if exists "semesters: anyone logged in can read" on public.semesters;
create policy "semesters: anyone logged in can read" on public.semesters
  for select to authenticated using (true);

drop policy if exists "semesters: officers write" on public.semesters;
create policy "semesters: officers write" on public.semesters
  for all to authenticated
  using (public.is_officer()) with check (public.is_officer());

drop policy if exists "uploads: officers only" on public.uploads;
create policy "uploads: officers only" on public.uploads
  for all to authenticated
  using (public.is_officer()) with check (public.is_officer());

drop policy if exists "records: own or officer" on public.service_records;
create policy "records: own or officer" on public.service_records
  for select to authenticated
  using (email = lower(auth.jwt() ->> 'email') or public.is_officer());

drop policy if exists "records: officers insert" on public.service_records;
create policy "records: officers insert" on public.service_records
  for insert to authenticated with check (public.is_officer());

drop policy if exists "records: officers delete" on public.service_records;
create policy "records: officers delete" on public.service_records
  for delete to authenticated using (public.is_officer());

-- ---------- Grants (explicit, in case the project doesn't add them automatically) ----------

revoke all on public.app_secrets from anon, authenticated;
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.semesters, public.uploads, public.service_records to authenticated;
grant execute on function public.is_officer() to authenticated;

-- ---------- Officer access code ----------
-- CHANGE THIS before sharing the app. To change it later, run:
--   update public.app_secrets set value = 'new-code' where key = 'officer_code';
insert into public.app_secrets (key, value)
values ('officer_code', 'CHANGE-ME-2026')
on conflict (key) do nothing;
