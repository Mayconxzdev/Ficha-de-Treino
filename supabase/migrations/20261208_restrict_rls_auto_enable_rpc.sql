-- Security hardening: event-trigger helper is internal DDL-only.
-- It is not a supported PostgREST RPC. Keep the database owner permission.
-- No tables, policies, user data or triggers are deleted.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
