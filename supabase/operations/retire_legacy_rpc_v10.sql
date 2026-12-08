-- STAGED ONLY. Do not run until the old site's owner confirms its migration,
-- an encrypted backup has been restored, and legacy traffic/dependencies are checked.
-- This disables the old public entrypoint, preserving its underlying records.
begin;
revoke execute on function public.treino_site_sync(text,text,text,bigint,jsonb) from public,anon,authenticated;
commit;
-- Signature confirmed against pg_proc on 08/12/2026. Verify again before applying. See docs/EXCLUSAO_CONTA_V10.md.
