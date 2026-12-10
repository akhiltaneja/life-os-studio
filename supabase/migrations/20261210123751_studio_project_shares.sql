create table public.lifeos_studio_project_shares (
  token uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  project_id text not null check (project_id ~ '^[a-zA-Z0-9_-]{1,120}$'),
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object' and octet_length(snapshot::text) <= 1200000),
  duration_seconds integer not null check (duration_seconds in (600, 3600, 86400)),
  created_at timestamptz not null default now()
);

create index studio_project_shares_owner_project_created_idx
  on public.lifeos_studio_project_shares (owner_id, project_id, created_at desc, token desc);

alter table public.lifeos_studio_project_shares enable row level security;
revoke all on public.lifeos_studio_project_shares from public, anon, authenticated;
grant select (snapshot, duration_seconds, created_at) on public.lifeos_studio_project_shares to anon;
grant select, delete on public.lifeos_studio_project_shares to authenticated;
grant insert (project_id, snapshot, duration_seconds) on public.lifeos_studio_project_shares to authenticated;

create policy studio_project_shares_owner on public.lifeos_studio_project_shares
  for all to authenticated
  using (owner_id = (select auth.uid()) and (select auth.jwt()->>'is_anonymous') is distinct from 'true')
  with check (owner_id = (select auth.uid()) and (select auth.jwt()->>'is_anonymous') is distinct from 'true');

-- PostgREST request header identifies exactly one snapshot. No anonymous write
-- or list access, and expiration is enforced even when calling PostgREST directly.
create policy studio_project_shares_view on public.lifeos_studio_project_shares
  for select to anon using (
    token = (select case when supplied ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then supplied::uuid end
             from (select nullif(current_setting('request.headers', true), '')::jsonb->>'x-studio-share-token') as h(supplied))
    and now() < created_at + make_interval(secs => duration_seconds)
  );
