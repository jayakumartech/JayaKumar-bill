-- JayaKumar Bill — PoC role permissions migration
-- Draft only. Apply after 001_security_schema.sql in a disposable test project.
-- This migration implements only the narrow PoC permission subset:
-- product.read, product.create, product.update, branch.read_assigned/all.
-- Manager product writes remain denied until a separate explicit permission is approved.
-- Admin sees all active branches in this PoC; owner also sees all active branches.

begin;

create or replace function public.poc_can_manage_products(p_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.company_memberships m
    join public.companies c on c.id = m.company_id
    where m.company_id = p_company_id
      and m.user_id = (select auth.uid())
      and m.status = 'active'
      and c.status = 'active'
      and m.role_code in ('owner', 'admin', 'stock_manager')
  );
$$;

revoke all on function public.poc_can_manage_products(uuid) from public, anon;
grant execute on function public.poc_can_manage_products(uuid) to authenticated;

-- Prevent changing the tenant or original creator through product UPDATE.
create or replace function public.poc_protect_product_identity()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.company_id is distinct from old.company_id then
    raise exception 'company_id is immutable';
  end if;
  if new.created_by is distinct from old.created_by then
    raise exception 'created_by is immutable';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_poc_protect_product_identity on public.products;
create trigger trg_poc_protect_product_identity
before update on public.products
for each row execute function public.poc_protect_product_identity();

drop policy if exists products_insert_member on public.products;
create policy products_insert_authorized_role on public.products
for insert to authenticated
with check (
  public.poc_can_manage_products(company_id)
  and created_by = (select auth.uid())
);

drop policy if exists products_update_member on public.products;
drop policy if exists products_update_authorized_role on public.products;
create policy products_update_authorized_role on public.products
for update to authenticated
using (public.poc_can_manage_products(company_id))
with check (public.poc_can_manage_products(company_id));

commit;

-- Expected role behavior for this PoC:
-- owner: read/create/update products; all active branches
-- admin: read/create/update products; all active branches
-- manager: read products; assigned branches only; product writes denied
-- accountant: read products; assigned branches only; product writes denied
-- billing_staff: read products; assigned branches only; product writes denied
-- stock_manager: read/create/update products; assigned branches only
--
-- Important: this is still a limited PoC, not the full ERP authorization model.
-- Run tests under authenticated users. SQL editor postgres/service_role bypasses RLS.
-- No migration has been deployed by committing this file.
