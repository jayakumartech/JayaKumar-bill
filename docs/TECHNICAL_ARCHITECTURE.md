# Technical Architecture — JayaKumar Bill

**Status:** Proposed architecture; technology vendors/frameworks are not yet selected.

> **Current architecture override (2026-12-07):** Sections below describe an earlier shared-backend design. The user has since confirmed local-first operation: IndexedDB on web/PWA, planned Room on Android, GitHub Pages static hosting, and Google Drive encrypted backup/restore only. No required API server, cloud database, live sync, central sessions, or paid hosting. Existing FastAPI/PostgreSQL code is preserved as optional future self-hosted/LAN foundation. The local-first decision in Section 13 and `docs/LOCAL_FIRST_AUTH_SESSION_SECURITY.md` take precedence wherever earlier sections conflict.

## 1. Architectural direction

Use a modular, API-first, offline-first architecture with three clients sharing one authoritative backend:

- Android native app.
- Responsive web application.
- Installable PWA.

The backend owns authentication, tenant isolation, authorization, validation, invoice numbering, accounting posting, inventory posting, audit records, and synchronization. Clients must not independently invent authoritative financial or stock results.

## 2. Logical system

```text
Android Native App       Website / PWA
       |                       |
 Local Database           IndexedDB / Local Store
       |                       |
 Outbox + Sync Engine     Outbox + Sync Engine
       |                       |
       +------ HTTPS API ------+
                   |
          Authentication
                   |
       Tenant & Branch Authorization
                   |
             Domain Services
    +--------------+--------------+
    |              |              |
  Sales         Inventory      Finance
    |              |              |
    +--------------+--------------+
                   |
       Relational Primary Database
                   |
   Object Storage / Backup / Audit / Queue
                   |
      Notifications & External Providers
```

The diagram is logical. It does not imply a specific cloud vendor or framework.

## 3. Core backend modules

Recommended bounded modules:
1. Identity and sessions.
2. Companies and branches.
3. Users, roles, and permissions.
4. Product catalogue and units.
5. Inventory and warehouse.
6. Sales, quotations, orders, invoices, returns.
7. Purchases, GRN, supplier invoices, returns.
8. Customers and suppliers.
9. Payments and allocations.
10. Accounting and journal posting.
11. Expenses.
12. Reports and analytics.
13. Notifications.
14. Import/export.
15. Backup and restore.
16. Sync and conflict management.
17. Audit and compliance records.

Start with a well-structured modular backend rather than premature microservices. Split services only when scale and operational needs justify it.

## 4. Data ownership and tenant security

Every company-owned business record must carry a company/tenant identifier. Branch-scoped records must also carry a branch identifier or a clearly defined company-wide scope.

Required safeguards:
- Derive the active company and allowed branches from the authenticated session and server-side membership, not from trusted client-supplied IDs.
- Every API query must enforce tenant and branch scope.
- Unique constraints must include the correct tenant/branch scope.
- Background jobs must carry and validate tenant context.
- File downloads must authorize ownership and branch scope.
- Automated tests must attempt cross-tenant and cross-branch access.
- Never rely on frontend-only filtering.

## 5. Offline-first client design

Each client maintains a local database suitable for its platform. The native Android app and web/PWA may use different local storage technologies while sharing the same sync protocol.

Local data categories:
- Cached reference data: products, units, tax configuration, customers, suppliers, permitted branch data.
- Draft operations: quotations, draft invoices, stock counts, and pending transactions.
- Durable outbox: operations waiting to be synchronized.
- Sync metadata: operation ID, entity ID, local revision, server revision, timestamps, status, retry count, and last error.

### Outbox operation lifecycle

```text
Local change
   -> validate locally
   -> save business record + outbox atomically
   -> show Pending Sync
   -> send when online
   -> server authenticates and authorizes
   -> server validates and applies idempotently
   -> server returns canonical record + revision
   -> client marks Synced
```

If a request times out after the server committed it, the client retries with the same idempotency key. The server returns the prior result rather than creating a second invoice or posting.

### Sync statuses

- Draft (not submitted).
- Pending.
- Syncing.
- Synced.
- Failed (retryable or needs attention).
- Conflict (requires resolution).

### Conflict policy

Do not use blind last-write-wins for invoices, payments, stock movements, or journal entries.

Recommended initial policy:
- Immutable financial/stock events are append-only; corrections use reversal/return/adjustment events.
- Editable master data can use optimistic concurrency with server revision checks.
- Conflicts are surfaced with both versions and an authorized resolution action.
- Inventory quantities are reconciled from recorded movements; never overwrite a branch balance silently.
- Invoice number allocation must be server-authoritative. Offline invoices may use a temporary local reference until server allocation; if legally valid offline numbering is required, design a branch/device sequence and collision strategy before release.

## 6. API design principles

- Versioned API (for example /api/v1).
- HTTPS only.
- Consistent validation and error envelope.
- Pagination and filtering for lists.
- Idempotency keys for write operations.
- Optimistic concurrency/revision fields for editable entities.
- Server-side role/branch/tenant authorization.
- Rate limits for OTP and sensitive endpoints.
- Audit context for actor, company, branch, device, action, timestamp, and reason.
- Never expose provider secrets to clients.

## 7. Financial and inventory correctness

- Use database decimal/numeric types and decimal arithmetic for money, tax, quantities, and rates.
- Store currency explicitly (initially INR).
- Define rounding policy per tax and invoice line.
- Keep source transaction, tax breakdown, payment allocation, and accounting postings linked.
- Create invoice, stock movement, payment allocation, and journal postings in database transactions where appropriate.
- Use unique source-event references to prevent duplicate accounting postings.
- Do not physically erase posted accounting events; use reversals and controlled archival.
- Use explicit units of measure and conversion factors.
- Use append-only stock movement ledger as the audit source.

## 8. Authentication and security

- Use a trusted identity provider or securely implemented authentication service supporting Google and phone OTP.
- Account linking requires proof of control of both identities and must prevent account takeover.
- Owner/Admin 2FA mandatory.
- Secure, revocable sessions and device registry.
- Short-lived access tokens and safely rotated refresh sessions, as supported by selected provider.
- Authorization checks on every protected API.
- Encrypt traffic in transit; evaluate database/storage encryption at rest and key management with provider.
- Secrets live in server-side secret storage, never in Git or client bundles.
- Audit permission changes, exports, restores, deletes, cancellations, and financial adjustments.

## 9. Notifications

Create an internal notification event first, then deliver through enabled channels:
- In-app inbox.
- Push.
- WhatsApp.

Each event includes company, recipient/role scope, event type, entity reference, created time, read state, and delivery state. Delivery retries must not send duplicate messages. WhatsApp provider, user consent, template approval, and cost need validation before enabling production delivery.

## 10. Backup and disaster recovery

- Daily Google Drive backup was selected as a user-facing backup destination.
- Backend database needs independent automated snapshots/point-in-time recovery where supported.
- Object storage needs versioning or backup.
- Backups must be encrypted and integrity-checked.
- Retention policy and storage quotas must be defined.
- Restore requires Owner-level authorization, confirmation, and audit record.
- Test restoration to a separate environment before relying on it.
- Never treat a successful export as proof that the entire system can be restored.

## 11. Technology selection criteria

Before choosing the stack, compare candidate solutions against:
- Android native capability and long-term maintenance.
- Web/PWA support.
- Reliable offline database and background sync.
- Transactional relational database support.
- Tenant isolation and authorization capabilities.
- Tamil font and print support.
- Free-tier limits and realistic scale costs.
- Backup/export portability.
- Security posture and operational simplicity.
- Mobile-only development and maintenance workflow.

No framework, cloud provider, database vendor, OTP vendor, WhatsApp provider, or push provider is approved yet. Do not create production code until this decision record is completed.

## 12. Deployment environments

Plan separate environments:
- Local/developer.
- Staging/test.
- Production.

Use migration scripts, environment-specific secrets, automated checks, health checks, error monitoring, and documented rollback. Static GitHub Pages alone cannot provide the required server-side API, authentication, database, or secure secrets. A backend host is required.

## 13. Testing strategy

- Unit tests: tax, discounts, totals, unit conversions, invoice numbering.
- Integration tests: invoice + stock + payment + accounting posting.
- Authorization tests: company and branch isolation.
- Sync tests: offline, reconnect, duplicate retries, timeout after commit, conflicts.
- Migration tests: schema upgrades and rollback.
- Backup tests: full restore and integrity checks.
- UI tests: Android screen sizes, browser, PWA, Tamil text, printing.
- Load tests: multi-company and branch workloads.
- Security tests: authentication, OTP throttling, session revocation, file access, injection, and authorization bypass.


## 13. Locked local-first decision (2026-12-07; supersedes conflicting earlier shared-backend assumptions)

The user selected local database + Google Drive encrypted backup/restore only + no paid hosting and no cloud database. Android Room and Web/PWA IndexedDB are independent local sources of truth. GitHub Pages serves static web/PWA assets only. Google Drive stores encrypted backup archives; it is not a live database or synchronization service. The existing FastAPI/PostgreSQL code is preserved as an optional future self-hosted/LAN backend foundation, not a required runtime.

Consequences: no live cross-device synchronization, centrally enforced multi-user roles, server-issued invitations, SMS OTP, remote logout, or central login history in the selected baseline. Google sign-in is optional identity/Drive authorization, not proof of company membership or permissions. If live collaboration or remote revocation becomes mandatory, a trusted local-network server or hosted backend is required and needs a separate explicit decision.

Android target: Kotlin + Jetpack Compose + Room + Android Keystore + WorkManager. Web/PWA target: IndexedDB + WebCrypto + service worker for static assets. See docs/LOCAL_FIRST_AUTH_SESSION_SECURITY.md for the security boundary and exit criteria.
