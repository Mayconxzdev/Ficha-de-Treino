-- V19 guard migration: structurally non-destructive; enabling account deletion still requires independent encrypted backups and isolated recovery tests.
-- No data is deleted by running this migration itself.
begin;
create schema if not exists treinoficha_private;
revoke all on schema treinoficha_private from public, anon, authenticated;
grant usage on schema treinoficha_private to authenticated, service_role;

create table if not exists treinoficha_private.account_deletions (
  user_id uuid primary key,
  started_at timestamptz not null default now(),
  completed_at timestamptz
);
alter table treinoficha_private.account_deletions enable row level security;
revoke all on treinoficha_private.account_deletions from public, anon, authenticated, service_role;

-- Keep the guard in a non-exposed schema. The auth-user check also blocks
-- still-unexpired access tokens after Auth has removed the user.
create or replace function treinoficha_private.account_active()
returns boolean language sql stable security definer set search_path = ''
as $$
  select auth.uid() is not null
    and exists(select 1 from auth.users u where u.id = auth.uid())
    and not exists(select 1 from treinoficha_private.account_deletions d where d.user_id = auth.uid());
$$;
revoke all on function treinoficha_private.account_active() from public, anon, authenticated, service_role;
grant execute on function treinoficha_private.account_active() to authenticated;

-- Service-only version for capability-link Edge Functions that bypass RLS.
create or replace function public.treinoficha_account_is_active(p_user_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $active$
 select p_user_id is not null
   and exists(select 1 from auth.users u where u.id=p_user_id)
   and not exists(select 1 from treinoficha_private.account_deletions d where d.user_id=p_user_id);
$active$;
revoke all on function public.treinoficha_account_is_active(uuid) from public,anon,authenticated,service_role;
grant execute on function public.treinoficha_account_is_active(uuid) to service_role;

-- Restrictive policies are ANDed with existing owner-scoped permissive RLS.
drop policy if exists tf_account_active on public.treino_diary;
create policy tf_account_active on public.treino_diary as restrictive for all to authenticated
  using ((select treinoficha_private.account_active())) with check ((select treinoficha_private.account_active()));
drop policy if exists tf_account_active on public.training_shares;
create policy tf_account_active on public.training_shares as restrictive for all to authenticated
  using ((select treinoficha_private.account_active())) with check ((select treinoficha_private.account_active()));
drop policy if exists tf_account_active on public.trainer_plans;
create policy tf_account_active on public.trainer_plans as restrictive for all to authenticated
  using ((select treinoficha_private.account_active())) with check ((select treinoficha_private.account_active()));
drop policy if exists tf_account_active on public.trainer_plan_offers;
create policy tf_account_active on public.trainer_plan_offers as restrictive for all to authenticated
  using ((select treinoficha_private.account_active())) with check ((select treinoficha_private.account_active()));
-- V13 assessment records are coach-owned and must not remain writable while deleting.
drop policy if exists tf_account_active on public.trainer_assessment_requests;
create policy tf_account_active on public.trainer_assessment_requests as restrictive for all to authenticated
  using ((select treinoficha_private.account_active())) with check ((select treinoficha_private.account_active()));
drop policy if exists tf_account_active on storage.objects;
create policy tf_account_active on storage.objects as restrictive for all to authenticated
  using ((select treinoficha_private.account_active())) with check ((select treinoficha_private.account_active()));

-- V19: protect all normalized owner-scoped tables during account deletion.
-- Restrictive policies combine with existing owner RLS: they must never grant access.
do $tf$
declare t text;
begin
  foreach t in array array[
    'user_active_state','workout_sessions','body_measurements',
    'archived_plans','trainer_templates','student_coach_links'
  ] loop
    if to_regclass(format('public.%I', t)) is null then
      raise exception 'V19 normalized table %.% missing: apply normalized delta migration first', 'public', t;
    end if;
    execute format('drop policy if exists tf_account_active on public.%I', t);
    execute format(
      'create policy tf_account_active on public.%I as restrictive for all to authenticated ' ||
      'using ((select treinoficha_private.account_active())) ' ||
      'with check ((select treinoficha_private.account_active()))', t
    );
  end loop;
end
$tf$;

-- The legacy diary and user-auth records remain intact until a fresh authenticated
-- account-delete call is explicitly confirmed. This schema migration deletes no accounts.
-- After an Auth user is physically deleted, any leftover Storage objects require a
-- service_role-only recovery operation: the deleted user's JWT cannot resume cleanup.

-- Only the Edge Function's server credential may call these RPCs. It supplies
-- the subject and session from a VERIFIED JWT, never from a request body.
create or replace function public.treinoficha_begin_account_deletion(p_user_id uuid, p_session_id uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare target_email text;
begin
  if p_user_id is null or p_session_id is null then return false; end if;
  select lower(trim(u.email)) into target_email from auth.users u where u.id=p_user_id;
  if not found or not exists(select 1 from auth.sessions s where s.id=p_session_id and s.user_id=p_user_id) then return false; end if;
  insert into treinoficha_private.account_deletions(user_id) values(p_user_id) on conflict(user_id) do nothing;

  -- Remove the deleting coach's assessments before public capability handlers can submit again.
  -- This is within the same transaction as the tombstone; other coaches are untouched.
  delete from public.trainer_assessment_requests where coach_id=p_user_id;
  -- Revoke capability links immediately, including invitations explicitly addressed
  -- to the deleted account. Other people's workout histories remain untouched.
  delete from public.training_shares where owner_id=p_user_id
    or (target_email is not null and lower(trim(invited_email))=target_email);
  -- An independently owned trainer plan is preserved, but explicit matching
  -- contact data is anonymized (before deleting offers that link to it).
  update public.trainer_plans set student_email=null, student_name='Aluno excluído',
    plan=case when jsonb_typeof(plan)='object' then jsonb_set(plan,'{studentName}',to_jsonb('Aluno excluído'::text),true) else plan end,
    updated_at=now(), revision=revision+1
    where coach_id<>p_user_id and target_email is not null and (
      lower(trim(student_email))=target_email
      or id in (select o.trainer_plan_id from public.trainer_plan_offers o where lower(trim(o.recipient_email))=target_email)
    );
  delete from public.trainer_plan_offers where coach_id=p_user_id
    or (target_email is not null and lower(trim(recipient_email))=target_email);
  return true;
end;
$$;

-- Inventory only; actual deletion of bytes MUST use the Storage API.
create or replace function public.treinoficha_account_deletion_objects(p_user_id uuid)
returns table(bucket_id text,name text) language sql stable security definer set search_path = ''
as $$
 select o.bucket_id,o.name from storage.objects o
 where exists(select 1 from treinoficha_private.account_deletions d where d.user_id=p_user_id and d.completed_at is null)
   and (o.owner_id=p_user_id::text or o.owner=p_user_id
    or (o.bucket_id in ('body-photos','body-progress-private') and split_part(o.name,'/',1)=p_user_id::text))
 order by o.bucket_id,o.name limit 100;
$$;

create or replace function public.treinoficha_finish_account_deletion(p_user_id uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
 if exists(select 1 from auth.users u where u.id=p_user_id)
   or exists(select 1 from storage.objects o where o.owner_id=p_user_id::text or o.owner=p_user_id or (o.bucket_id in ('body-photos','body-progress-private') and split_part(o.name,'/',1)=p_user_id::text)) then return false; end if;
 update treinoficha_private.account_deletions set completed_at=coalesce(completed_at,now()) where user_id=p_user_id;
 return found;
end;
$$;

revoke all on function public.treinoficha_begin_account_deletion(uuid,uuid) from public, anon, authenticated, service_role;
revoke all on function public.treinoficha_account_deletion_objects(uuid) from public, anon, authenticated, service_role;
revoke all on function public.treinoficha_finish_account_deletion(uuid) from public, anon, authenticated, service_role;
grant execute on function public.treinoficha_begin_account_deletion(uuid,uuid) to service_role;
grant execute on function public.treinoficha_account_deletion_objects(uuid) to service_role;
grant execute on function public.treinoficha_finish_account_deletion(uuid) to service_role;
