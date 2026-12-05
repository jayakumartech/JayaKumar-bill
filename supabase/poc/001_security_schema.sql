-- JayaKumar Bill — Supabase PoC schema (DRAFT)
-- Review required before execution. Not deployed.
-- Synthetic data only. This is a security PoC, not the production ERP schema.
-- Apply in a disposable Supabase project only after reviewing this file.
--
-- Important:
-- 1) Never expose the service_role key to a client.
-- 2) Run tests as authenticated users, not postgres/service_role.
-- 3) Company/branch membership provisioning is intentionally server-admin only
--    in this first PoC. Do not let clients self-assign owner/admin roles.

begin;

create extension if not exists pgcrypto;

create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 160),
  status text not null default 'pending'
    check (status in ('pending', 'active', 'suspended')),
  created_at timestamptz not null default now()
);

create table if not exists public.company_memberships (
  company_id uuid not null references public.companies(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete restrict,
  role_code text not null
    check (role_code in ('owner', 'admin', 'manager', 'accountant', 'billing_staff', 'stock_manager')),
  status text not null default 'invited'
    check (status in ('invited', 'active', 'suspended', 'revoked')),
  created_at timestamptz not null default now(),
  primary key (company_id, user_id)
);

create table if not exists public.branches (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete restrict,
  branch_code text not null check (length(trim(branch_code)) between 1 and 40),
  name text not null check (length(trim(name)) between 1 and 160),
  status text not null default 'active'
    check (status in ('active', 'inactive')),
  created_at timestamptz not null default now(),
  unique (company_id, branch_code),
  unique (company_id, id)
);

create table if not exists public.branch_memberships (
  company_id uuid not null,
  branch_id uuid not null,
  user_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (company_id, branch_id, user_id),
  foreign key (company_id, branch_id)
    references public.branches(company_id, id) on delete restrict,
  foreign key (company_id, user_id)
    references public.company_memberships(company_id, user_id) on delete restrict
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete restrict,
  sku text not null check (length(trim(sku)) between 1 and 80),
  name text not null check (length(trim(name)) between 1 and 200),
  created_by uuid not null default auth.uid() references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, sku),
  unique (company_id, id)
);

create table if not exists public.audit_events (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete restrict,
  branch_id uuid,
  actor_user_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
  action_code text not null,
  entity_type text not null,
  entity_id uuid,
  outcome text not null check (outcome in ('success', 'denied')),
  request_id text,
  created_at timestamptz not null default now(),
  foreign key (company_id, branch_id)
    references public.branches(company_id, id) on delete restrict
);

create index if not exists idx_memberships_user_status
  on public.company_memberships(user_id, status, company_id);
create index if not exists idx_branch_memberships_user
  on public.branch_memberships(user_id, company_id, branch_id);
create index if not exists idx_products_company
  on public.products(company_id);
create index if not exists idx_audit_company_created
  on public.audit_events(company_id, created_at desc);

-- SECURITY DEFINER helpers avoid recursive membership-table RLS evaluation.
-- Fixed search_path and fully-qualified table names are intentional.
create or replace function public.poc_is_active_member(p_company_id uuid)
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
  );
$$;

create or replace function public.poc_is_company_admin(p_company_id uuid)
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
      and m.role_code in ('owner', 'admin')
  );
$$;

create or replace function public.poc_has_branch_access(p_company_id uuid, p_branch_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.poc_is_active_member(p_company_id)
    and exists (
      select 1
      from public.branches b
      where b.company_id = p_company_id
        and b.id = p_branch_id
        and b.status = 'active'
    )
    and (
      public.poc_is_company_admin(p_company_id)
      or exists (
        select 1
        from public.branch_memberships bm
        where bm.company_id = p_company_id
          and bm.branch_id = p_branch_id
          and bm.user_id = (select auth.uid())
      )
    );
$$;

revoke all on function public.poc_is_active_member(uuid) from public, anon;
revoke all on function public.poc_is_company_admin(uuid) from public, anon;
revoke all on function public.poc_has_branch_access(uuid, uuid) from public, anon;
grant execute on function public.poc_is_active_member(uuid) to authenticated;
grant execute on function public.poc_is_company_admin(uuid) to authenticated;
grant execute on function public.poc_has_branch_access(uuid, uuid) to authenticated;

alter table public.companies enable row level security;
alter table public.company_memberships enable row level security;
alter table public.branches enable row level security;
alter table public.branch_memberships enable row level security;
alter table public.products enable row level security;
alter table public.audit_events enable row level security;

-- Users may read only companies where they hold an active membership.
drop policy if exists companies_select_member on public.companies;
create policy companies_select_member on public.companies
for select to authenticated
using (public.poc_is_active_member(id));

drop policy if exists memberships_select_self_or_admin on public.company_memberships;
create policy memberships_select_self_or_admin on public.company_memberships
for select to authenticated
using (user_id = (select auth.uid()) or public.poc_is_company_admin(company_id));

drop policy if exists branches_select_authorized on public.branches;
create policy branches_select_authorized on public.branches
for select to authenticated
using (public.poc_has_branch_access(company_id, id));

drop policy if exists branch_memberships_select_authorized on public.branch_memberships;
create policy branch_memberships_select_authorized on public.branch_memberships
for select to authenticated
using (
  user_id = (select auth.uid())
  or public.poc_is_company_admin(company_id)
);

drop policy if exists products_select_member on public.products;
create policy products_select_member on public.products
for select to authenticated
using (public.poc_is_active_member(company_id));

drop policy if exists products_insert_member on public.products;
create policy products_insert_member on public.products
for insert to authenticated
with check (
  public.poc_is_active_member(company_id)
  and created_by = (select auth.uid())
);

drop policy if exists products_update_member on public.products;
create policy products_update_member on public.products
for update to authenticated
using (public.poc_is_active_member(company_id))
with check (
  public.poc_is_active_member(company_id)
  and created_by = (select auth.uid())
);

-- No client DELETE policy for products in this PoC.
-- Audit events are read-only for members in this PoC. Inserts are server-only
-- until a trusted audit-writing RPC/API is designed and reviewed.
drop policy if exists audit_events_select_member on public.audit_events;
create policy audit_events_select_member on public.audit_events
for select to authenticated
using (public.poc_is_active_member(company_id));

-- Explicitly grant only the operations covered by the PoC.
revoke all on public.companies, public.company_memberships, public.branches,
  public.branch_memberships, public.products, public.audit_events
from anon, authenticated;

grant select on public.companies, public.company_memberships, public.branches,
  public.branch_memberships, public.audit_events to authenticated;
grant select, insert, update on public.products to authenticated;

commit;

-- Review notes:
-- - Provision companies, memberships, branches, and branch assignments only
--   through trusted server/admin operations in this initial test.
-- - The PoC tests membership and product isolation; it is not a full role
--   permission system.
-- - Verify that the Supabase project API exposes only intended tables/functions.
-- - Run negative tests with separate authenticated user sessions.
-- - Do not consider this production-ready without independent SQL/security review.
