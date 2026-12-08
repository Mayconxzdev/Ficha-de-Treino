-- Trainer workspace: separate from private student diaries. No data copied across accounts without consent.
create table if not exists public.trainer_plans (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references auth.users(id) on delete cascade,
  student_name text not null check(length(trim(student_name)) between 1 and 140),
  student_email text,
  plan jsonb not null check(jsonb_typeof(plan)='object' and pg_column_size(plan)<=400000),
  revision bigint not null default 1 check(revision>0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint trainer_plans_email_limit check(student_email is null or length(student_email)<=254)
);
create index if not exists trainer_plans_coach_updated on public.trainer_plans(coach_id,updated_at desc);
alter table public.trainer_plans enable row level security;
revoke all on public.trainer_plans from anon;
grant select,insert,update,delete on public.trainer_plans to authenticated;
create policy trainer_plans_select on public.trainer_plans for select to authenticated using (coach_id=(select auth.uid()));
create policy trainer_plans_insert on public.trainer_plans for insert to authenticated with check (coach_id=(select auth.uid()));
create policy trainer_plans_update on public.trainer_plans for update to authenticated using(coach_id=(select auth.uid())) with check(coach_id=(select auth.uid()));
create policy trainer_plans_delete on public.trainer_plans for delete to authenticated using(coach_id=(select auth.uid()));

create table if not exists public.trainer_plan_offers (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references auth.users(id) on delete cascade,
  trainer_plan_id uuid not null references public.trainer_plans(id) on delete cascade,
  token_hash text not null unique check(token_hash ~ '^[a-f0-9]{64}$'),
  recipient_email text,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  constraint trainer_offers_email_limit check(recipient_email is null or length(recipient_email)<=254)
);
create index if not exists trainer_offers_coach_created on public.trainer_plan_offers(coach_id,created_at desc);
create index if not exists trainer_offers_plan on public.trainer_plan_offers(trainer_plan_id);
alter table public.trainer_plan_offers enable row level security;
revoke all on public.trainer_plan_offers from anon;
grant select,insert,update,delete on public.trainer_plan_offers to authenticated;
create policy trainer_offers_select on public.trainer_plan_offers for select to authenticated using(coach_id=(select auth.uid()));
create policy trainer_offers_insert on public.trainer_plan_offers for insert to authenticated with check(coach_id=(select auth.uid()) and exists(select 1 from public.trainer_plans p where p.id=trainer_plan_id and p.coach_id=(select auth.uid())));
create policy trainer_offers_update on public.trainer_plan_offers for update to authenticated using(coach_id=(select auth.uid())) with check(coach_id=(select auth.uid()) and exists(select 1 from public.trainer_plans p where p.id=trainer_plan_id and p.coach_id=(select auth.uid())));
create policy trainer_offers_delete on public.trainer_plan_offers for delete to authenticated using(coach_id=(select auth.uid()));