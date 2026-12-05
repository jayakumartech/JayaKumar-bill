# JayaKumar Bill — PoC SQL Review

**Status:** Static review completed; no SQL executed.
**Scope:** Review of `001_security_schema.sql`, `002_seed_synthetic_data.sql`, and `003_rls_test_queries.sql`.
**Environment:** Repository-only review. No Supabase project is connected.

## Findings

### F-01 — Product write permissions are broader than the intended role model
**Severity:** High for production; medium for this isolated PoC.

The current product INSERT policy permits every active company member to create products. The UPDATE policy likewise checks active membership and creator identity, but does not enforce a product-management role. A billing staff member or accountant could therefore create a product if they have the table grant.

**Required change before production:** Introduce a server-side role/permission check for product create/update (for example owner, admin, manager, stock_manager), and test every allowed and denied role. Do not rely on hiding UI controls.

### F-02 — Product UPDATE policy is creator-bound, not role-bound
**Severity:** Medium.

The UPDATE check requires `created_by = auth.uid()`. This prevents a different authorized stock manager from updating an existing product, even if the business role should allow it. It is not a substitute for role authorization.

**Required change:** Decide whether product master data is editable by all authorized inventory roles or only its creator; implement this as an explicit permission rule. Keep company_id immutable through a safe policy/trigger or trusted update function.

### F-03 — Membership provisioning is deliberately server-only
**Severity:** Informational / expected PoC limitation.

Authenticated users have no write grants on companies, company_memberships, branches, or branch_memberships. This prevents self-promotion in the PoC, but means registration, invitations, branch creation, and staff assignment are not implemented.

**Required change before onboarding:** Design trusted server-side provisioning/RPC with authorization, approval workflow, and audit events. Never grant clients unrestricted membership writes.

### F-04 — Test queries are instructions, not an automated test suite
**Severity:** Medium.

The test file documents expected outcomes, but the SQL blocks are comments and require manual setup of three synthetic Auth users and their UUIDs. No test has been run.

**Required change:** Convert checks into repeatable automated tests (for example pgTAP or a controlled SQL harness) in a disposable project. Capture actual results before marking any security test as passed.

### F-05 — Test fixture prerequisites need explicit setup
**Severity:** Low.

The seed script expects three Auth users with exact test emails to exist first. It raises an exception if any are missing. This is intentional and avoids silently inventing auth identities, but the setup steps must be followed exactly.

### F-06 — Audit event writes are server-only in this PoC
**Severity:** Informational / expected PoC limitation.

Authenticated clients can read their company's audit events but cannot insert or modify them. A trusted audit-writing service/RPC is not included yet. This avoids allowing clients to forge audit records, but means the PoC does not yet demonstrate end-to-end audit capture.

## Static review summary

- Tenant membership checks are centralized in narrowly scoped helper functions.
- Helper functions use SECURITY DEFINER with an empty search_path and schema-qualified object references.
- RLS is enabled on all six PoC tables.
- Client table grants are restricted; membership and branch provisioning are not exposed to clients.
- No client DELETE policy exists for products.
- No test has been executed, and this review does not prove runtime security.

## Gate before running the PoC

1. Review and resolve F-01 and F-02 in the SQL design.
2. Create only synthetic Auth users in a disposable Supabase project.
3. Apply the schema, seed data, and test harness in order.
4. Run tests using authenticated/anon roles—not postgres or service_role.
5. Record actual outputs; do not label a test passed based on expected results alone.
6. Obtain an independent security review before production use.

## Explicit non-claims

This review does not certify Supabase configuration, SQL runtime behavior, GST/accounting correctness, or production readiness. No project was created, no SQL was deployed, and no customer data was used.
