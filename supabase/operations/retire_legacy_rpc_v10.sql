-- STAGED ONLY. Do not run until the old site's owner confirms its migration,
-- an encrypted backup has been restored, and legacy traffic/dependencies are checked.
-- This disables the old public entrypoint, preserving its underlying records.
begin;
revoke execute on function public.treino_site_sync(text,text,text,text,jsonb,bigint) from public,anon,authenticated;
commit;
-- Check the exact installed signature before applying. See docs/EXCLUSAO_CONTA_V10.md.
