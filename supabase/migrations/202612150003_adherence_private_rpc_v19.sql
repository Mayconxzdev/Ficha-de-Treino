-- Keep privileged aggregate in a non-exposed schema; public RPC is a security invoker.
-- No user records are changed. Existing RPC contract is preserved.
begin;
create or replace function treinoficha_private.coach_student_adherence(p_student_id uuid)
returns table(last_workout_date text, sessions_last_7d integer, total_completed_sessions integer)
language plpgsql stable security definer set search_path = ''
as $$
declare caller uuid := (select auth.uid());
begin
  if caller is null or p_student_id is null then return; end if;
  if not treinoficha_private.account_active() or not public.treinoficha_account_is_active(p_student_id) then return; end if;
  if not exists (
    select 1 from public.student_coach_links l
    where l.student_id = p_student_id and l.coach_id = caller
      and l.revoked_at is null and l.allow_adherence = true
  ) then return; end if;
  return query
    select max(s.date) filter (where s.status = 'completed'),
      count(*) filter (where s.status = 'completed' and s.date >= to_char((now() at time zone 'America/Sao_Paulo')::date - 6, 'YYYY-MM-DD'))::integer,
      count(*) filter (where s.status = 'completed')::integer
    from public.workout_sessions s
    where s.user_id = p_student_id and s.deleted_at is null;
end;
$$;
revoke all on function treinoficha_private.coach_student_adherence(uuid) from public, anon, authenticated, service_role;
grant execute on function treinoficha_private.coach_student_adherence(uuid) to authenticated, service_role;
create or replace function public.coach_student_adherence(p_student_id uuid)
returns table(last_workout_date text, sessions_last_7d integer, total_completed_sessions integer)
language sql stable security invoker set search_path = ''
as $$ select * from treinoficha_private.coach_student_adherence(p_student_id); $$;
revoke all on function public.coach_student_adherence(uuid) from public, anon, authenticated, service_role;
grant execute on function public.coach_student_adherence(uuid) to authenticated, service_role;
commit;
