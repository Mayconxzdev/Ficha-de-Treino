-- V14: additive questionnaire values, keeping legacy profiles and consent version.
-- No columns/tables/data removed; profile is only submitted via the reviewed capability endpoint.
alter table public.trainer_assessment_requests drop constraint if exists assessment_response_check;
alter table public.trainer_assessment_requests add constraint assessment_response_check check(
 (submitted_at is null and profile is null and consent_version is null)
 or (
  submitted_at is not null
  and profile is not null
  and consent_version='assessment-v1'
  and jsonb_typeof(profile)='object'
  and octet_length(profile::text)<=1400
  and profile-ARRAY['goal','goals','experience','days','minutes','place','focus','focusGroups','equipment','cardio','adult','screening']='{}'::jsonb
  and profile->>'adult'='yes'
  and profile->>'screening' in ('none','review','unknown')
  and submitted_at<=expires_at
  and revoked_at is null
 ) is true
);
