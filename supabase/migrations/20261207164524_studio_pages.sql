create table public.lifeos_studio_pages (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id),
  parent_id uuid,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  doc jsonb not null default '{"type":"doc","content":[{"type":"paragraph"}]}'::jsonb
    check (jsonb_typeof(doc) = 'object' and doc->>'type' is not distinct from 'doc' and octet_length(doc::text) <= 800000),
  revision integer not null default 1 check (revision > 0),
  pinned boolean not null default false,
  archived boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (owner_id, id),
  foreign key (owner_id, parent_id) references public.lifeos_studio_pages(owner_id, id),
  check (id is distinct from parent_id)
);
create index studio_pages_owner_parent_idx on public.lifeos_studio_pages (owner_id, parent_id);
alter table public.lifeos_studio_pages enable row level security;
revoke all on public.lifeos_studio_pages from public, anon, authenticated;
grant select on public.lifeos_studio_pages to authenticated;
grant insert (parent_id, title) on public.lifeos_studio_pages to authenticated;
grant update (title, doc, revision, pinned, archived, updated_at) on public.lifeos_studio_pages to authenticated;

create policy studio_page_read on public.lifeos_studio_pages for select to authenticated
  using (owner_id = (select auth.uid()) and (select auth.jwt()->>'is_anonymous') is distinct from 'true');
create policy studio_page_create on public.lifeos_studio_pages for insert to authenticated
  with check (owner_id = (select auth.uid()) and (select auth.jwt()->>'is_anonymous') is distinct from 'true');
create policy studio_page_save on public.lifeos_studio_pages for update to authenticated
  using (owner_id = (select auth.uid()) and (select auth.jwt()->>'is_anonymous') is distinct from 'true')
  with check (owner_id = (select auth.uid()) and (select auth.jwt()->>'is_anonymous') is distinct from 'true');

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('studio-page-files', 'studio-page-files', false, 15728640, array[
  'image/jpeg','image/png','image/webp','image/gif','application/pdf','text/plain','text/csv',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'audio/mpeg','audio/mp4','audio/wav','video/mp4','video/webm'
]);
create policy studio_page_file_read on storage.objects for select to authenticated
  using (
    bucket_id = 'studio-page-files'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select auth.jwt()->>'is_anonymous') is distinct from 'true'
  );
create policy studio_page_file_create on storage.objects for insert to authenticated
  with check (
    bucket_id = 'studio-page-files'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select auth.jwt()->>'is_anonymous') is distinct from 'true'
    and exists (
      select 1 from public.lifeos_studio_pages
      where owner_id = (select auth.uid())
        and id::text = (storage.foldername(name))[2] and not archived
    )
  );
