-- Additive normalized delta-sync schema, coach adherence consent links, template library, and RLS hardening.
-- Existing treino_diary JSONB remains untouched for zero-downtime dual-read / gradual migration.

-- 1. Hardening on existing invitation tables
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'trainer_offers_expiry_limit') then
    alter table public.trainer_plan_offers
      add constraint trainer_offers_expiry_limit
      check (expires_at > created_at and expires_at < created_at + interval '366 days');
  end if;
end $$;

revoke update on public.training_shares from authenticated;
grant update (revoked_at) on public.training_shares to authenticated;
revoke update on public.trainer_plan_offers from authenticated;
grant update (revoked_at) on public.trainer_plan_offers to authenticated;

-- 2. Normalized hot state (active plan + active workout progress)
create table if not exists public.user_active_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  active_split_id text not null default '',
  plan jsonb not null check (jsonb_typeof(plan) = 'object' and pg_column_size(plan) <= 400000),
  progress jsonb not null default '{}'::jsonb check (jsonb_typeof(progress) = 'object' and pg_column_size(progress) <= 400000),
  session_dates jsonb not null default '{}'::jsonb check (jsonb_typeof(session_dates) = 'object'),
  active_session_ids jsonb not null default '{}'::jsonb check (jsonb_typeof(active_session_ids) = 'object'),
  deleted_archive_ids jsonb not null default '[]'::jsonb check (jsonb_typeof(deleted_archive_ids) = 'array'),
  revision bigint not null default 1 check (revision > 0),
  updated_at timestamptz not null default now()
);
alter table public.user_active_state enable row level security;
revoke all on public.user_active_state from public, anon;
grant select, insert, update on public.user_active_state to authenticated;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='user_active_state' and policyname='user_active_state_owner_all') then
    create policy user_active_state_owner_all on public.user_active_state
      for all to authenticated
      using ((select auth.uid()) = user_id)
      with check ((select auth.uid()) = user_id);
  end if;
end $$;

-- 3. Normalized append-only / delta workout sessions
create table if not exists public.workout_sessions (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null check (length(id) between 1 and 140),
  split_id text not null check (length(split_id) <= 140),
  date text not null check (date ~ '^\d{4}-\d{2}-\d{2}$'),
  status text not null check (status in ('in_progress', 'completed')),
  finished_at text not null check (length(finished_at) between 1 and 64),
  payload jsonb not null check (jsonb_typeof(payload) = 'object' and pg_column_size(payload) <= 200000),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);
create index if not exists workout_sessions_user_date on public.workout_sessions(user_id, date desc, finished_at desc) where deleted_at is null;
alter table public.workout_sessions enable row level security;
revoke all on public.workout_sessions from public, anon;
grant select, insert, update, delete on public.workout_sessions to authenticated;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='workout_sessions' and policyname='workout_sessions_owner_all') then
    create policy workout_sessions_owner_all on public.workout_sessions
      for all to authenticated
      using ((select auth.uid()) = user_id)
      with check ((select auth.uid()) = user_id);
  end if;
end $$;

-- 4. Normalized body measurements
create table if not exists public.body_measurements (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null check (length(id) between 1 and 140),
  date text not null check (date ~ '^\d{4}-\d{2}-\d{2}$'),
  payload jsonb not null check (jsonb_typeof(payload) = 'object' and pg_column_size(payload) <= 64000),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);
create index if not exists body_measurements_user_date on public.body_measurements(user_id, date desc) where deleted_at is null;
alter table public.body_measurements enable row level security;
revoke all on public.body_measurements from public, anon;
grant select, insert, update, delete on public.body_measurements to authenticated;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='body_measurements' and policyname='body_measurements_owner_all') then
    create policy body_measurements_owner_all on public.body_measurements
      for all to authenticated
      using ((select auth.uid()) = user_id)
      with check ((select auth.uid()) = user_id);
  end if;
end $$;

-- 5. Normalized archived plans (separating real cycles from edit revisions)
create table if not exists public.archived_plans (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null check (length(id) between 1 and 140),
  archived_at text not null check (length(archived_at) between 1 and 64),
  kind text not null default 'cycle' check (kind in ('cycle', 'revision')),
  payload jsonb not null check (jsonb_typeof(payload) = 'object' and pg_column_size(payload) <= 450000),
  deleted_at timestamptz,
  primary key (user_id, id)
);
create index if not exists archived_plans_user_at on public.archived_plans(user_id, archived_at desc) where deleted_at is null;
alter table public.archived_plans enable row level security;
revoke all on public.archived_plans from public, anon;
grant select, insert, update, delete on public.archived_plans to authenticated;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='archived_plans' and policyname='archived_plans_owner_all') then
    create policy archived_plans_owner_all on public.archived_plans
      for all to authenticated
      using ((select auth.uid()) = user_id)
      with check ((select auth.uid()) = user_id);
  end if;
end $$;

-- 6. Trainer reusable templates (plans or splits separated from student roster)
create table if not exists public.trainer_templates (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references auth.users(id) on delete cascade,
  scope text not null default 'plan' check (scope in ('plan', 'split')),
  title text not null check (length(trim(title)) between 1 and 180),
  payload jsonb not null check (jsonb_typeof(payload) = 'object' and pg_column_size(payload) <= 400000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists trainer_templates_coach_updated on public.trainer_templates(coach_id, updated_at desc);
alter table public.trainer_templates enable row level security;
revoke all on public.trainer_templates from public, anon;
grant select, insert, update, delete on public.trainer_templates to authenticated;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='trainer_templates' and policyname='trainer_templates_owner_all') then
    create policy trainer_templates_owner_all on public.trainer_templates
      for all to authenticated
      using ((select auth.uid()) = coach_id)
      with check ((select auth.uid()) = coach_id);
  end if;
end $$;

-- 7. Consent-based Student <-> Coach adherence links (revocable at any time by student)
create table if not exists public.student_coach_links (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references auth.users(id) on delete cascade,
  coach_id uuid not null references auth.users(id) on delete cascade,
  trainer_plan_id uuid references public.trainer_plans(id) on delete set null,
  allow_adherence boolean not null default true,
  allow_plan_updates boolean not null default false,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint student_coach_distinct check (student_id <> coach_id)
);
create unique index if not exists student_coach_active_uniq on public.student_coach_links(student_id, coach_id) where revoked_at is null;
create index if not exists student_coach_coach_idx on public.student_coach_links(coach_id, updated_at desc) where revoked_at is null;
alter table public.student_coach_links enable row level security;
revoke all on public.student_coach_links from public, anon;
grant select, insert, update on public.student_coach_links to authenticated;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='student_coach_links' and policyname='student_coach_student_manage') then
    create policy student_coach_student_manage on public.student_coach_links
      for all to authenticated
      using ((select auth.uid()) = student_id)
      with check ((select auth.uid()) = student_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='student_coach_links' and policyname='student_coach_coach_read') then
    create policy student_coach_coach_read on public.student_coach_links
      for select to authenticated
      using ((select auth.uid()) = coach_id and revoked_at is null);
  end if;
end $$;

-- Aggregate adherence RPC strictly gated by unrevoked student consent
create or replace function public.coach_student_adherence(p_student_id uuid)
returns table(last_workout_date text, sessions_last_7d integer, total_completed_sessions integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
begin
  if caller is null then return; end if;
  if not exists (
    select 1 from public.student_coach_links l
    where l.student_id = p_student_id
      and l.coach_id = caller
      and l.revoked_at is null
      and l.allow_adherence = true
  ) then
    return;
  end if;
  return query
  select
    max(s.date) filter (where s.status = 'completed'),
    count(*) filter (where s.status = 'completed' and s.date >= to_char((now() at time zone 'America/Sao_Paulo')::date - 6, 'YYYY-MM-DD'))::integer,
    count(*) filter (where s.status = 'completed')::integer
  from public.workout_sessions s
  where s.user_id = p_student_id and s.deleted_at is null;
end;
$$;
revoke all on function public.coach_student_adherence(uuid) from public, anon;
grant execute on function public.coach_student_adherence(uuid) to authenticated;
