-- The tables of Apex. Run this once in the SQL editor of a new Supabase project.

create table public.profiles (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  resume text not null,
  report jsonb not null
);

create table public.job_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  company text not null check (length(company) between 1 and 200),
  position text not null check (length(position) between 1 and 200),
  status text not null check (status in ('applied', 'interviewing', 'rejected', 'accepted')),
  applied_date date not null default current_date,
  notes text not null default '' check (length(notes) <= 5000),
  created_at timestamptz not null default now()
);
create index on public.job_applications (user_id, created_at desc);

-- Everybody reaches only their own rows, and nobody anything without a sign-in.
alter table public.profiles enable row level security;
alter table public.job_applications enable row level security;

create policy "Own profile" on public.profiles for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Own applications" on public.job_applications for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.profiles, public.job_applications from anon;
grant select, insert, update, delete on public.profiles, public.job_applications to authenticated;
