# Implementation Roadmap — JayaKumar Bill

**Status:** Proposed phased roadmap; schedule and staffing are not committed.  
**Branch policy:** `main` only.  
**Working constraint:** Project maintenance should be practical from an Android phone.

## 1. Delivery principles

> **Architecture override (2026-12-07):** The user's confirmed local-first decision supersedes earlier shared-backend, central authorization, server invoice numbering, and sync assumptions in this historical roadmap. Current runtime is local IndexedDB on web/PWA and planned Room on Android; Google Drive is encrypted backup only. No paid host, cloud database, live sync, or required API server. See `docs/LOCAL_FIRST_AUTH_SESSION_SECURITY.md`.


- Build a secure foundation before business features.
- Deliver vertical slices that can be tested end to end.
- Do not label a module complete because its screen exists; database, API, permissions, offline behavior, audit, and tests must work.
- Keep accounting, tax, invoice numbering, and stock rules centralized on the server.
- Use synthetic test data until security and backup gates pass.
- Do not promise a completely free production service. Recheck provider quotas and costs before launch.
- No paid account, paid plan, public production deployment, or real customer-data migration without explicit user approval.

## 2. Phases and exit criteria

| Phase | Work | Exit criteria |
|---|---|---|
| 0. Requirements baseline | Consolidate scope, decisions, risks, and terminology | Conflicts resolved; open decisions visibly tracked |
| 1. Architecture proof-of-concept | Compare backend, auth, web hosting, Android build pipeline | Small proof-of-concept works; costs and limits documented |
| 2. Security foundation | Identity, membership, roles, branch access, tenant isolation, audit | Cross-tenant and cross-branch denial tests pass |
| 3. API and sync foundation | API contracts, local databases, outbox, idempotency, conflict handling | Retry, offline, conflict, and revocation tests pass |
| 4. Company setup | Registration, company profile, branches, users, roles, settings | Owner can create and manage a test company securely |
| 5. Product and inventory | Products, units, warehouses, stock movements, transfers | Stock ledger reconciles with balances under concurrent operations |
| 6. Parties and purchasing | Customers, suppliers, purchase orders, GRN, supplier bills | Party ledgers and received-stock flow reconcile |
| 7. Sales and invoicing | Quotations, orders, challans, invoices, returns, print layouts | Invoice numbering, tax calculations, cancellation, and print tests pass |
| 8. Payments and accounting | Receipts, allocations, refunds, expenses, journals, ledgers | Every financial event posts once; trial balance and reconciliation tests pass |
| 9. Reports and notifications | Dashboards, reports, alerts, exports | Reports reconcile to source ledgers and respect permissions |
| 10. Backup and migration | Independent backups, restore drills, import/export, legacy migration | Restore drill and import rollback tests pass |
| 11. Release readiness | Accessibility, performance, security, Tamil fonts, device/print QA | Release checklist signed off; known limitations documented |
| 12. Controlled launch | Pilot with synthetic or explicitly approved test business data | Support, monitoring, rollback, and recovery processes work |

## 3. Initial proof-of-concept scope

Do not build the whole ERP immediately. First prove the riskiest architecture paths:
1. Create two isolated test companies and users.
2. Add two branches under one company.
3. Verify a user cannot read another company's records by changing IDs.
4. Save a product draft offline on Android and sync it once connectivity returns.
5. Submit the same mutation twice and prove it creates one server record.
6. Simulate two devices editing the same record and show a conflict.
7. Generate a draft invoice and allocate the final number only on server posting.
8. Create a payment test event and verify one balanced accounting posting.
9. Test backup and restore with synthetic data.

## 4. Quality gates

A feature is not complete until it passes:
- Functional tests for normal and invalid inputs.
- Authorization tests for every relevant role and branch.
- Tenant isolation tests.
- Offline and retry tests where applicable.
- Duplicate submission/idempotency tests.
- Audit-history checks.
- Accessibility and Tamil/English display checks.
- Android small-screen and tablet/browser responsive tests.
- PDF/thermal printer output tests where relevant.
- Backup/restore impact review for data-changing features.

## 5. Mobile-only development workflow

- Keep all source and documentation in the single GitHub repository.
- Continue using `main` only, as requested.
- Use GitHub web interface or connected GitHub actions for repository changes.
- Use automated CI to run formatting, lint, unit tests, and builds.
- Use CI artifacts for APK/AAB test builds; install and test on Android device.
- Keep secrets in provider secret stores or GitHub Actions secrets, never in committed files.
- If a task requires Android Studio or a desktop-only workflow, use remote CI or a cloud development environment rather than pretending it can be completed fully on the phone.

## 6. Launch gates and non-goals

Before real customer data:
- Tenant isolation and role tests pass.
- Invoice/payment/stock idempotency and audit tests pass.
- Backup restore has been demonstrated.
- GST/accounting calculations receive qualified review.
- Privacy, terms, retention, export, and account deletion policies are reviewed.
- Operational cost and support responsibilities are understood.

Not included in the first release unless separately approved:
- Paid subscriptions or billing plans.
- Automated GST filing or claims of certified GST compliance.
- Automatic bank payment verification without an approved provider.
- WhatsApp automation before business account, template, and cost requirements are confirmed.
- Unrestricted offline final invoice posting.

## 7. Current status

- Requirements and architecture documentation: initial baseline created.
- Technology stack: researched proposal recorded; provider choices remain open.
- Security and tenant isolation: proposed baseline recorded.
- Offline synchronization: proposed protocol recorded.
- API contract: this document's companion API baseline is proposed, not implemented.
- Application code, builds, automated tests, and deployment: not started.

**Next gate:** Complete the proof-of-concept provider comparison and lock the minimum architecture decisions before creating production application modules.


## 8. Local-first architecture decision — supersedes shared-backend assumptions

The user selected local database, Google Drive backup only, and no paid hosting. Therefore Android Room and web/PWA IndexedDB are independent local sources of truth. GitHub Pages hosts static assets only. Google Drive stores encrypted backup archives; it is not a live database or sync engine. No central server session, SMS OTP, remote logout, central invitations, or cross-device live sync is included in this baseline. Existing FastAPI/PostgreSQL APIs remain preserved as an optional future self-hosted backend; do not wire them into the current local-only runtime.

### Revised next phases
1. Local authentication and session security implementation: Android Keystore, device credential/biometric, WebCrypto, inactivity lock, safe sign-out.
2. Local database and schema foundation: Room and IndexedDB.
3. Business modules as local transactional vertical slices: products/stock, parties, purchases, sales/GST, payments, accounting.
4. Encrypted Google Drive backup/restore and recovery drills.
5. PWA and Android UI integration, printing, accessibility and device QA.

This decision reduces infrastructure cost but removes live collaboration and remote account administration. A future LAN server or hosted backend requires a separate explicit decision.
