# Database migration draft

`001_identity_membership_branch.sql` defines provider-neutral PostgreSQL tables for users, external auth identities, companies, branches, company memberships, and branch assignments.

## Important status
- Draft only. No database provider has been selected and this migration has not been applied.
- It does not create an authentication provider, company registration API, approval workflow, or production row-level security policies.
- The app must derive user identity from a verified server-side authentication result, then load active membership and branch assignments from this database.
- Company registration must atomically create the company, owner membership, and first branch. Company activation and ownership transfer must enforce an active owner.
- Admin cannot silently become owner; ownership transfer must be a separately audited operation.
- The composite foreign keys prevent assigning a membership to a branch belonging to a different company.
- Do not expose direct client writes to these tables. Add database grants/RLS only after the hosting/authentication architecture is selected and threat-modelled.

## Required review before applying
1. Select PostgreSQL hosting and backup/recovery policy.
2. Confirm identity provider issuer/subject semantics and secure account-linking flow.
3. Review GSTIN validation and company approval requirements.
4. Add transactional repository operations and integration tests against a real disposable PostgreSQL instance.
5. Add tenant-scoped query enforcement, audit events, retention policy, and least-privilege database roles.
