# Security and Tenant Isolation — JayaKumar Bill

**Status:** Proposed security baseline for review.  
**Branch policy:** `main` only.  
**Scope:** Multi-company, multi-branch SaaS with Android, web, and PWA clients.

## 1. Security principles

1. Treat every client request as untrusted, including requests from the official app.
2. Enforce company and branch access on the server and database, not only in the UI.
3. Deny access by default; grant only the permissions required for a user's assigned role.
4. Keep financial and inventory history auditable. Correct records through reversal or adjustment events instead of silently overwriting history.
5. Never store passwords, OTPs, access tokens, or service-role secrets in source code, app bundles, browser storage, logs, or GitHub.
6. Use HTTPS for all network communication.
7. Separate development, test, and production environments and credentials.

## 2. Identity and membership model

- A person has one global user identity.
- A user can belong to one or more companies through a company-membership record.
- Each membership has a company-scoped role and status.
- Branch assignments are separate from company membership.
- The Owner role can see all branches in their company, subject to explicit policy.
- Other roles are limited to assigned branches and granted permissions.
- Google and phone login methods must be linked to the same identity only after proving control of both methods. Never merge accounts solely because phone numbers or email strings appear similar.
- Require stronger authentication for Owner and Admin accounts. The exact 2FA method and recovery process remain open.

## 3. Request authorization sequence

Every protected API request must:
1. Validate the session/token signature, issuer, audience, expiry, and revocation/session state.
2. Resolve the authenticated user identity.
3. Resolve the active company membership for the requested company.
4. Confirm membership is active and not suspended.
5. Resolve the requested branch and confirm the user may access it.
6. Check the required action permission (view/create/edit/cancel/approve/export/print).
7. Apply tenant and branch filters in the database query or database policy.
8. Record a security/audit event for sensitive actions.

A client-supplied `company_id`, `branch_id`, role, or permission is only a requested scope, never proof of authorization.

## 4. Database isolation

For a PostgreSQL implementation:
- Every tenant-owned business table must carry a non-null `company_id`, directly or through a rigorously enforced parent relationship.
- Branch-scoped records must also carry or derive a validated `branch_id`.
- Use Row Level Security (RLS) policies for tenant and branch access as defense in depth.
- Restrict table grants; RLS does not replace least-privilege grants.
- Test both positive and negative cases: users must access their own authorized rows and must fail to read, modify, or infer another company's rows.
- Background jobs and privileged server operations must validate tenant scope explicitly. Never expose a database service-role key to clients.
- Prefer composite uniqueness and foreign-key constraints that include tenant scope where appropriate, preventing cross-company references.

## 5. Sensitive operations

Require explicit server-side permission checks and audit records for:
- Invoice cancellation, credit notes, returns, and any administrative deletion/archive.
- Payment receipt, allocation, refund, reversal, and reconciliation.
- Stock adjustments, stock transfers, GRN approval, and purchase return.
- Journal posting, period lock/unlock, and opening-balance changes.
- User invitation, role/permission changes, device revocation, and company ownership changes.
- Backup creation, restore, bulk export, and data deletion.

For posted invoices, payments, stock movements, and journal entries, preserve history. Use reversal/correction documents and link them to the original record. Never reuse a posted invoice number.

## 6. Session and device controls

- Store refresh/session credentials using platform-secure storage on Android.
- For web, use secure, HttpOnly, SameSite cookies where the chosen architecture supports them; avoid long-lived bearer tokens in localStorage.
- Provide device/session listing, remote revocation, logout, and login history.
- Rotate sessions after sensitive authentication changes.
- Rate-limit login, OTP request, OTP verification, invitation, and recovery endpoints.
- Do not reveal whether an arbitrary phone number or email is registered in account-recovery responses.
- Add suspicious-login and repeated-failure alerts without exposing secrets in notifications.

## 7. Audit log baseline

Audit records should include:
- Company and branch scope.
- Actor user and session/device reference.
- Action and affected record type/ID.
- Timestamp from the server.
- Request/correlation ID.
- Outcome (success/denied/failure).
- A safe change summary or before/after field diff where appropriate.

Do not log passwords, OTP values, access tokens, full payment credentials, or unnecessary personal data. Audit records should be append-only for normal application roles.

## 8. Backup and recovery

- Managed-provider backups are not the only recovery plan.
- Define independent encrypted backups, retention, access restrictions, and restore testing.
- A backup is not considered reliable until a restore drill succeeds.
- Backups must preserve tenant relationships and financial/audit history.
- Restore operations must be restricted to authorized operators and logged.
- Google Drive export/backup for a company is a separate user-facing feature, not a replacement for database disaster recovery.

## 9. Mandatory security tests before real customer data

- Cross-company read/write denial tests for every tenant-owned resource.
- Cross-branch denial tests for restricted roles.
- Role escalation and revoked-membership tests.
- IDOR tests using guessed/foreign record IDs.
- Replay/idempotency tests for payment and invoice operations.
- Session expiry, logout, remote revocation, and device-change tests.
- RLS tests using actual non-owner application roles, not only database owner credentials.
- Backup restore test and audit-log integrity review.
- Dependency, secret, and build artifact scanning.

## 10. Decisions still open

1. Final authentication provider and secure account-linking flow.
2. Exact 2FA factor, recovery codes, and account recovery policy.
3. Whether tenant isolation uses a shared database/schema with RLS (recommended initial candidate) or a stronger per-tenant deployment boundary.
4. Production operator access and emergency break-glass procedure.
5. Data retention, export, account closure, and deletion policy.
6. Independent backup provider, encryption key ownership, retention, and recovery objectives.

**Release gate:** Do not store real business data until tenant isolation, authorization, session revocation, audit, and backup-restore tests pass.
