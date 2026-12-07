# Backend Environment Configuration & API Boundary Plan

**Status:** Design document only. No backend project, credentials, API server, or deployment has been created.
**Repository:** `jayakumartech/JayaKumar-bill`
**Branch:** `main`
**Backend candidate:** Supabase for the disposable PoC only; provider choice remains open.

## 1. Objective

Define a safe configuration and API boundary for Android, Website/PWA, and the shared backend.

The clients must share business rules and authoritative data. They must not receive privileged database credentials or decide access rights locally.

## 2. Environments

Keep three isolated environments:

| Environment | Purpose | Data |
|---|---|---|
| Development | Local feature development | Synthetic developer data |
| Test / PoC | Integration, RLS, role, and sync tests | Synthetic test data only |
| Production | Real business operations after approval | Real business data |

Rules:
- Never point development builds at production by default.
- Use separate backend projects and credentials per environment.
- Never copy production customer or financial data into development or PoC.
- Mark builds visibly as Development, Test, or Production.
- Production configuration must not be committed to GitHub.
- Do not create the production environment until security, backup, cost, and operational reviews are complete.

## 3. Client-safe configuration

The Android and web clients may need:
- Backend base URL / Supabase project URL.
- Public client key intended for browser/mobile use.
- API version.
- Non-secret feature flags.

These values are not authorization credentials. RLS and server-side checks must still protect every operation.

Never bundle or commit:
- Supabase service-role key.
- Database password or privileged connection string.
- OAuth client secret.
- SMS/OTP provider secret.
- Google Drive refresh token or backup encryption key.
- Private signing keys.
- Any administrative API token.

A public client key can be extracted from an APK or website bundle. Treat it as public.

## 4. Configuration file conventions

Recommended repository structure when application code is introduced:

```text
config/
  environments/
    development.example.json
    test.example.json
    production.example.json
docs/
  BACKEND_ENVIRONMENT_API_BOUNDARY.md
android/
web/
server/
```

The example files must contain placeholders only. Actual local environment files must be excluded through `.gitignore`.

Example client-safe configuration:

```json
{
  "environment": "development",
  "backendBaseUrl": "https://YOUR-PROJECT.supabase.co",
  "publicClientKey": "YOUR_PUBLIC_CLIENT_KEY",
  "apiVersion": "v1"
}
```

This is an illustrative template, not a real project configuration. Do not paste real keys into this document or chat.

Server-side secrets must be configured only in a trusted server/edge-function secret store. Do not place secrets in Android resources, Gradle files, web source, local storage, or public environment variables.

## 5. API boundary

Use a versioned, documented business API boundary for operations that require trusted validation or orchestration.

Proposed logical modules:
- Identity and session management.
- Company and branch membership.
- Roles and permissions.
- Product catalogue and units.
- Inventory movements and transfers.
- Customers and suppliers.
- Purchases and goods receipt.
- Sales, quotations, orders, and invoices.
- Payments and receipts.
- Accounting journals and reports.
- Notifications.
- Backup and import/export.
- Offline synchronization.

The initial architecture remains a modular monolith. Do not split into microservices for the first release.

### API responsibilities

The trusted backend must:
1. Authenticate the user.
2. Resolve active company membership and branch scope from trusted records.
3. Check the required permission for the requested action.
4. Validate data and business rules.
5. Enforce idempotency for retryable operations.
6. Write the business record and related audit/accounting/stock events atomically where required.
7. Return a stable response with an operation identifier and current record version.
8. Avoid exposing privileged credentials or internal secrets.

The client must not be trusted to supply its own role, approval status, company ownership, final invoice number, stock balance, tax total, or accounting posting result.

## 6. API conventions

Proposed baseline:
- Base path: `/api/v1`.
- JSON request/response format for business APIs.
- UTC timestamps in API payloads; render local time in the client.
- Explicit currency code, normally `INR`, for monetary values.
- Decimal-safe representation for monetary and quantity values; do not use binary floating-point arithmetic for financial calculations.
- Stable machine-readable error codes.
- Pagination for list endpoints.
- Server-side filtering and permission checks.
- Request correlation ID for troubleshooting.
- Optimistic concurrency using a record version or equivalent.
- Idempotency key for create/post operations that may be retried.

Example conceptual request:

```http
POST /api/v1/sales/invoices
Authorization: Bearer <user-session-token>
Idempotency-Key: <unique-operation-id>
Content-Type: application/json
```

The example is a contract illustration only. It is not an implemented endpoint.

## 7. Authorization model

Authorization must be enforced by the backend and database:
- User identity comes from a verified session.
- Company membership is checked against stored membership records.
- Branch access is checked for every branch-scoped operation.
- Role and fine-grained permission are resolved from trusted server-side data.
- Unknown roles and missing permissions are denied by default.
- Admin/Owner all-branch behavior must follow the approved policy, not a client assumption.
- Sensitive actions require audit records.
- UI visibility is convenience only, never a security boundary.

RLS remains required for directly client-accessible Supabase tables. A trusted API does not justify disabling RLS without a documented security review.

## 8. Business transaction boundaries

The following operations must be treated as controlled business transactions:

| Operation | Required protection |
|---|---|
| Final invoice creation | Server-authoritative numbering; idempotency; no number reuse |
| Invoice cancellation | Permission check; immutable audit history; reversal workflow |
| Payment posting | Idempotency; amount validation; linked accounting entry |
| Stock movement | Atomic quantity movement; branch authorization; audit |
| Branch transfer | Request, approval where required, dispatch, and receipt confirmation |
| Journal posting | Balanced debit/credit; period and approval checks |
| Import | Preview, validation, duplicate detection, error report, controlled commit |
| Restore | Authorized operator, backup validation, audit, and recovery procedure |

Do not silently overwrite or delete legally relevant financial records. Use cancellation, reversal, correction, and archival events according to the approved accounting policy.

## 9. Offline synchronization API

Offline clients should submit queued commands, not overwrite authoritative snapshots.

Each queued command should include:
- Unique operation/idempotency key.
- Operation type and API version.
- Company and branch context (validated by server).
- Local record identifier for correlation.
- Payload and client creation timestamp.
- Expected record version where applicable.

Server behavior:
- Authenticate and authorize each command.
- Validate the company/branch scope from trusted membership.
- Return the prior result for a recognized idempotency key.
- Reject or flag stale versions where conflicts matter.
- Never use last-write-wins for invoices, payments, stock movements, or journals.
- Return explicit accepted, rejected, or conflict outcomes.
- Keep a durable sync result so the client can safely retry.

The final sync endpoints and cursor format will be specified after the domain data model is implemented.

## 10. Error response baseline

Use stable error codes, for example:
- `UNAUTHENTICATED`
- `FORBIDDEN`
- `COMPANY_ACCESS_DENIED`
- `BRANCH_ACCESS_DENIED`
- `VALIDATION_FAILED`
- `DUPLICATE_OPERATION`
- `VERSION_CONFLICT`
- `PERIOD_CLOSED`
- `APPROVAL_REQUIRED`
- `RATE_LIMITED`
- `INTERNAL_ERROR`

Do not return stack traces, database credentials, SQL text, OTP values, or provider secrets to clients.

## 11. Observability and audit

Record:
- Correlation/request ID.
- Actor user ID.
- Company and branch context.
- Action and target record.
- Outcome and stable error code.
- Timestamp.
- Relevant before/after summary for audited changes, avoiding unnecessary sensitive data.

Never log passwords, OTPs, bearer tokens, full payment credentials, or secret keys. Restrict audit-log access and protect audit records from client modification.

## 12. Testing gates

Before any production connection:
- [ ] Confirm environment separation.
- [ ] Verify no privileged secrets are present in APK, web bundle, or Git history.
- [ ] Verify unauthenticated requests are rejected.
- [ ] Verify cross-company and cross-branch access is denied.
- [ ] Verify every role/permission pair.
- [ ] Verify idempotent retries for invoice, payment, stock, and journal operations.
- [ ] Verify conflict behavior for stale versions.
- [ ] Verify rate limiting and OTP abuse controls.
- [ ] Verify logs do not contain secrets.
- [ ] Verify backup and restore.
- [ ] Verify Android and web clients use the correct environment.

## 13. Current implementation status

| Item | Status |
|---|---|
| Environment/API boundary design | Documented |
| App source code | Not started |
| Backend API implementation | Not started |
| Environment files | Not created |
| Credentials | Not created or stored |
| Supabase project | Not created |
| API endpoints | Not implemented |
| Automated tests | Not implemented |
| Production deployment | Not started |

**Next engineering step:** define the API contract for the first vertical slice: company registration, owner membership, branch creation, and product catalogue read/write. Keep it as a reviewed specification before writing application code.


## 9. Superseding local-first decision

The user selected local database + encrypted Google Drive backup only + no paid hosting. The hosted/shared API boundary described above is not the current production architecture. GitHub Pages serves static assets; Android Room and web/PWA IndexedDB are independent local sources of truth. The existing FastAPI/PostgreSQL code is preserved as optional future self-hosted/LAN mode only. Do not deploy or connect it as a required service without a new explicit decision. See docs/LOCAL_FIRST_AUTH_SESSION_SECURITY.md.
