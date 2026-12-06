# PoC Role Permission Test Plan

**Status:** Test cases prepared; not executed.
**Prerequisite:** Apply `001_security_schema.sql`, provision synthetic Auth users, seed fixtures, then apply `004_role_permissions.sql` in a disposable Supabase project.
**Important:** The SQL editor's postgres/service_role bypasses RLS. Execute each case as the stated Auth user with the authenticated role and that user's JWT subject.

## Expected role matrix

| Role | Product read | Product create | Product update | Branch visibility |
|---|---|---|---|---|
| owner | Allow | Allow | Allow | All active company branches |
| admin | Allow | Allow | Allow | All active company branches |
| manager | Allow | Deny | Deny | Assigned branches only |
| accountant | Allow | Deny | Deny | Assigned branches only |
| billing_staff | Allow | Deny | Deny | Assigned branches only |
| stock_manager | Allow | Allow | Allow | Assigned branches only |

The seed fixture currently creates only Alpha owner, Alpha stock manager and Beta owner. To test all six roles, create separate synthetic Auth users and add their company/branch membership rows using the SQL editor's privileged role. Do not reuse real user accounts.

## Test cases

### RP-01 — Owner permissions
- Sign in as Alpha owner.
- Read Alpha products: allowed.
- Insert a new Alpha product with `created_by = auth.uid()`: allowed.
- Update an Alpha product: allowed.
- Read all active Alpha branches: allowed.

### RP-02 — Admin permissions
- Provision an Alpha admin test user.
- Read/create/update Alpha products: allowed.
- Read all active Alpha branches: allowed.

### RP-03 — Manager restrictions
- Provision an Alpha manager and assign only Alpha Main Branch.
- Read Alpha products: allowed.
- Insert or update an Alpha product: denied.
- Read Alpha Main Branch: allowed.
- Read Alpha Warehouse: denied.

### RP-04 — Accountant restrictions
- Provision an Alpha accountant and assign only Alpha Main Branch.
- Read Alpha products: allowed.
- Insert/update Alpha products: denied.
- Read unassigned Alpha Warehouse: denied.

### RP-05 — Billing staff restrictions
- Provision an Alpha billing_staff user and assign only Alpha Main Branch.
- Read Alpha products: allowed.
- Insert/update Alpha products: denied.
- Read unassigned Alpha Warehouse: denied.

### RP-06 — Stock manager permissions
- Use the seeded Alpha stock_manager.
- Read/create/update Alpha products: allowed.
- Read assigned Alpha Main Branch: allowed.
- Read unassigned Alpha Warehouse: denied.

### RP-07 — Tenant boundary
- Alpha roles must not read or modify Beta products.
- Beta owner must not read or modify Alpha products.
- Changing a submitted company_id must not move a product between tenants.

### RP-08 — Immutable product identity
- As an authorized product manager, attempt to change `company_id`: denied by trigger.
- Attempt to change `created_by`: denied by trigger.
- Normal product name/SKU edits: allowed, subject to uniqueness and validation.

### RP-09 — No destructive client access
- As any authenticated role, attempt product DELETE: permission denied.
- Attempt to insert/update/delete audit events: permission denied under the initial PoC grants/policies.

## Evidence required to mark tests passed

For each test, record:
1. Synthetic Auth user role and assigned branch.
2. Exact SQL statement or API request.
3. Actual result (not expected result).
4. Whether the result matched expectation.
5. Sanitized screenshot/log with tokens and secrets excluded.

## Current limitations

- This migration implements only product read/create/update and branch visibility.
- It does not yet implement the full permissions table, custom roles, financial permissions, invoice cancellation, approvals, export restrictions, or role administration.
- Admin's all-branch visibility is a PoC default; it needs owner confirmation before production policy.
- No Supabase project has been created and no SQL has been executed.
