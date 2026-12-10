-- V18.0.1 security hardening, applied to hosted Supabase as migration 20261210140029.
-- Current Meu Treino uses PostgREST with owner RLS; it does NOT invoke the
-- old shared-secret sync endpoint or the GraphQL API.
-- This changes ONLY executable privileges and an unused extension.
-- No treino_internal.site_diary, auth.users or user record is dropped.

do $$
begin
  if to_regprocedure('public.treino_site_sync(text,text,text,bigint,jsonb)') is not null then
    execute 'revoke execute on function public.treino_site_sync(text,text,text,bigint,jsonb) from public, anon, authenticated';
  end if;
end $$;

-- Neither client nor Edge Functions use /graphql/v1.
-- No normal dependencies existed in production when this was applied.
drop extension if exists pg_graphql;
