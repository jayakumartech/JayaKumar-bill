# Supabase PoC Database Schema and RLS Blueprint — JayaKumar Bill

**Status:** Design document only; not executable SQL and not deployed.  
**Branch policy:** `main` only.  
**Data policy:** Synthetic test data only.  
**Provider status:** Supabase is a PoC candidate, not an approved production provider.

## 1. Scope

This is the minimum schema for testing:
- Company and branch separation.
- User membership and branch assignment.
- Product ownership by company.
- Server-side authorization and database Row Level Security.
- Audit events.

It is not the complete JayaKumar Bill ERP schema. Sales, purchases, invoices, payments, inventory ledger, and accounting tables are deliberately excluded from this first security slice.

## 2. Proposed tables

### companies
- `id`: UUID primary key.
- `name`: required display name.
- `status`: pending, active, suspended.
- `created_at`: server timestamp.

### company_memberships
- `company_id`: foreign key to companies.
- `user_id`: authenticated identity UUID.
- `role_code`: owner, admin, manager, accountant, billing_staff, stock_manager, custom.
- `status`: invited, active, suspended, revoked.
- Primary key: (`company_id`, `user_id`).

### branches
- `id`: UUID primary key.
- `company_id`: required foreign key to companies.
- `branch_code`: company-unique code.
- `name`: required display name.
- `status`: active, inactive.
- Unique: (`company_id`, `branch_code`).
- Composite unique: (`company_id`, `id`) for tenant-scoped references.

### branch_memberships
- `company_id`, `branch_id`, `user_id`.
- Composite foreign keys ensure branch belongs to the same company.
- Primary key: (`company_id`, `branch_id`, `user_id`).

### products
- `id`: UUID primary key.
- `company_id`: required tenant foreign key.
- `sku`: required company-unique code.
- `name`: required product name.
- `created_by`: server-derived actor identity.
- `created_at`, `updated_at`: server timestamps.
- Unique: (`company_id`, `sku`).
- Composite unique: (`company_id`, `id`).

### audit_events
- `id`: UUID primary key.
- `company_id`: tenant scope.
- `branch_id`: optional branch scope.
- `actor_user_id`: authenticated actor.
- `action_code`, `entity_type`, `entity_id`.
- `outcome`: success or denied.
- `request_id`: correlation ID.
- `created_at`: server timestamp.
- Normal client roles must not update or delete audit events.

## 3. Access policy model

- Enable RLS on every tenant-owned table.
- Revoke broad anonymous access and grant only required operations to authenticated application roles.
- A user may access a company row only with an active membership.
- A user may access a branch only if they are an active member of its company and either:
  - their company role is owner/admin with all-branch access, or
  - they have an active branch membership for that branch.
- Product rows are company-scoped in this first PoC. Branch stock must not be stored in the product master.
- Audit events are readable only by authorized company roles and are append-only for normal app users.
- All writes must derive actor identity from the verified session; never trust a client-provided `created_by` or `actor_user_id`.

## 4. Important Supabase implementation cautions

1. Use the authenticated application role for tests. Testing as a database owner or service role can bypass RLS and produce false confidence.
2. Never include the Supabase service-role key in Android, web, PWA, or committed source.
3. Prefer security-definer helper functions only when necessary; fix their search path, revoke unintended execution grants, and review their logic carefully.
4. Avoid recursive RLS policies that query the same protected membership table without a safe design. Use reviewed helper functions or a carefully tested policy structure.
5. Add indexes for columns used in RLS predicates, especially membership lookup keys.
6. RLS does not replace foreign keys, unique constraints, API validation, or least-privilege grants.
7. Test both allowed and denied reads, inserts, updates, and deletes.
8. Return generic not-found/denied behavior for foreign tenant IDs so record existence is not leaked.

## 5. Required test matrix

| Test | Identity | Request | Expected |
|---|---|---|---|
| SEC-01 | Company A Owner | Read Company A product | Allow |
| SEC-02 | Company A Owner | Read Company B product | Deny |
| SEC-03 | Company B Owner | Read Company B product | Allow |
| SEC-04 | Company A Staff, Branch A1 only | Read Branch A1 data | Allow |
| SEC-05 | Company A Staff, Branch A1 only | Read Branch A2 data | Deny |
| SEC-06 | Revoked member | Read former company product | Deny |
| SEC-07 | Anonymous user | Read any private company product | Deny |
| SEC-08 | Company A user | Insert product with Company B company_id | Deny |
| SEC-09 | Company A user | Change company_id of existing product to Company B | Deny |
| SEC-10 | Normal authenticated user | Update/delete audit event | Deny |

## 6. What is not decided

- Whether company registration requires manual approval.
- Exact Owner/Admin permission matrix and role customization model.
- Whether a single user can switch among multiple companies in one session.
- Whether owner/admin all-branch access can be narrowed by explicit policy.
- Final auth provider, database region, backup plan, and production isolation model.
- Exact SQL functions and RLS policies after provider and schema review.

## 7. Release gate

Do not create a real Supabase project or deploy SQL until the schema and RLS design are reviewed. Do not use real business records. The PoC is acceptable only after all negative cross-company and cross-branch tests pass using non-privileged authenticated sessions.

## 8. Official references

- Supabase Row Level Security: https://supabase.com/docs/guides/database/postgres/row-level-security
- Supabase database security: https://supabase.com/docs/guides/database/secure-data
- Supabase Auth user management: https://supabase.com/docs/guides/auth
