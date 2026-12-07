# Decisions and Open Items

This file distinguishes confirmed requirements from recommendations and unresolved implementation choices.

> **Priority note:** Section 1 and Section 6 contain the latest local-first decision. Older proposed defaults and open items below that assume a hosted backend, server-enforced roles, live sync, or provider-hosted authentication are historical and do not override that decision. Current baseline: per-device local database, encrypted Google Drive backup only, GitHub Pages static hosting, no paid hosting/cloud DB.

## 1. Confirmed by the user

| Topic | Confirmed direction |
|---|---|
| Repository | One repository; use main branch only |
| Product | JayaKumar Bill |
| Platforms | Android native + website + PWA |
| Connectivity | Local-first per-device database; Google Drive encrypted backup/restore only; no live cross-device sync |
| Authentication | Local app unlock; optional Google identity/Drive authorization; SMS OTP excluded from no-paid baseline |
| 2FA | Mandatory Owner/Admin; optional for others |
| Company model | Multi-company |
| Branches | One company, multiple branches |
| GSTIN at registration | Optional; can be added later |
| Branch access | Owner sees all; others only assigned branches |
| Customer/supplier data | Common company identity + branch-specific records |
| Inventory | Advanced inventory |
| Warehousing | Central warehouse + branch stock + transfers |
| Roles | Owner, Admin, Manager, Accountant, Billing Staff, Stock Manager, custom |
| Invoice delete | Cancel + restricted admin/owner delete; preserve audit |
| Backup destination | Google Drive |
| Backup cadence | Daily automatic + manual |
| Invoice language | Tamil / English / bilingual per invoice |
| Invoice numbering | Branch + financial year |
| Print sizes | A4, A5, A6, 80mm, 58mm, custom |
| Invoice design | Advanced drag-and-drop designer |
| Payments | Cash, UPI, bank, cards, cheque, credit, split |
| Customers | Advanced customer management |
| Suppliers | Advanced supplier management |
| Purchase | Advanced purchase workflow |
| Sales | Advanced sales workflow |
| Accounts | Full double-entry accounts and finance |
| Expenses | Custom expense management |
| Reports | Advanced reports and analytics |
| Notifications | 12 selected event types |
| Notification channels | In-app + push + WhatsApp |
| Notification permissions | Role-based |
| Daily summary | 9:00 PM tentatively discussed |
| Security | Local device lock and local audit; remote logout/central login history unavailable without trusted server |
| Import | Excel + CSV + PDF + supported legacy migration |
| Export | Excel + PDF + CSV |
| Languages | Tamil + English |
| Themes | Light + Dark + Grey + Custom |
| Branding | Custom |
| UI | Premium glass-inspired + professional ERP hybrid |
| Navigation | Mobile bottom nav + desktop sidebar |
| App distribution | Play Store + manual signed APK |
| Pricing | Free for everyone initially; future paid option may be considered |
| Registration | Self-registration + optional approval |
| Company registration details | Core business details; add appropriate fields as needed |
| GSTIN | Not mandatory at signup |

## 2. Proposed defaults — not yet vendor approvals

- Modular monolith backend before microservices.
- Transactional relational database.
- Device-local transactional invoice numbering and financial posting, with legal/operational review before release.
- Append-only ledgers for stock and accounting events.
- Independent local database per device; backup/restore is not synchronization.
- Idempotent sync writes and optimistic concurrency.
- Separate staging and production environments.
- Independent backend backups in addition to Google Drive exports.
- Encryption in transit and provider-supported at-rest protection.
- Role and branch authorization enforced on the server.

These are architecture recommendations based on the business requirements; final technology selection remains open.

## 3. Decisions still required before implementation

### Technology
- Android framework and native build toolchain.
- Web/PWA framework.
- Backend runtime/framework.
- Database provider and hosting region.
- File/object storage.
- Authentication provider for Google and phone OTP.
- Push notification provider.
- WhatsApp Business messaging provider.
- Monitoring and error reporting.
- CI/CD and release signing.

### Offline and synchronization
- Which exact operations are allowed offline.
- Offline invoice numbering strategy and legal validation.
- Conflict resolution UX and authority.
- Device-level data protection and local cache expiry.
- Maximum offline duration and queue size.
- Multi-device edits to the same draft.
- Handling revoked users/devices with pending local data.

### Business rules
- Financial-year start date and time zone per company.
- Branch code and invoice prefix format.
- Invoice sequence reset policy and offline collision strategy.
- GST place-of-supply and registration mapping.
- Rounding rules, tax inclusive/exclusive pricing, cess/other charges.
- Stock valuation method (weighted average/FIFO/other).
- Negative stock policy.
- Unit conversion precision.
- Customer/supplier opening balance import rules.
- Approval thresholds and delegation.
- Cancellation and retention policy.

### Backup and notifications
- Google Drive backup ownership (company-owned account vs administrator account).
- Backup retention and encryption/key recovery.
- Daily backup time and time zone.
- Restore scope (one company, one branch, or whole environment).
- Notification recipient rules per event and role.
- Final daily summary time and time zone.
- WhatsApp consent, templates, provider and per-message costs.

### Product and operations
- Company registration fields and optional verification.
- Terms, privacy policy, data export and account deletion process.
- Support and incident contact workflow.
- Free-tier infrastructure limits and scale plan.
- Play Store account and release ownership.
- Whether any external service costs are acceptable.

## 4. Key risks and mitigations

| Risk | Mitigation |
|---|---|
| Static hosting cannot run backend | Select a real API/database host; static hosting only serves clients |
| Free-tier limits change | Design portable architecture; monitor quotas and document migration path |
| Offline duplicate invoices | Idempotency keys and authoritative server numbering |
| Concurrent stock changes | Append-only movement ledger and conflict workflow |
| Cross-company data leak | Server-side tenant isolation and automated penetration tests |
| GST/accounting errors | CA review, test cases, and explicit legal configuration |
| Drive backup incomplete | Independent DB snapshots and restore drills |
| WhatsApp cost or policy limits | Provider comparison, opt-in, template compliance, fallback in-app/push |
| PDF import errors | Preview, field mapping, validation, and human review |
| Overly broad first release | Deliver in tested phases; do not enable unfinished modules in production |

## 5. Implementation gate

Do not start production application code until:
1. Technology options and hosting costs have been compared.
2. Tenant/branch security model is reviewed.
3. Database schema and migration strategy are reviewed.
4. Offline invoice numbering and sync conflict policy are decided.
5. GST/accounting rules are reviewed with a qualified professional.
6. Backup and restore design is testable.
7. A phased MVP/release plan is agreed.

The user has authorized direct progression on project preparation. This does not authorize spending money, creating paid provider accounts, exposing credentials, or deploying a public production service without an explicit confirmation at that point.


## 6. Locked local-first decision (2026-12-07)

The user's latest decision is local database + Google Drive backup + no paid hosting. Android Room and Web/PWA IndexedDB are the local data stores. GitHub Pages serves static assets only. Google Drive stores encrypted backup archives, not live business data. The existing FastAPI/PostgreSQL code is preserved as an optional future self-hosted backend foundation, not a required runtime.

Consequences: no live multi-device synchronization, central user/role enforcement, server-issued invitations, SMS OTP, remote logout, or central login history in the selected baseline. Google sign-in is optional identity/Drive authorization, not a source of company permissions. If these capabilities become mandatory, a trusted local-network server or hosted backend is required and must be separately approved. See docs/LOCAL_FIRST_AUTH_SESSION_SECURITY.md.
