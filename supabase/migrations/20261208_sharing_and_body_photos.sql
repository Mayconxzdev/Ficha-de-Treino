-- Non-destructive upgrade: invitation links, editable coach grants and private body photographs.
-- Existing treino_diary JSON and RLS policies are untouched.
create table if not exists public.training_shares (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[a-f0-9]{64}$'),
  permission text not null check (permission in ('viewer','editor')),
  invited_email text,
  include_sessions boolean not null default true,
  include_measurements boolean not null default false,
  include_photos boolean not null default false,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  constraint training_share_editor_email check (
    (permission = 'viewer' and invited_email is null) or
    (permission = 'editor' and invited_email is not null and length(invited_email) between 3 and 254)
  ),
  constraint training_share_photos_need_measurements check (not include_photos or include_measurements),
  constraint training_share_expiry_limit check (expires_at > created_at and expires_at < created_at + interval '366 days')
);
create index if not exists training_shares_owner_idx on public.training_shares(owner_id,created_at desc);
alter table public.training_shares enable row level security;
revoke all on public.training_shares from public, anon;
grant select, insert, update, delete on public.training_shares to authenticated;
create policy training_shares_owner_select on public.training_shares for select to authenticated
using ((select auth.uid()) = owner_id);
create policy training_shares_owner_insert on public.training_shares for insert to authenticated
with check ((select auth.uid()) = owner_id);
create policy training_shares_owner_update on public.training_shares for update to authenticated
using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy training_shares_owner_delete on public.training_shares for delete to authenticated
using ((select auth.uid()) = owner_id);

-- Private bucket. Objects are stored under {auth.uid()}/{measurement_id}/{uuid}.jpg.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('body-progress-private','body-progress-private',false,4194304,array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
create policy body_progress_own_read on storage.objects for select to authenticated
using (bucket_id='body-progress-private' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy body_progress_own_upload on storage.objects for insert to authenticated
with check (bucket_id='body-progress-private' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy body_progress_own_delete on storage.objects for delete to authenticated
using (bucket_id='body-progress-private' and (storage.foldername(name))[1] = (select auth.uid())::text);