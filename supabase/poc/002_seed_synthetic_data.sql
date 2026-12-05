-- JayaKumar Bill — synthetic security PoC fixtures
-- Run ONLY in a disposable Supabase test project after creating these three
-- confirmed test accounts in Authentication > Users:
--   owner-a@example.test
--   staff-a@example.test
--   owner-b@example.test
-- Use synthetic accounts/data only. Never use real customer information.
-- Run as the SQL editor's database admin role. This script is repeatable.

begin;

do $$
declare
  v_owner_a uuid;
  v_staff_a uuid;
  v_owner_b uuid;
begin
  select id into v_owner_a from auth.users where email = 'owner-a@example.test';
  select id into v_staff_a from auth.users where email = 'staff-a@example.test';
  select id into v_owner_b from auth.users where email = 'owner-b@example.test';

  if v_owner_a is null or v_staff_a is null or v_owner_b is null then
    raise exception 'Create the three documented synthetic Auth users before running this fixture script.';
  end if;

  insert into public.companies (id, name, status)
  values
    ('10000000-0000-4000-8000-000000000001', 'PoC Company Alpha', 'active'),
    ('20000000-0000-4000-8000-000000000002', 'PoC Company Beta', 'active')
  on conflict (id) do update set name = excluded.name, status = excluded.status;

  insert into public.company_memberships (company_id, user_id, role_code, status)
  values
    ('10000000-0000-4000-8000-000000000001', v_owner_a, 'owner', 'active'),
    ('10000000-0000-4000-8000-000000000001', v_staff_a, 'stock_manager', 'active'),
    ('20000000-0000-4000-8000-000000000002', v_owner_b, 'owner', 'active')
  on conflict (company_id, user_id) do update
    set role_code = excluded.role_code, status = excluded.status;

  insert into public.branches (id, company_id, branch_code, name, status)
  values
    ('11000000-0000-4000-8000-000000000011', '10000000-0000-4000-8000-000000000001', 'A-MAIN', 'Alpha Main Branch', 'active'),
    ('12000000-0000-4000-8000-000000000012', '10000000-0000-4000-8000-000000000001', 'A-WH', 'Alpha Warehouse', 'active'),
    ('21000000-0000-4000-8000-000000000021', '20000000-0000-4000-8000-000000000002', 'B-MAIN', 'Beta Main Branch', 'active')
  on conflict (id) do update
    set branch_code = excluded.branch_code, name = excluded.name, status = excluded.status;

  insert into public.branch_memberships (company_id, branch_id, user_id)
  values
    ('10000000-0000-4000-8000-000000000001', '11000000-0000-4000-8000-000000000011', v_staff_a)
  on conflict do nothing;

  insert into public.products (id, company_id, sku, name, created_by)
  values
    ('11100000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'ALPHA-001', 'Synthetic Steel Bar', v_owner_a),
    ('22200000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', 'BETA-001', 'Synthetic Cement Bag', v_owner_b)
  on conflict (id) do update
    set sku = excluded.sku, name = excluded.name, created_by = excluded.created_by;

end $$;

commit;
