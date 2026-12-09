-- Coach-owned, one-time assessment requests. Capability hash is not exposed in client SELECT.
create table public.trainer_assessment_requests (
 id uuid primary key default gen_random_uuid(),
 coach_id uuid not null references auth.users(id) on delete cascade,
 student_name text not null check(length(trim(student_name)) between 1 and 140),
 token_hash text not null unique check(token_hash ~ '^[a-f0-9]{64}$'),
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default (now()+interval '7 days'),
 revoked_at timestamptz,
 submitted_at timestamptz,
 profile jsonb,
 consent_version text,
 constraint assessment_expiry_check check(expires_at>created_at and expires_at<=created_at+interval '7 days'),
 constraint assessment_response_check check(
 (submitted_at is null and profile is null and consent_version is null)
 or ((submitted_at is not null and profile is not null and consent_version='assessment-v1' and jsonb_typeof(profile)='object' and octet_length(profile::text)<=1000 and profile-ARRAY['goal','experience','days','minutes','place','focus','adult','screening']='{}'::jsonb and profile->>'adult'='yes' and profile->>'screening' in ('none','review','unknown') and submitted_at<=expires_at and revoked_at is null) is true)
 )
);
create index trainer_assessments_coach_created on public.trainer_assessment_requests(coach_id,created_at desc);
alter table public.trainer_assessment_requests enable row level security;
revoke all on public.trainer_assessment_requests from public,anon,authenticated;
grant select (id,coach_id,student_name,expires_at,created_at,revoked_at,submitted_at,profile,consent_version) on public.trainer_assessment_requests to authenticated;
grant insert (coach_id,student_name,token_hash) on public.trainer_assessment_requests to authenticated;
grant update (revoked_at) on public.trainer_assessment_requests to authenticated;
grant delete on public.trainer_assessment_requests to authenticated;
grant all on public.trainer_assessment_requests to service_role;
create policy assessment_owner_select on public.trainer_assessment_requests for select to authenticated using (coach_id=(select auth.uid()));
create policy assessment_owner_insert on public.trainer_assessment_requests for insert to authenticated with check (coach_id=(select auth.uid()));
create policy assessment_owner_revoke on public.trainer_assessment_requests for update to authenticated using (coach_id=(select auth.uid()) and revoked_at is null and submitted_at is null) with check (coach_id=(select auth.uid()) and revoked_at is not null and submitted_at is null);
create policy assessment_owner_delete on public.trainer_assessment_requests for delete to authenticated using (coach_id=(select auth.uid()));
