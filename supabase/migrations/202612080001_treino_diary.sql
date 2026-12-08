-- Schema de referência para NOVOS projetos Supabase.
-- O projeto Treino já possui esta tabela; não execute novamente nele sem revisar.
create table if not exists public.treino_diary (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision bigint not null default 1 check (revision > 0),
  diary jsonb not null check (jsonb_typeof(diary) = 'object')
);

alter table public.treino_diary enable row level security;
revoke all on public.treino_diary from anon;
grant select, insert, update on public.treino_diary to authenticated;

do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'treino_diary' and policyname = 'treino_select') then
    create policy treino_select on public.treino_diary for select to authenticated
      using ((select auth.uid()) = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'treino_diary' and policyname = 'treino_insert') then
    create policy treino_insert on public.treino_diary for insert to authenticated
      with check ((select auth.uid()) = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'treino_diary' and policyname = 'treino_update') then
    create policy treino_update on public.treino_diary for update to authenticated
      using ((select auth.uid()) = user_id)
      with check ((select auth.uid()) = user_id);
  end if;
end $$;
