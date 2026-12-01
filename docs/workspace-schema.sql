create table public.lifeos_studio_workspaces (
  owner_id uuid primary key default auth.uid() references auth.users(id),
  revision integer not null check (revision > 0),
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object')
);
alter table public.lifeos_studio_workspaces enable row level security;
revoke all on public.lifeos_studio_workspaces from public, anon, authenticated;
grant select, insert on public.lifeos_studio_workspaces to authenticated;
grant update (revision, snapshot) on public.lifeos_studio_workspaces to authenticated;
create policy studio_read on public.lifeos_studio_workspaces for select to authenticated using (owner_id = (select auth.uid()) and (select auth.jwt()->>'is_anonymous') is distinct from 'true');
create policy studio_create on public.lifeos_studio_workspaces for insert to authenticated with check (owner_id = (select auth.uid()) and (select auth.jwt()->>'is_anonymous') is distinct from 'true');
create policy studio_save on public.lifeos_studio_workspaces for update to authenticated using (owner_id = (select auth.uid()) and (select auth.jwt()->>'is_anonymous') is distinct from 'true') with check (owner_id = (select auth.uid()) and (select auth.jwt()->>'is_anonymous') is distinct from 'true');
