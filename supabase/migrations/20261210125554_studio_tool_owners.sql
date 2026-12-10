create table public.lifeos_studio_tool_owners (
  single_owner boolean primary key default true check (single_owner),
  owner_id uuid not null unique references auth.users(id) on delete cascade
);
alter table public.lifeos_studio_tool_owners enable row level security;
revoke all on public.lifeos_studio_tool_owners from public, anon, authenticated;
grant select (owner_id) on public.lifeos_studio_tool_owners to authenticated;
create policy studio_tool_owner_read on public.lifeos_studio_tool_owners
  for select to authenticated using (owner_id = (select auth.uid()) and (select auth.jwt()->>'is_anonymous') is distinct from 'true');

alter table public.finance_loans enable row level security;
alter table public.finance_loan_payments enable row level security;
alter table public.coffee_beans enable row level security;
alter table public.coffee_photos enable row level security;

create policy studio_loan_owner_read on public.finance_loans for select to authenticated
  using ((owner_id is null or owner_id = (select auth.uid()))
    and (select exists (select 1 from public.lifeos_studio_tool_owners o where o.owner_id = (select auth.uid()))));
create policy studio_payment_owner_read on public.finance_loan_payments for select to authenticated
  using ((owner_id is null or owner_id = (select auth.uid()))
    and (select exists (select 1 from public.lifeos_studio_tool_owners o where o.owner_id = (select auth.uid()))));
create policy studio_payment_owner_create on public.finance_loan_payments for insert to authenticated
  with check (owner_id = (select auth.uid()) and status = 'paid'
    and (select exists (select 1 from public.lifeos_studio_tool_owners o where o.owner_id = (select auth.uid())))
    and exists (select 1 from public.finance_loans l where l.id = finance_loan_payments.loan_id));
create policy studio_coffee_owner on public.coffee_beans for all to authenticated
  using (owner_id is null and id like 'coffee-chat-%'
    and (select exists (select 1 from public.lifeos_studio_tool_owners o where o.owner_id = (select auth.uid()))))
  with check (owner_id is null and id like 'coffee-chat-%'
    and (select exists (select 1 from public.lifeos_studio_tool_owners o where o.owner_id = (select auth.uid()))));
create policy studio_coffee_photo_owner on public.coffee_photos for all to authenticated
  using ((select exists (select 1 from public.lifeos_studio_tool_owners o where o.owner_id = (select auth.uid())))
    and exists (select 1 from public.coffee_beans b where b.id = coffee_photos.coffee_bean_id))
  with check (mime_type in ('image/jpeg','image/png')
    and (select exists (select 1 from public.lifeos_studio_tool_owners o where o.owner_id = (select auth.uid())))
    and exists (select 1 from public.coffee_beans b where b.id = coffee_photos.coffee_bean_id));

-- The above policies gate the shared authenticated database role. The
-- registered UUID is the only identity that can see or change these rows.
-- Existing anon grants are unchanged; no grants to anon or PUBLIC are added.
grant select (id, name, provider, total_amount, interest_rate, tenure_months, start_date,
  end_date, emi_amount, due_day_of_month, status) on public.finance_loans to authenticated;
grant select (id, loan_id, payment_date, amount, principal_amount, interest_amount, status),
  insert (id, owner_id, loan_id, payment_date, amount, status) on public.finance_loan_payments to authenticated;
grant select, insert, update, delete on public.coffee_beans to authenticated;
grant select (coffee_bean_id, photo_index, mime_type),
  insert (coffee_bean_id, photo_index, mime_type, image_bytes) on public.coffee_photos to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('icons', 'icons', false, 3145728, array['image/png','image/jpeg','image/webp','image/gif','image/x-icon','image/vnd.microsoft.icon'])
on conflict (id) do nothing;
create policy studio_finance_icon_read on storage.objects for select to authenticated
  using (bucket_id = 'icons' and (select exists (select 1 from public.lifeos_studio_tool_owners o where o.owner_id = (select auth.uid()))));
create policy studio_finance_icon_create on storage.objects for insert to authenticated
  with check (bucket_id = 'icons' and (select exists (select 1 from public.lifeos_studio_tool_owners o where o.owner_id = (select auth.uid()))));
