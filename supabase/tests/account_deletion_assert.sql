\set ON_ERROR_STOP on
do $$ begin
 if has_function_privilege('anon','public.treinoficha_begin_account_deletion(uuid,uuid)','execute') or has_function_privilege('authenticated','public.treinoficha_begin_account_deletion(uuid,uuid)','execute') then raise exception 'public deletion RPC'; end if;
 if has_function_privilege('authenticated','public.treinoficha_account_deletion_objects(uuid)','execute') then raise exception 'public inventory RPC'; end if;
end $$;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
do $$begin
 if (select count(*) from treino_diary)<>1 or (select count(*) from storage.objects)<>2 then raise exception 'owner isolation';end if;
end$$;
reset role;
set role service_role;
do $$ begin
 if public.treinoficha_begin_account_deletion('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000012') then raise exception 'wrong session accepted';end if;
 if not public.treinoficha_begin_account_deletion('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000011') then raise exception 'valid request rejected';end if;
 if public.treinoficha_account_is_active('00000000-0000-4000-8000-000000000001') or not public.treinoficha_account_is_active('00000000-0000-4000-8000-000000000002') then raise exception 'capability active-account gate';end if;
 if (select count(*) from public.treinoficha_account_deletion_objects('00000000-0000-4000-8000-000000000001'))<>2 then raise exception 'inventory not scoped';end if;
 if public.treinoficha_finish_account_deletion('00000000-0000-4000-8000-000000000001') then raise exception 'premature completion';end if;
end $$;
reset role;
set role authenticated;
do $$begin
 if (select count(*) from treino_diary)<>0 or (select count(*) from storage.objects)<>0 or (select count(id) from trainer_assessment_requests)<>0 then raise exception 'deleted account still reads';end if;
 begin
  insert into trainer_assessment_requests(coach_id,student_name,token_hash) values(auth.uid(),'QA late',repeat('c',64));
  raise exception 'deleted account still creates assessment';
 exception when insufficient_privilege then null;end;
 begin
  insert into storage.objects values(4,'body-progress-private','00000000-0000-4000-8000-000000000001/late.jpg',null,null);
  raise exception 'deleted account still writes';
 exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',false);
do $$begin
 if (select count(*) from treino_diary)<>1 or (select count(*) from storage.objects)<>1 or (select count(id) from trainer_assessment_requests)<>1 then raise exception 'other account affected';end if;
 if (select count(*) from training_shares)<>1 or (select count(*) from trainer_plan_offers)<>1 then raise exception 'invites not revoked correctly';end if;
 if (select count(*) from trainer_plans where student_email is null and student_name='Aluno excluído' and plan->>'studentName'='Aluno excluído')<>1 then raise exception 'explicit student identity not anonymized';end if;
end$$;
reset role;
do $$begin
 if exists(select 1 from trainer_assessment_requests where coach_id='00000000-0000-4000-8000-000000000001') then raise exception 'deleted coach capability not revoked';end if;
end$$;
-- Simulate removal via Storage API in this disposable fixture only.
delete from storage.objects where id in(1,2);
delete from auth.users where id='00000000-0000-4000-8000-000000000001';
set role service_role;
do $$begin
 if not public.treinoficha_finish_account_deletion('00000000-0000-4000-8000-000000000001') then raise exception 'cleanup not confirmed';end if;
end$$;
reset role;
do $$begin
 if (select count(*) from auth.users)<>1 or (select count(*) from treino_diary)<>1 or (select count(*) from trainer_plans)<>1 or (select count(*) from storage.objects)<>1 then raise exception 'cascade or account isolation failed';end if;
end$$;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
do $$begin
 begin
  insert into storage.objects values(5,'body-progress-private','00000000-0000-4000-8000-000000000001/stale.jpg',null,null);
  raise exception 'stale JWT can write';
 exception when insufficient_privilege then null;end;
end$$;
reset role;
select 'PASS: deletion authorization, RLS, isolation, invitations, inventory, cascade and stale JWT' as result;
