# Supabase Backend Setup & Connection Plan

**Status:** Planning document only — no Supabase account or project has been created.
**Repository:** `jayakumartech/JayaKumar-bill`
**Target branch:** `main`
**Provider decision:** Supabase remains the first PoC candidate, not a final production commitment.

## 1. Purpose and safety boundary

This guide describes how to prepare a disposable Supabase project for the JayaKumar Bill security PoC. It is not permission to create a paid resource, deploy production infrastructure, or run SQL against a real business database.

Before creating a project:
- Review the current Supabase pricing, quotas, supported regions, authentication pricing, and terms on the official Supabase site.
- Confirm the project owner, billing responsibility, data region, and recovery plan.
- Use synthetic test data only. Never use real customer, supplier, employee, invoice, bank, or GST data in the PoC.
- Do not put passwords, OTP secrets, service-role keys, database passwords, or OAuth client secrets in GitHub.

Official references:
- Supabase documentation: https://supabase.com/docs
- Supabase project settings: https://supabase.com/dashboard
- Supabase pricing: https://supabase.com/pricing
- Supabase regions: https://supabase.com/docs/guides/platform/regions
- Supabase Auth: https://supabase.com/docs/guides/auth
- Supabase Row Level Security: https://supabase.com/docs/guides/database/postgres/row-level-security

## 2. Project creation checklist (when explicitly approved)

Create a separate disposable PoC project. Do not reuse a production database.

During project creation:
1. Sign in to the Supabase dashboard using an account controlled by the project owner.
2. Create a project with a clear test-only name, for example `jaya-bill-security-poc`.
3. Generate a strong, unique database password and store it in a reputable password manager. Do not send it in chat or commit it to GitHub.
4. Choose a region only after checking the current region list and applicable data-location requirements.
5. Record the selected region and project reference in a private project record, not in a public repository if that would expose operational details.
6. Check the current plan limits and whether the planned Auth methods require a paid plan or external provider.
7. Keep the project private and disposable. Do not import real business data.

### Region selection

The region list and availability can change. Do not assume a particular city or region is currently available.

Selection order:
1. If the business has a legal or contractual data-residency requirement, satisfy that first.
2. Otherwise compare the currently available India region(s), if any, for latency from the expected users.
3. If no suitable India region is available, compare nearby supported regions and document the trade-off.
4. Consider database location carefully: moving an established project to another region may require a migration rather than a simple setting change.
5. Before production, test real Android and web latency from the intended user locations.

The closest region is a performance preference, not proof of legal compliance.

## 3. Authentication preparation

Planned sign-in methods:
- Google OAuth.
- Mobile number OTP.

Important account-linking rule:
- Google and phone sign-in must resolve to one user identity only through a verified, secure account-linking flow.
- Never merge accounts merely because an unverified phone number or email string matches.
- Test duplicate identities, changed phone numbers, OTP retries, expired OTPs, and account recovery.
- Decide the OTP/SMS provider only after comparing current country support, delivery reliability, pricing, abuse protection, and rate limits.

### Google OAuth setup

When ready:
1. Create or select the Google Cloud project controlled by the owner.
2. Configure the OAuth consent screen and authorized domains/redirect URLs according to current Supabase instructions.
3. Create the OAuth client using the exact callback URL shown by the Supabase dashboard.
4. Add the client ID and client secret only to the Supabase Auth provider settings.
5. Test sign-in, sign-out, callback handling, denied consent, and account linking.
6. Keep the OAuth client secret out of Android source code, website bundles, GitHub, screenshots, and chat.

Do not guess callback URLs. Copy the exact URL shown by the actual Supabase project.

### Mobile OTP setup

Before enabling phone OTP:
- Confirm the selected Auth provider supports the intended Indian mobile numbers.
- Confirm SMS delivery, sender/template requirements, pricing, rate limits, and anti-abuse controls.
- Set sensible OTP expiry and resend limits using current provider capabilities.
- Test invalid numbers, wrong OTP, expired OTP, repeated requests, SIM changes, and recovery.
- Never log OTP values.

Phone authentication may require an external SMS provider or paid usage. Verify current terms and pricing before enabling it.

### Two-factor authentication

Product requirement:
- Owner and Admin: mandatory 2FA.
- Other roles: optional 2FA.

Do not assume that enabling phone OTP automatically satisfies the product's 2FA policy. Define and test a separate step-up authentication policy, recovery method, and trusted-device/session behavior before production.

## 4. SQL migration order for the disposable PoC

Run only in a newly created, disposable test project after reviewing each file.

| Order | File | Purpose |
|---|---|---|
| 1 | `supabase/poc/001_security_schema.sql` | Base tables, helper functions, RLS policies |
| 2 | Create the three synthetic Auth users | Required identities for seed data |
| 3 | `supabase/poc/002_seed_synthetic_data.sql` | Two synthetic companies, branches, memberships, and products |
| 4 | `supabase/poc/003_rls_test_queries.sql` | Manual RLS test queries; follow comments and use the intended test role |
| 5 | `supabase/poc/004_role_permissions.sql` | Narrow product write permissions and identity-protection trigger |
| 6 | `docs/POC_ROLE_PERMISSION_TESTS.md` | Execute and record role test cases manually |

### Synthetic Auth users required by the seed script

- `owner-a@example.test`
- `staff-a@example.test`
- `owner-b@example.test`

Create only test identities in the disposable PoC. The seed script expects their actual Auth user UUIDs; follow the SQL file comments and replace placeholders as documented. Do not create these as real customer accounts.

### Important execution precautions

- Review the SQL files before execution.
- Use the Supabase SQL Editor only in the disposable PoC project.
- Never run test queries as `postgres` or `service_role` when the test is intended to verify an authenticated user's RLS restrictions.
- Use the correct test identity and role context for each test.
- Do not treat a query returning rows as proof that every tenant and branch boundary is secure.
- Record pass, fail, blocked, and not-run separately.
- No SQL in this repository has been executed against Supabase yet.

## 5. Secure application connection model

Planned clients:
- Android: Kotlin + Jetpack Compose.
- Website/PWA: responsive web client.
- Local storage: Room on Android; IndexedDB for web/PWA.
- Shared backend: PostgreSQL with server-side authorization and tenant isolation.

Connection rules:
1. Client apps may use the Supabase project URL and publishable/anon client key intended for client use.
2. Every exposed table must have correctly tested RLS policies.
3. Never include the service-role key, database password, OAuth client secret, or other privileged secret in Android APKs, website JavaScript, or public GitHub.
4. Privileged operations must run in a trusted server environment with appropriate authorization.
5. UI hiding is not authorization. Enforce company, branch, role, and permission checks on the server/database.
6. Treat all client-provided company IDs, branch IDs, prices, totals, stock quantities, and role claims as untrusted input.
7. Validate all writes and preserve audit history for sensitive operations.

### Tenant and branch access

- Every company-owned record must be scoped to a company.
- Branch-specific records must also be scoped to an authorized branch.
- Owner access across branches must be enforced by verified membership rules.
- Other roles must be limited to assigned branches and explicit permissions.
- Never rely on a client-supplied role name to grant access.
- Test cross-company reads and writes using separate authenticated test users.

## 6. Offline sync connection

Offline support is a core requirement, not an optional UI feature.

Planned behavior:
- Save permitted offline work to the local database and a durable outbox.
- Assign each queued operation a unique idempotency key.
- Retry safely after connectivity returns.
- The server must detect duplicate retries and avoid duplicate invoices, payments, stock movements, or journal postings.
- Use server-authoritative IDs and invoice numbers for final legal records.
- Do not use last-write-wins for invoices, payments, stock movements, or accounting entries.
- Surface conflicts for review rather than silently overwriting financial or stock data.
- Keep a visible sync status and retry/error history.

The exact API, conflict-resolution rules, and sync cursor design must be implemented and tested before production.

## 7. Secrets and environment configuration

Use separate configuration for development, test, and production.

Allowed in client configuration:
- Supabase project URL.
- Client-safe publishable/anon key, provided RLS is enabled and verified.

Never place in client configuration or source control:
- Service-role key.
- Database password or connection string with privileged credentials.
- OAuth client secret.
- SMS provider secret.
- Backup encryption key.
- Signing keys or private keys.

For local development, use an ignored environment file and a committed example file containing placeholders only. For production, use the hosting/build platform's secret manager or a trusted backend secret store.

If any privileged secret is accidentally committed, revoke/rotate it immediately; deleting the Git file alone is not sufficient.

## 8. Backup and recovery considerations

The product requirement includes Google Drive backup, but that is not a substitute for database disaster recovery.

Before production:
- Define database backup frequency and retention.
- Define point-in-time recovery requirements and verify current plan eligibility.
- Encrypt exported backups and control who can restore them.
- Test restoration into a separate project.
- Define recovery point objective (RPO) and recovery time objective (RTO).
- Keep backup credentials separate from normal client credentials.
- Audit backup creation, access, and restore actions.

Do not promise automatic backups or point-in-time recovery until the selected plan and configuration have been verified.

## 9. Go / no-go checklist

A PoC project may be created only after the owner has confirmed:
- [ ] Project owner and billing responsibility.
- [ ] Disposable test project purpose.
- [ ] Region choice and data-location implications.
- [ ] Current plan limits and any likely costs.
- [ ] Google OAuth configuration ownership.
- [ ] Phone OTP provider and cost.
- [ ] Recovery and backup approach.
- [ ] Synthetic test identities only.

Production must remain blocked until:
- [ ] RLS and role tests pass for all relevant roles.
- [ ] Cross-company and cross-branch access tests pass.
- [ ] Privileged secrets are kept server-side.
- [ ] Account linking and recovery are tested.
- [ ] Offline retry and conflict tests pass.
- [ ] Invoice/payment/stock/accounting idempotency is verified.
- [ ] Backup restore is tested.
- [ ] CA review is completed for accounting and GST behavior.
- [ ] Privacy, security, and operational requirements are reviewed.

## 10. Current project status

| Item | Status |
|---|---|
| Setup guide | This document |
| Supabase provider | First PoC candidate only |
| Supabase account/project | Not created |
| Region | Not selected |
| Google OAuth | Not configured |
| Phone OTP provider | Not selected |
| SQL execution | Not performed |
| Runtime security tests | Not performed |
| Android/web connection | Not implemented |
| Production deployment | Not started |

**Next engineering step:** define the backend environment configuration and API boundary, then implement a minimal connection test only after a disposable test project is explicitly approved.
