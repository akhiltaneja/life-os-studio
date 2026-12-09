create table public.lifeos_studio_page_shares (
  page_id uuid primary key,
  owner_id uuid not null default auth.uid(),
  token uuid not null unique default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 160),
  doc jsonb not null check (jsonb_typeof(doc) = 'object' and doc->>'type' is not distinct from 'doc' and octet_length(doc::text) <= 800000),
  source_revision integer not null check (source_revision > 0),
  published_at timestamptz not null default now(),
  foreign key (owner_id, page_id) references public.lifeos_studio_pages(owner_id, id) on delete cascade
);
create index studio_page_shares_owner_idx on public.lifeos_studio_page_shares (owner_id, page_id);
alter table public.lifeos_studio_page_shares enable row level security;
revoke all on public.lifeos_studio_page_shares from public, anon, authenticated;
grant select (title, doc) on public.lifeos_studio_page_shares to anon;
grant select, delete on public.lifeos_studio_page_shares to authenticated;
grant insert (page_id, title, doc, source_revision) on public.lifeos_studio_page_shares to authenticated;
grant update (title, doc, source_revision, published_at) on public.lifeos_studio_page_shares to authenticated;

create policy studio_share_owner on public.lifeos_studio_page_shares
  for all to authenticated
  using (owner_id = (select auth.uid()) and (select auth.jwt()->>'is_anonymous') is distinct from 'true')
  with check (owner_id = (select auth.uid()) and (select auth.jwt()->>'is_anonymous') is distinct from 'true');

-- PostgREST supplies lower-case request headers; missing/invalid tokens match no row.
-- An anonymous reader can select only the published title and document, not ownership or tokens.
create policy studio_share_exact_token on public.lifeos_studio_page_shares
  for select to anon using (
    token = (select case when header ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then header::uuid end
      from (select nullif(current_setting('request.headers', true), '')::jsonb->>'x-studio-share-token' as header) as supplied)
  );

create function public.studio_share_guard() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  perform 1 from public.lifeos_studio_pages
    where id = new.page_id and owner_id = new.owner_id and revision = new.source_revision and not archived
    for share;
  if not found then
    raise exception 'The source page changed, was archived, or is unavailable' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function public.studio_share_guard() from public, anon, authenticated;
create trigger studio_share_guard before insert or update on public.lifeos_studio_page_shares
for each row execute function public.studio_share_guard();

create function public.studio_share_unpublish_archived() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  delete from public.lifeos_studio_page_shares where page_id = new.id and owner_id = new.owner_id;
  return null;
end;
$$;
revoke all on function public.studio_share_unpublish_archived() from public, anon, authenticated;
create trigger studio_share_unpublish_archived after update of archived on public.lifeos_studio_pages
for each row when (new.archived and not old.archived) execute function public.studio_share_unpublish_archived();
