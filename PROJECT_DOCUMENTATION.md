# JayaKumar Bill — Complete Project Documentation

> **Single source of truth for the product and engineering specification.**
> Repository: `jayakumartech/JayaKumar-bill` · Branch: `main`
> Consolidated on: 2026-12-06

## How to use this document

This file brings together the project's existing product, architecture, database, security, offline-sync, API, roadmap, backend evaluation, proof-of-concept review, and Phase 1 API contract documents in one place. The source sections below are preserved in full so decisions and technical detail are not silently lost.

From this point forward, update this master document rather than creating a separate documentation file for every small topic. Create a separate file only when an implementation artifact genuinely needs its own format (for example, executable SQL, source code, automated tests, or release notes).

## Documentation status and boundaries

- This is a consolidated specification, not a working application.
- The SQL files under `supabase/poc/` are proof-of-concept scripts only; they have not been executed against a live database.
- No Supabase/Neon project has been created or selected for production.
- No authentication provider, OTP provider, live API, Android app, website, or PWA has been implemented.
- No runtime security tests, deployment, or production launch has occurred.
- Open decisions remain open; consolidation does not mean they have been approved.
- Existing source documents are retained in the repository for history and traceability. This master file is the preferred entry point.

## Contents

1. [docs/PROJECT_MASTER_BLUEPRINT.md](#source-1)
2. [docs/TECHNICAL_ARCHITECTURE.md](#source-2)
3. [docs/DATABASE_DESIGN.md](#source-3)
4. [docs/DECISIONS_AND_OPEN_ITEMS.md](#source-4)
5. [docs/TECH_STACK_EVALUATION.md](#source-5)
6. [docs/SECURITY_TENANT_ISOLATION.md](#source-6)
7. [docs/OFFLINE_SYNC_PROTOCOL.md](#source-7)
8. [docs/API_DESIGN_BASELINE.md](#source-8)
9. [docs/IMPLEMENTATION_ROADMAP.md](#source-9)
10. [docs/POC_TEST_PLAN.md](#source-10)
11. [docs/BACKEND_PROVIDER_COMPARISON.md](#source-11)
12. [docs/SUPABASE_POC_SCHEMA_RLS.md](#source-12)
13. [docs/POC_SQL_REVIEW.md](#source-13)
14. [docs/ROLE_PERMISSION_MATRIX.md](#source-14)
15. [docs/POC_ROLE_PERMISSION_TESTS.md](#source-15)
16. [docs/SUPABASE_BACKEND_SETUP_PLAN.md](#source-16)
17. [docs/BACKEND_ENVIRONMENT_API_BOUNDARY.md](#source-17)
18. [docs/API_CONTRACT_PHASE_1.md](#source-18)

---

<a id="source-1"></a>

# Source 1: docs/PROJECT_MASTER_BLUEPRINT.md

# JayaKumar Bill — Master Requirements

**Status:** Consolidated planning baseline  
**Product model:** Free for all users initially  
**Platforms:** Android native app + responsive website + installable PWA  
**Primary experience:** Tamil + English, mobile-first, offline-first

This document consolidates decisions made during requirements planning. Items explicitly marked "open" are not yet approved implementation decisions.

## 1. Product scope

A multi-company billing and business-management system suitable for retail and trading businesses, including steel, cement, TMT bars, roofing sheets, pipes, hardware, furniture, and utensils.

The product must support one company with multiple branches and central warehouse operations. Other companies may independently register and use the platform, with strict separation of all company data.

## 2. Platforms and offline operation

- Android native application.
- Responsive browser-based website.
- Installable Progressive Web App (PWA).
- Shared backend and business database.
- Local data storage on supported clients.
- Offline billing and stock workflows.
- Automatic synchronization when connectivity returns.
- Manual "Sync Now" action.
- Visible pending, synced, and failed states.
- Retry handling, idempotency, duplicate prevention, sync history, and last-sync timestamp.
- Conflict detection and a defined resolution process before production.

Not every workflow can safely operate offline. Administrative configuration, cross-company registration approval, and some server-verified integrations may require connectivity. The UI must explain such limits.

## 3. Company, branch, and tenant structure

- Multi-company public product; initially free for all companies.
- Self-registration enabled.
- Optional administrator approval can be configured.
- GSTIN is optional during registration and can be added later.
- One company can have multiple branches.
- Branches may have separate GST registrations/GSTINs where legally applicable.
- Company Owner can view all branches.
- Other users can access only branches explicitly assigned to them and permitted by their role.
- Company-level common customer and supplier identities, with branch-specific ledgers, transactions, and history.
- Each company has isolated users, products, invoices, inventory, accounts, files, and settings.
- No cross-company data visibility.

## 4. Identity and authentication

- Google sign-in.
- Mobile number with OTP.
- Link Google and mobile sign-in to one verified user account through a safe account-linking flow.
- Owner and Admin must use two-factor authentication (2FA).
- 2FA is optional for other roles.
- Device/session list and remote logout.
- Login history and failed-login alerts.
- Security audit events for sensitive actions.
- Password support only if the selected authentication provider and account model require it; do not store plaintext passwords.

## 5. Roles and permissions

Built-in roles:
- Owner
- Admin
- Manager
- Accountant
- Billing Staff
- Stock Manager
- Custom roles

Permissions must be granular (view, create, edit, cancel, delete, approve, export, print, and other module-specific actions). Enforce authorization in backend APIs and data queries, not only by hiding UI controls.

Suggested branch scopes:
- Owner: all company branches.
- Admin: branches and modules explicitly granted.
- Manager: assigned branches.
- Accountant: assigned branch financial/accounting data.
- Billing Staff: assigned branch billing and permitted customer/payment functions.
- Stock Manager: assigned branch/warehouse stock functions.
- Custom roles: Owner-configured permissions.

Final role matrix must be reviewed before release.

## 6. Dashboard and navigation

- Role-based dashboards.
- Owner dashboard: consolidated company and branch overview.
- Manager dashboard: assigned branch operations and approvals.
- Accountant dashboard: finance, collections, payables, and reports.
- Billing Staff dashboard: POS, customers, payments, and invoices.
- Stock Manager dashboard: stock, transfers, receiving, and low-stock alerts.
- Customizable role permissions; dashboard widgets can be refined in implementation.
- Mobile bottom navigation for key actions.
- Desktop sidebar navigation.
- Responsive tablet layout.

## 7. Sales management

- Quotation / Estimate.
- Sales Order.
- Delivery Challan.
- Invoice and POS billing.
- Payment tracking and receipts.
- Sales Return and Credit Note.
- GST calculation and invoice treatment.
- Sales approval workflow.
- Barcode-assisted POS.
- Customer sales history.
- Branch sales reports and profit analysis.
- PDF, Excel, and CSV exports.

## 8. Purchase management

- Purchase Order.
- Goods Receipt Note (GRN).
- Supplier Invoice.
- Received-item verification before stock posting.
- Full and partial supplier payments.
- Purchase Return.
- GST treatment.
- Approval workflow.
- Supplier purchase history and price comparison.
- Purchase reports and exports.

## 9. Inventory and warehouse

Advanced inventory is required:
- Product name, code, SKU, category, brand, image, and description.
- Purchase, retail, wholesale, and selling prices.
- HSN and product tax rate where applicable.
- Multiple units of measure and conversion rules.
- Barcode generation/scanning and QR support.
- Batch, serial number, and expiry tracking where relevant.
- Opening stock, stock in/out, adjustments, valuation, minimum stock, and low-stock alerts.
- Branch-specific stock and central warehouse.
- Warehouse-to-branch and branch-to-branch transfers.
- Transfer request, approval, dispatch, and received confirmation.
- Stock movement history and audit trail.
- Purchase receiving and purchase returns update stock only through controlled workflows.

Stock quantities must use precise decimal representations and explicit units; avoid floating-point arithmetic for financial or quantity calculations where precision matters.

## 10. Customer management

- Common company-level customer identity.
- Branch-specific sales history, ledger, outstanding, and payment records.
- Name, mobile, address, GSTIN, and internal customer ID.
- Invoice history and customer ledger.
- Credit limit and due tracking.
- Payment history, receipts, and advance payments.
- WhatsApp bill/reminder capability, subject to an approved provider and consent.
- PDF/Excel customer statements.

## 11. Supplier management

- Common company-level supplier identity.
- Branch-specific purchase history, ledger, payable, and payment records.
- Name, mobile, address, GSTIN, and supplier ID.
- Credit terms (for example 7/15/30/45 days).
- Purchase bills and due dates.
- Advance payments and payment history.
- Supplier reports and PDF/Excel statements.

## 12. Billing, invoices, and print

- Invoice language per invoice: Tamil, English, or bilingual.
- Branch + financial-year invoice numbering.
- Example pattern: SDM/26-27/0001; actual prefix and format configurable.
- Separate branch sequences and financial-year rules.
- Configurable starting number subject to uniqueness and audit controls.
- Canceled invoice numbers are never reused.
- Paper formats: A4, A5, A6, 80mm, 58mm, and custom dimensions.
- Advanced drag-and-drop invoice designer with live preview.
- Logo, company/branch details, address, GSTIN, columns, fonts, size, colors, alignment, header/footer, signature, QR, tax/discount visibility.
- Multiple saved templates and branch-specific templates.
- PDF export and Android-compatible printing.
- Validate Tamil font embedding and printer compatibility.

## 13. Payments

Payment methods:
- Cash
- UPI
- Bank transfer
- Card
- Debit card
- Credit card
- Cheque
- Credit/Udhaar
- Split payment
- Other

Capabilities:
- Multiple payment methods on one invoice.
- Partial payment and pending balance.
- Payment allocation, history, and receipts.
- Refunds and reversals.
- Branch collection reports.
- UPI QR generation.

A generated UPI QR is only a payment request mechanism; it does not prove that money was received. Payment confirmation must be manual or verified through an approved payment/bank integration.

## 14. Accounts and finance

Full accounts and finance management:
- Double-entry accounting.
- Chart of Accounts, debit/credit, General Ledger, journal entries, Trial Balance.
- Opening and closing balances.
- Cash Book, Bank Book, Day Book, Petty Cash.
- Payment, Receipt, and Contra vouchers.
- Profit & Loss, Balance Sheet, Cash Flow.
- Income and expense reports.
- Branch-wise financial statements.
- Bank statement import and reconciliation.
- Matched/unmatched transactions.
- Customer/supplier outstanding and advance allocations.
- Financial-year management and accounting-period lock.
- Journal approval and audit trail.
- Automatic postings from sales, purchases, payments, and expenses.
- Duplicate posting prevention.
- PDF/Excel export.

Accounting design and GST treatment must be reviewed by a qualified accountant/CA before production use. The software must not claim government certification or guaranteed compliance without appropriate validation.

## 15. Expense management

Custom expense management:
- Custom categories and fields.
- Daily, weekly, monthly, and recurring expenses.
- Rent, salary, electricity, transport, maintenance, and other costs.
- Branch-wise expense tracking.
- Cash, UPI, and bank payment modes.
- Approval workflow.
- Receipt/bill photo attachments.
- Budget vs actual.
- Expense ledger and reports.
- PDF/Excel export and audit history.

## 16. Reports and analytics

Advanced reports:
- Sales daily/weekly/monthly/yearly.
- Product/customer/branch sales.
- Sales returns and outstanding.
- Purchase by supplier/product, returns, and GST reports.
- Current stock, low stock, out-of-stock, valuation, and movement.
- Warehouse and branch stock.
- P&L, balance sheet, cash flow, income/expense.
- Customer and supplier outstanding.
- Interactive charts, branch comparisons, best sellers, sales growth, and profit margins.
- Custom date filters.
- PDF, Excel, CSV, and print.

A user-defined report builder was not selected as a confirmed requirement; it may be considered later.

## 17. Notifications

Selected notification types:
1. Low Stock
2. Payment Due
3. New Sales
4. Purchase Updates
5. Approval Requests
6. Backup Status
7. Sync Errors
8. Out of Stock
9. Customer Outstanding
10. Supplier Payment Due
11. Employee Activity
12. Daily Business Summary

Selected delivery channels:
- In-app notifications.
- Mobile push notifications.
- WhatsApp notifications.

Notification permissions are role-based and configurable. Daily Business Summary was tentatively discussed for 9:00 PM; confirm the time zone and final schedule in settings before activation. WhatsApp delivery requires a compliant business messaging provider, templates/consent where required, and may incur charges.

## 18. Backup and restore

- Google Drive backup selected.
- Daily automatic backup.
- Manual backup.
- Backup status and failure notification.
- Version history and restore.
- Restore restricted to authorized Owner-level users and audited.
- Retention, encryption, Drive ownership, OAuth scopes, and restore testing remain open.

Google Drive export/backup is not a substitute for independent server database backups. A separate backend disaster-recovery strategy is required.

## 19. Import and export

Import:
- Excel.
- CSV.
- PDF extraction where the source is readable and structured enough.
- Supported legacy billing software migration.
- Import preview, field mapping, validation, duplicate detection, error report, import history, and rollback.

Legacy migration depends on the source software's export format/API and available records. PDF extraction may require manual review and cannot be guaranteed for every scanned or malformed PDF.

Export:
- Excel (.xlsx).
- PDF.
- CSV.
- Date and branch filters.
- Bulk export where authorized.
- Export permission and export audit history.

## 20. Languages, theme, and branding

- Tamil and English UI.
- Each user may choose their preferred UI language.
- Invoice language independently selectable.
- Light, Dark, Grey, and Custom themes.
- User-level theme preference.
- Custom logo, primary/secondary/accent colors, app icon, favicon, login/splash branding.
- Premium glass-inspired styling combined with professional ERP usability.
- Readability, accessibility, and fast performance take priority over decorative effects.

## 21. Security and audit

- Company/tenant isolation enforced server-side.
- Branch-scoped authorization.
- Secure authentication and session revocation.
- Mandatory 2FA for Owner and Admin.
- Device/session management and login history.
- Audit logs for financial, inventory, permission, and administrative changes.
- Safe cancellation and correction workflows.
- Encryption in transit is a minimum requirement; data-at-rest protection and key management must be designed with the chosen backend provider.
- Never expose secrets in client code or repository.
- No untraceable deletion of legally significant accounting records; use controlled cancellation, archival, and retention rules.

## 22. Pricing and distribution

- Free for all companies and users initially.
- No subscription plans or paywall in the initial product.
- Architecture should not hard-code subscription checks, so a future change remains possible.
- No promise that external infrastructure or third-party delivery is free. Hosting, OTP, WhatsApp, storage, app-store distribution, and payment integrations may have costs or free-tier limits.
- Android distribution plan: Google Play Store plus manual signed APK option.
- Play Store developer account, signing, release compliance, and update strategy must be planned.

## 23. Quality requirements

- Production-ready implementation; not a demo.
- Automated unit, integration, and end-to-end tests.
- Financial calculations use decimal-safe arithmetic.
- Time zone and financial-year rules explicit.
- Database migrations versioned and reversible where safe.
- Backups tested through restore drills.
- Sync tested under interruption, duplicate requests, and concurrent edits.
- Authorization tested across companies and branches.
- Accessibility and Tamil text/printing tested.
- Performance tested on mid-range Android devices.
- Monitoring, error reporting, and incident recovery documented.


---

<a id="source-2"></a>

# Source 2: docs/TECHNICAL_ARCHITECTURE.md

# Technical Architecture — JayaKumar Bill

**Status:** Proposed architecture; technology vendors/frameworks are not yet selected.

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


---

<a id="source-3"></a>

# Source 3: docs/DATABASE_DESIGN.md

# Initial Database Design — JayaKumar Bill

**Status:** Logical model for review; not executable SQL and not yet a final schema.

## 1. Design principles

- Relational database recommended because billing, payments, inventory, and accounting require transactions and referential integrity.
- Tenant isolation is mandatory.
- Company-wide master identities may be shared within a company; operational records remain branch-scoped where required.
- Financial and stock events are auditable and corrected through reversal/adjustment records.
- Use UUID/ULID-style stable IDs for distributed/offline creation where suitable, plus server-controlled human-readable invoice numbers.
- Use decimal/numeric types for money and quantities.
- Add created_at, updated_at, created_by, updated_by, and revision fields where applicable.
- Store timestamps in UTC and render in the user's configured time zone; financial-year boundaries use the company's configured jurisdiction and calendar.

## 2. Tenant and identity entities

### companies
- id
- legal_name
- display_name
- business_type
- registration_status
- default_currency (initially INR)
- default_language (Tamil or English)
- timezone
- financial_year_start
- created_at, updated_at

### company_registrations
- id
- company_id
- registration_type (GSTIN or other)
- registration_number
- legal_name
- state_code
- effective_from, effective_to
- verification_status
- created_at, updated_at

GSTIN is optional at registration. Store registration records separately to support changes and effective dates.

### branches
- id
- company_id
- branch_code
- name
- address fields
- state_code
- active status
- created_at, updated_at

### branch_registrations
- id
- company_id
- branch_id
- registration_type
- registration_number
- effective dates
- verification status

A branch GST registration arrangement must be configured according to actual legal registration facts; do not assume every physical branch necessarily has a separate GSTIN.

### users
- id
- identity_provider_subject (or external identity mapping)
- display_name
- email
- phone_e164
- account_status
- created_at, updated_at

### user_identities
- id
- user_id
- provider (Google, phone OTP, etc.)
- provider_subject
- verified_at
- unique provider + provider_subject

### company_memberships
- id
- company_id
- user_id
- membership_status
- joined_at
- invited_by

### roles
- id
- company_id (null for system roles if supported)
- role_key
- display_name
- is_system_role

### permissions
- id
- permission_key
- module
- action

### role_permissions
- role_id
- permission_id
- scope_rule

### membership_branch_access
- id
- membership_id
- branch_id

### membership_roles
- membership_id
- role_id
- optional branch scope

### user_sessions / devices
- id
- user_id
- device identifier
- session metadata
- last_seen_at
- revoked_at

Never store raw OTP values or reusable authentication secrets in these tables.

## 3. Common customer and supplier identities

### customers
- id
- company_id
- customer_code
- name
- mobile
- email
- address
- GSTIN (optional)
- credit_limit
- active status

### customer_branch_profiles
- id
- company_id
- branch_id
- customer_id
- branch-specific notes/settings
- opening balance only if supported by controlled migration

### suppliers
- id
- company_id
- supplier_code
- name
- mobile
- email
- address
- GSTIN (optional)
- credit terms
- active status

### supplier_branch_profiles
- id
- company_id
- branch_id
- supplier_id
- branch-specific settings

Customer/supplier identity is common within a company; invoice history, ledger, outstanding, and payments are branch-specific transactions.

## 4. Product catalogue and inventory

### product_categories
- id, company_id, parent_id, name

### products
- id, company_id, SKU, product_code, name, brand, description, HSN, tax category, active status

### product_units
- id, company_id, unit_code, display_name, precision

### product_unit_conversions
- id, company_id, product_id, from_unit_id, to_unit_id, conversion_factor

Conversions must be product-specific where a universal conversion is not valid.

### product_prices
- id, company_id, product_id, price_type, amount, currency, effective dates

### warehouses
- id, company_id, branch_id (nullable for central warehouse if supported), name, code

### stock_balances
- id, company_id, branch_id, warehouse_id, product_id, unit_id, quantity, revision

This is a derived/current balance for fast reads, not the only stock record.

### stock_movements
- id, company_id, branch_id, warehouse_id, product_id, movement_type, quantity, unit_id, source_document_type, source_document_id, occurred_at, created_by, idempotency_key

Stock movement ledger is the audit source. Corrections use adjustment/reversal events.

### stock_transfers
- id, company_id, source branch/warehouse, destination branch/warehouse, status, requested_by, approved_by, dispatched_at, received_at

### stock_transfer_lines
- id, transfer_id, product_id, quantity, unit_id, received_quantity

## 5. Sales documents

### quotations
- id, company_id, branch_id, customer_id, quotation_number, status, totals, currency, created_at

### sales_orders
- id, company_id, branch_id, customer_id, order_number, status, totals

### delivery_challans
- id, company_id, branch_id, customer_id, challan_number, status

### sales_invoices
- id, company_id, branch_id, customer_id, invoice_number, financial_year, invoice_status, invoice_date, place_of_supply, currency, subtotal, discount_total, tax_total, grand_total, created_by, cancelled_at, cancellation_reason

Unique constraint should include company_id + branch_id + invoice_number. Invoice number allocation must be serialized/server-authoritative; offline temporary references must not collide.

### sales_invoice_lines
- id, invoice_id, product_id (nullable for permitted free-text lines), description_snapshot, HSN snapshot, unit_id, quantity, unit_price, discount, tax rate, taxable value, tax amounts, line total

Store snapshots of descriptions and tax values so later product edits do not rewrite historical invoices.

### sales_returns / credit_notes
- separate documents linked to original invoice and return lines.
- stock and accounting reversals must be linked and auditable.

## 6. Purchase documents

### purchase_orders
- id, company_id, branch_id, supplier_id, order_number, status

### goods_receipts
- id, company_id, branch_id, supplier_id, GRN number, received date, status

### goods_receipt_lines
- product, ordered quantity, received quantity, accepted quantity, unit, batch/serial details where relevant

### supplier_invoices
- id, company_id, branch_id, supplier_id, supplier invoice number, internal reference, date, totals, status

### purchase_returns
- linked to supplier invoice/GRN, with return lines and stock/accounting reversals.

## 7. Payments and ledgers

### payment_transactions
- id, company_id, branch_id, party type/id, direction, method, amount, currency, payment reference, status, occurred_at

### payment_allocations
- id, company_id, branch_id, payment_transaction_id, document type/id, allocated amount

Support split and partial payments through multiple transaction/allocation rows.

### party_ledger_entries
- id, company_id, branch_id, party type/id, source document, debit, credit, balance currency, occurred_at

Balance should be reproducible from ledger entries and reconciled with cached balances.

## 8. Accounting

### chart_of_accounts
- id, company_id, account_code, name, account_type, parent_id

### journal_entries
- id, company_id, branch_id, journal_number, date, status, source_type, source_id, narration, posted_at

### journal_lines
- id, journal_entry_id, account_id, debit, credit, currency

Enforce balanced journal entries before posting. Use a unique source reference to prevent duplicate postings from one invoice/payment/expense.

### accounting_periods
- id, company_id, financial_year, start_date, end_date, status/lock

### bank_accounts / bank_statement_imports / bank_statement_lines / reconciliations
- model company and branch ownership, imported statement identity, matched transactions, unmatched records, and reconciliation actor/time.

## 9. Expenses

### expense_categories
- id, company_id, name, parent_id

### expenses
- id, company_id, branch_id, category_id, amount, currency, date, payment method, description, status, created_by, approved_by

### expense_attachments
- id, company_id, expense_id, object storage key, file metadata, uploaded_by

### expense_custom_field_definitions / expense_custom_field_values
- company-scoped configurable fields with validated types.

## 10. Notifications and audit

### notifications
- id, company_id, recipient user/role scope, event_type, payload reference, created_at, read_at

### notification_deliveries
- id, notification_id, channel, provider_reference, status, attempt_count, last_error, delivered_at

### audit_logs
- id, company_id, branch_id nullable, actor_user_id, action, entity_type, entity_id, before/after reference or safe diff, reason, device/session, occurred_at

Avoid storing secrets or unnecessary personal data in audit payloads.

## 11. Offline synchronization

### sync_operations
- id (client-generated UUID), company_id, branch_id, user_id, device_id, entity_type, entity_id, operation_type, payload, client_revision, server_revision, idempotency_key, status, created_at, processed_at, error_code

Server must enforce uniqueness of idempotency keys within a safe scope.

### sync_conflicts
- id, company_id, branch_id, entity_type, entity_id, local_revision, server_revision, conflict_type, status, resolution, resolved_by, resolved_at

### device_sync_cursors
- id, company_id, user_id, device_id, last_server_cursor, last_success_at

Sensitive fields should not be placed into sync payloads unless the device is authorized to hold them.

## 12. Import, export, and backups

### import_jobs
- id, company_id, branch_id, source_type, file reference, status, created_by, started_at, completed_at

### import_rows / import_errors
- import job, row number, mapped entity, validation state, error details

### export_jobs
- id, company_id, branch scope, format, filters, status, created_by, completed_at, file reference

### backup_jobs
- id, company_id or system scope, destination, status, version, checksum, created_at, completed_at, initiated_by

### restore_jobs
- id, backup reference, target scope, status, requested_by, approved_by, audit metadata

## 13. Important constraints and indexes

- All company-owned tables: index company_id.
- Branch-scoped tables: composite indexes company_id + branch_id + date/status.
- Tenant-scoped foreign keys should include company_id where feasible to prevent cross-tenant references.
- Unique company-scoped codes: company_id + code.
- Invoice number uniqueness: company_id + branch_id + invoice_number.
- Idempotency key uniqueness: scoped by company and operation/client as designed.
- Payment allocation totals cannot exceed available unapplied payment or document balance.
- Journal entries must balance.
- Stock movement source references must prevent duplicate posting.
- Restrict hard deletion of posted invoices, payments, journals, and stock movements.

## 14. Schema review required

This is a logical starting point, not a final migration. Before SQL is generated, review:
- GST registration and place-of-supply model.
- Financial-year and invoice numbering rules.
- Unit conversion and stock valuation method.
- Multi-currency need (initially INR).
- Shared vs branch-specific opening balances.
- Offline invoice numbering and legal validity.
- Retention, privacy, and audit policies.
- Provider-specific authentication and encryption requirements.


---

<a id="source-4"></a>

# Source 4: docs/DECISIONS_AND_OPEN_ITEMS.md

# Decisions and Open Items

This file distinguishes confirmed requirements from recommendations and unresolved implementation choices.

## 1. Confirmed by the user

| Topic | Confirmed direction |
|---|---|
| Repository | One repository; use main branch only |
| Product | JayaKumar Bill |
| Platforms | Android native + website + PWA |
| Connectivity | Offline-first; automatic and manual sync |
| Authentication | Google + mobile OTP |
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
| Security | Device management, remote logout, login history, failed-login alerts, audit |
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
- Server-authoritative invoice numbering and financial posting.
- Append-only ledgers for stock and accounting events.
- Local database + durable outbox on each offline-capable client.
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


---

<a id="source-5"></a>

# Source 5: docs/TECH_STACK_EVALUATION.md

# Technology Stack Evaluation — JayaKumar Bill

**Status:** Research-backed proposal; vendor selection is not yet final.  
**Repository rule:** `main` branch only.  
**Last reviewed:** 2026-12-05.

## 1. Product constraints

The stack must support:
- Android native app, responsive website, and installable PWA.
- Shared backend and database across clients.
- Offline-first workflows with controlled synchronization.
- Multi-company and multi-branch isolation.
- Relational financial, inventory, sales, purchase, and audit data.
- Tamil and English UI and invoice output.
- A free-to-start development path, without pretending that all production services are free.
- Maintenance from an Android phone wherever practical.

## 2. Candidate evaluation

| Area | Candidate | Fit and constraints |
|---|---|---|
| Android app | Kotlin + Jetpack Compose | Native Android route. Android's official architecture guidance supports a local database as the source of truth for offline-first apps. |
| Android local data | Room + WorkManager | Room is a structured local database option. WorkManager can run persistent synchronization work when connectivity returns. |
| Website/PWA | Separate responsive web client + service worker + IndexedDB | A service worker can cache app resources; IndexedDB is suitable for larger structured local data. Requires a deliberate sync implementation. |
| Backend/database | Supabase + PostgreSQL (candidate) | Relational fit for ledgers and linked business records. Free plan currently lists 500 MB database, 1 GB storage, 5 GB egress, 50,000 MAU, and pauses free projects after one week of inactivity. Not a guaranteed always-on production tier. |
| Tenant security | PostgreSQL Row Level Security | RLS can enforce row-level access policies. Every exposed table needs deliberate grants and policies; enabling RLS alone is not a complete security design. |
| Push notifications | Firebase Cloud Messaging (candidate) | FCM is listed as no-cost. This does not make WhatsApp messaging or SMS free. |
| Phone OTP | Provider decision pending | Firebase phone authentication is billed per SMS; Supabase advanced phone MFA is not included in its free plan. OTP cost and Indian delivery reliability must be evaluated before choosing. |
| Android distribution | Play Store + signed APK | Google Play Console currently lists a US$25 one-time registration fee. Manual APK distribution remains a separate option, with user trust and update handling to design. |

## 3. Recommended direction (not yet locked)

1. **Android:** Kotlin + Jetpack Compose.
2. **Android offline store:** Room database; background synchronization through WorkManager.
3. **Web/PWA:** Independent responsive web client using service worker caching and IndexedDB for offline-capable data.
4. **Backend candidate:** PostgreSQL, with Supabase evaluated as the first managed option.
5. **Security:** Server-side authorization plus database-level tenant and branch policies. Never rely only on hiding UI controls.
6. **Push:** Evaluate FCM for in-app push notifications.
7. **OTP:** Keep behind an authentication-provider interface until pricing, India SMS delivery, abuse protection, and account-linking behavior are tested.

This direction keeps financial data relational and allows native Android behavior. It also means the Android and web clients need a carefully designed shared API and synchronization contract. The two clients must not independently invent accounting or stock rules.

## 4. Critical cautions

- Supabase Free is suitable for prototyping and early evaluation, not a promise of uninterrupted production hosting. It can pause after inactivity and has small database/storage quotas.
- Supabase Free does not include automatic database backups or phone-based advanced MFA. A separate tested backup and recovery plan is mandatory before real business data is used.
- FCM being no-cost does not make SMS OTP or WhatsApp Business messaging free.
- Offline invoice numbering, payment posting, stock reservation, and journal posting require strict conflict rules. Do not use last-write-wins for financial records.
- A generated UPI QR is not proof that payment was received.
- A Play Store release requires the developer registration fee and identity/account setup.
- All prices, quotas, terms, regional availability, and provider policies must be rechecked before launch.

## 5. Decisions still open

1. Confirm the backend provider after a proof-of-concept and security review.
2. Select OTP/SMS provider after India-specific pricing and delivery testing.
3. Select web framework and hosting after evaluating mobile editing, deployment, server-side API needs, and cost.
4. Define the API and sync protocol before building billing, inventory, or accounting screens.
5. Define server backup, restore drills, retention, and export procedures.
6. Decide which offline operations are allowed for each document type and how invoice numbers are assigned.
7. Decide Play Store launch timing; no paid account should be created without explicit approval.

## 6. Official references

- Android offline-first architecture: https://developer.android.com/topic/architecture/data-layer/offline-first
- Android app architecture: https://developer.android.com/topic/architecture
- PWA offline and service workers: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Offline_and_background_operation
- IndexedDB storage: https://learn.microsoft.com/en-us/microsoft-edge/progressive-web-apps/how-to/offline
- Supabase pricing: https://supabase.com/pricing
- Supabase billing details: https://supabase.com/docs/guides/platform/billing-on-supabase
- Supabase Row Level Security: https://supabase.com/docs/guides/database/postgres/row-level-security
- Firebase pricing and phone authentication: https://firebase.google.com/pricing/
- Firebase Cloud Messaging: https://firebase.google.com/products/cloud-messaging
- Google Play Console registration: https://support.google.com/googleplay/android-developer/answer/6112435

---
**Implementation gate:** No application code, provider account, paid subscription, public deployment, or production customer data should be started until the architecture and operational risks have been reviewed.


---

<a id="source-6"></a>

# Source 6: docs/SECURITY_TENANT_ISOLATION.md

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


---

<a id="source-7"></a>

# Source 7: docs/OFFLINE_SYNC_PROTOCOL.md

# Offline Sync Protocol — JayaKumar Bill

**Status:** Proposed protocol; implementation contract not yet frozen.  
**Branch policy:** `main` only.  
**Clients:** Android native app and web/PWA.

## 1. Goals

- Allow users to continue approved work during temporary network loss.
- Keep one shared server-side business record across devices and branches.
- Prevent duplicate invoices, payments, stock movements, and journal postings.
- Make pending, synced, failed, and conflicting work visible to users.
- Preserve a complete history of financially important changes.

Offline mode is not permission to perform every operation. Each document type needs an explicit offline policy.

## 2. Local data model

Each client maintains:
- A local database (Room on Android; IndexedDB for PWA).
- A durable outbox of pending operations.
- A local copy of permitted reference data and records.
- Sync cursor/version per company and branch scope.
- A conflict queue with human-readable reason and resolution state.

Suggested operation fields:
- `operation_id`: client-generated UUID, unique across retries.
- `company_id`, `branch_id`: requested scope; server revalidates.
- `actor_id`: authenticated user identity; server derives trusted actor from session.
- `entity_type`, `entity_id`, `operation_type`.
- `base_version`: server version the edit was based on.
- `payload`: validated operation data, not an arbitrary database patch.
- `client_created_at`: diagnostic only; not authoritative for accounting order.
- `status`: pending, sending, synced, failed, conflict.
- `attempt_count`, `last_error_code`.

## 3. Sync lifecycle

1. User creates or edits a locally permitted draft.
2. Client commits the local change and outbox operation in one local database transaction.
3. UI shows a clear pending-sync state.
4. When connectivity is available, client sends operations in dependency order.
5. Server authenticates and re-authorizes the user, company, branch, and action.
6. Server validates the payload and checks the idempotency key.
7. Server applies the operation in a database transaction and returns the canonical record, version, and server timestamp.
8. Client marks the operation synced and reconciles the canonical server result into local storage.
9. Client fetches changes after its last successful cursor.
10. Any rejected or conflicting operation remains visible with a safe retry or resolution path.

A timeout after a server commit must be safe: retrying the same `operation_id` must return the original result, not create a second transaction.

## 4. Idempotency and ordering

- Every mutation request must carry a stable idempotency key.
- Server stores the key, tenant scope, request hash, result reference, and processing status.
- Reuse of the same key with a different payload must be rejected.
- Related operations must declare dependencies (for example, invoice draft before invoice posting; GRN before stock receipt).
- Server timestamps and server-assigned sequence/version determine authoritative order.
- Client clocks are not trusted for legal or financial ordering.

## 5. Conflict strategy by data type

| Data type | Offline policy | Conflict rule |
|---|---|---|
| Product description and non-critical settings | Draft/edit may be offline | Version check; show field-level conflict where practical |
| Customer/supplier contact details | Limited offline edit | Version check; review conflicting fields |
| Quotation and sales order drafts | Offline draft allowed | Merge only safe independent fields; otherwise manual resolution |
| Posted invoice and invoice number | No final offline posting by default | Server-authoritative number and posting transaction |
| Payment receipt/allocation/refund | Restricted; queue only if policy explicitly permits | Idempotent server transaction; never silently overwrite |
| Stock movement/adjustment/transfer | Draft or request may be offline | Server validates available quantity and transfer state; conflicts require review |
| General journal and period close | No offline posting by default | Server validation, approval, and period-lock checks |
| Reports and dashboards | Cached snapshot may be shown | Clearly display last-sync time and stale-data status |

## 6. Invoice numbering

Recommended default:
- Server allocates the final invoice number inside the same transaction that posts the invoice.
- Number scope is company + branch + financial year + configured series.
- Database uniqueness constraint prevents duplicates.
- Canceled numbers are never reused.
- Offline-created documents remain drafts with a temporary local reference until the server allocates a final number.

This means the product must not claim that a final legal invoice can always be issued offline. A different offline numbering scheme would need explicit accounting/legal review and a separate design.

## 7. Stock consistency

- Do not treat a cached stock balance as guaranteed available stock.
- Offline sales may be recorded as drafts or pending submission according to company policy.
- Server validates stock at posting time.
- Transfers follow request → approval → dispatch → received confirmation.
- Each confirmed stock movement is immutable and traceable.
- Concurrent sales or adjustments can cause a conflict; show the user the server quantity and require an allowed resolution.

## 8. Pull synchronization

- Use a monotonically increasing server change cursor or equivalent change-feed token.
- Fetch changes in bounded pages.
- Apply each page transactionally to local storage before advancing the local cursor.
- Enforce tenant and branch authorization on every pull.
- Support tombstones/archival markers so deleted or hidden records do not reappear from stale local copies.
- On membership revocation or branch-access removal, stop sync for that scope and clear or quarantine cached data according to the data-retention policy.

## 9. Retry and user experience

- Retry transient network/server errors with exponential backoff and jitter.
- Do not endlessly retry validation or authorization failures.
- Display pending count, last successful sync, failed items, and conflict count.
- Provide manual retry for safe transient failures.
- Never display “Synced” until the server confirms the operation.
- Avoid duplicate user actions while a critical posting operation is in progress.

## 10. Required tests

- Same operation submitted repeatedly and concurrently.
- Network disconnect before request, during request, and after server commit.
- App termination during local write and during sync.
- Two devices editing the same record.
- Two branches changing related inventory concurrently.
- User role or branch access revoked while offline.
- Financial year boundary and concurrent invoice numbering.
- Duplicate payment callbacks or repeated payment submissions.
- Partial page pull, cursor persistence, and tombstone handling.
- Device clock skew and timezone changes.

## 11. Open decisions

1. Which document types can be created, edited, approved, and posted offline?
2. Should offline sales be drafts only, or can a company enable a controlled pending-sale mode?
3. How should cached customer and product data be expired and purged after access revocation?
4. What sync frequency and battery/data limits should apply?
5. What are the final API endpoints, event envelope, cursor semantics, and version-conflict response format?

**Release gate:** Do not implement billing, stock, or accounting posting until the API contract, idempotency, conflict rules, and offline permissions are agreed and tested.


---

<a id="source-8"></a>

# Source 8: docs/API_DESIGN_BASELINE.md

# API Design Baseline — JayaKumar Bill

**Status:** Proposed contract outline; endpoint details are not frozen.  
**Branch policy:** `main` only.  
**Clients:** Android native app and responsive web/PWA.  
**Backend:** Provider-neutral API; PostgreSQL/Supabase remains a candidate, not a final selection.

## 1. API principles

- All protected endpoints require authenticated sessions.
- Server derives the actor from the verified session; never trust a client-supplied actor ID.
- Every tenant-owned request is authorized against company membership, branch assignment, and action permission.
- Use HTTPS only.
- Version the public API under `/api/v1`.
- Use stable resource IDs; never expose sequential database IDs as authorization.
- Use decimal-safe strings or integer minor units for money. Define currency and rounding rules centrally.
- Use idempotency keys for all retryable financial and stock mutations.
- Use optimistic concurrency with record versions for mutable drafts.
- Return structured error codes; do not leak SQL, stack traces, secrets, or cross-tenant record existence.
- Keep business rules on the server. Clients may validate for usability but cannot be authoritative.

## 2. Request conventions

Protected request context:
- Authenticated session.
- Selected `company_id` and optional `branch_id` as requested scope only.
- `Idempotency-Key` for mutation operations where retries are possible.
- `If-Match` or an explicit `base_version` for versioned updates.
- Request/correlation ID generated by client or gateway.

The server must validate all scope and permission values independently.

## 3. Response envelope

Success responses should use a consistent shape:
- `data`: resource or result.
- `meta`: pagination, server timestamp, version, or sync cursor when relevant.
- `request_id`: support and audit correlation.

Error responses should use:
- `error.code`: stable machine-readable code.
- `error.message`: safe user-readable message.
- `error.details`: optional field-level validation errors.
- `request_id`: correlation reference.

Never return internal exception text or sensitive authorization details.

## 4. Initial endpoint groups

| Area | Example routes | Notes |
|---|---|---|
| Identity | `POST /auth/session`, `POST /auth/logout`, `GET /me` | Provider-specific login exchange; session revocation |
| Companies | `GET /companies`, `POST /companies`, `GET /companies/{id}` | Only companies the user belongs to |
| Memberships | `GET /companies/{id}/members`, `POST /companies/{id}/invitations` | Role and membership management |
| Branches | `GET /companies/{id}/branches`, `POST /companies/{id}/branches` | Branch-scoped authorization |
| Products | `GET /products`, `POST /products`, `PATCH /products/{id}` | Versioned master data |
| Inventory | `GET /stock-balances`, `POST /stock-adjustments`, `POST /stock-transfers` | Immutable stock movement events |
| Sales | `POST /quotations`, `POST /sales-orders`, `POST /invoices`, `POST /invoices/{id}/post` | Draft creation separate from posting |
| Purchases | `POST /purchase-orders`, `POST /grns`, `POST /supplier-invoices` | Received quantities verified before stock posting |
| Payments | `POST /payments`, `POST /payments/{id}/allocations`, `POST /refunds` | Idempotent, auditable financial operations |
| Parties | `GET /customers`, `GET /suppliers`, `GET /party-ledgers/{id}` | Company and branch access rules |
| Accounting | `GET /accounts`, `POST /journal-entries`, `POST /journal-entries/{id}/post` | Balanced journals and period controls |
| Expenses | `GET /expenses`, `POST /expenses`, `POST /expenses/{id}/approve` | Approval and attachment rules |
| Reports | `GET /reports/sales`, `GET /reports/stock`, `GET /reports/financial` | Permission-checked and date-filtered |
| Notifications | `GET /notifications`, `POST /notifications/{id}/read` | Role and branch scoped |
| Sync | `POST /sync/push`, `GET /sync/pull?cursor=...` | Idempotent operations and opaque server cursor |
| Import/export | `POST /imports`, `GET /exports/{id}` | Async jobs, validation, audit |
| Backups | `POST /backups`, `GET /backups`, `POST /backups/{id}/restore` | Privileged and audited; provider-specific |

These are route examples to guide contract work, not implemented endpoints.

## 5. Critical mutation workflows

### Invoice posting
1. Client submits a draft ID, requested branch, expected version, and idempotency key.
2. Server validates membership, permissions, financial year, customer, line items, tax calculations, and stock policy.
3. Server allocates the final invoice number within a database transaction.
4. Server creates immutable invoice posting records and the corresponding accounting/stock events according to configured policy.
5. Server returns the canonical invoice, final number, version, and server timestamp.
6. Retrying the same idempotency key returns the original result.

### Payment receipt
1. Validate payment method, amount, currency, party, branch, and allocation targets.
2. Verify the payment operation is not a duplicate.
3. Record receipt and allocations atomically.
4. Post corresponding ledger entries exactly once.
5. For UPI QR, do not mark paid solely because a QR was generated; payment confirmation must come from a trusted verification process or authorized manual confirmation.

### Stock transfer
1. Create transfer request.
2. Validate source and destination branches within the same company.
3. Apply approval policy.
4. Record dispatch movement.
5. Confirm receipt and record destination movement.
6. Preserve transfer history and discrepancies.

## 6. Pagination, filtering, and exports

- Use cursor pagination for large lists and sync feeds.
- Set bounded page sizes and maximum date ranges.
- Validate sort and filter fields against allowlists.
- Apply tenant and branch authorization before filtering or aggregation.
- Large PDF/Excel exports should run as background jobs and be re-authorized at download time.
- Log bulk export actions.

## 7. Error code families

Examples:
- `AUTH_REQUIRED`, `SESSION_REVOKED`
- `TENANT_ACCESS_DENIED`, `BRANCH_ACCESS_DENIED`, `PERMISSION_DENIED`
- `VALIDATION_FAILED`, `RESOURCE_NOT_FOUND`
- `VERSION_CONFLICT`, `IDEMPOTENCY_KEY_REUSED`
- `INSUFFICIENT_STOCK`, `PERIOD_LOCKED`, `INVOICE_NUMBER_CONFLICT`
- `SYNC_CURSOR_EXPIRED`, `SYNC_OPERATION_REJECTED`
- `RATE_LIMITED`, `SERVICE_UNAVAILABLE`

The API should not reveal whether a resource exists in another tenant.

## 8. Contract and test requirements

Before application modules are built:
- Define JSON schemas for request and response bodies.
- Define permission matrix per endpoint and action.
- Define tax, rounding, currency, and financial-year rules.
- Define idempotency storage and retention.
- Define sync cursor format and expiry behavior.
- Generate API documentation from the contract.
- Add integration tests for tenant isolation, branch isolation, duplicate retries, version conflicts, and transaction rollback.
- Test Tamil/English validation and error messages on both clients.

## 9. Open decisions

1. REST contract format and API documentation tooling.
2. Exact auth/session provider and cookie/token design.
3. Final API hosting and deployment architecture.
4. Tax calculation and rounding rules reviewed by a qualified GST/accounting professional.
5. Offline mutation permissions per document type.
6. Rate limits, file upload limits, and export retention.

**Implementation gate:** Do not start production billing or accounting screens until critical endpoint contracts and server-side transaction tests are defined.


---

<a id="source-9"></a>

# Source 9: docs/IMPLEMENTATION_ROADMAP.md

# Implementation Roadmap — JayaKumar Bill

**Status:** Proposed phased roadmap; schedule and staffing are not committed.  
**Branch policy:** `main` only.  
**Working constraint:** Project maintenance should be practical from an Android phone.

## 1. Delivery principles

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


---

<a id="source-10"></a>

# Source 10: docs/POC_TEST_PLAN.md

# Proof-of-Concept Test Plan — JayaKumar Bill

**Status:** Proposed test plan; no application code or provider project has been created.  
**Branch policy:** `main` only.  
**Purpose:** Prove the highest-risk architecture requirements before building ERP modules.

## 1. What this PoC must prove

1. Two companies cannot read or modify each other's data.
2. Branch-restricted staff cannot access unassigned branches.
3. An offline client can safely queue a permitted draft and sync it later.
4. Repeating the same request does not create duplicate records.
5. Conflicting edits are detected and presented for resolution.
6. Final invoice numbering is allocated by the server at posting time.
7. Payment and stock operations are atomic and auditable.

The PoC uses synthetic data only. It must not contain real customer, supplier, employee, bank, or tax records.

## 2. Candidate stack for the PoC

| Layer | Candidate | PoC purpose |
|---|---|---|
| Android | Kotlin + Jetpack Compose | Native Android client |
| Android local storage | Room | Offline draft and outbox persistence |
| Background sync | WorkManager | Retry sync when network becomes available |
| Web/PWA | Responsive web client + IndexedDB | Verify shared API and browser-side offline storage |
| Backend/database | PostgreSQL; Supabase as a candidate host | Test tenant policies, transactions, and relational constraints |
| Push | Firebase Cloud Messaging | Test push delivery separately from business transaction processing |
| Authentication | Google OAuth first; OTP provider remains undecided | Test identity and membership flow without committing to paid SMS |

Provider choice is provisional. Supabase Free currently advertises 500 MB database, 1 GB storage, 5 GB egress, and 50,000 monthly active users; it can pause projects after a week of low activity and does not include automatic backups. This is a prototype constraint, not a production guarantee. See https://supabase.com/pricing and https://supabase.com/docs/guides/platform/free-project-pausing.

Firebase Cloud Messaging is listed as no-cost. Firebase phone authentication SMS is billed per sent SMS on the pay-as-you-go plan; therefore OTP must be budgeted separately. See https://firebase.google.com/products/cloud-messaging and https://firebase.google.com/pricing/.

## 3. Synthetic test fixture

Create only fictional data:
- Company A: `POC-A`; Branch A1 and Branch A2.
- Company B: `POC-B`; Branch B1.
- User A Owner: all Company A branches.
- User A Staff: Branch A1 only.
- User B Owner: Company B only.
- One fictional product per company with independent SKU and stock.
- One draft quotation per company.

Never use a real GSTIN, phone number, bank account, customer name, or business invoice.

## 4. Test cases and acceptance criteria

| ID | Test | Expected result |
|---|---|---|
| POC-01 | Company A user requests Company B product by ID | Denied; response does not disclose whether foreign record exists |
| POC-02 | Company A staff requests Branch A2 data | Denied |
| POC-03 | Company A owner requests Branch A2 data | Allowed |
| POC-04 | User submits a draft while offline | Saved locally as pending; no false “synced” status |
| POC-05 | Network returns and sync retries | Server accepts operation once; local state becomes synced |
| POC-06 | Same operation ID submitted twice | Same canonical result returned; no duplicate record |
| POC-07 | Same idempotency key reused with changed payload | Rejected |
| POC-08 | Two devices edit the same draft version | Version conflict detected; no silent overwrite |
| POC-09 | Draft invoice is posted twice due to retry | One posted invoice and one final invoice number |
| POC-10 | Two invoices post concurrently in same branch/FY | Unique server-assigned numbers; no duplicate sequence |
| POC-11 | Payment receipt request is retried | One receipt and one accounting posting |
| POC-12 | User loses branch membership while offline | Next sync is denied; revoked scope is purged/quarantined according to policy |
| POC-13 | Synthetic backup restored to a clean test environment | Counts, relationships, and audit trail reconcile |

## 5. Suggested PoC sequence

### Step A — Backend and security
- Create a disposable development environment only after provider choice and account access are explicitly approved.
- Implement the smallest schema: companies, branches, users/memberships, products, and audit events.
- Add database constraints and tenant/branch access policies.
- Run POC-01 through POC-03 before building client screens.

### Step B — Idempotent API
- Implement one draft-create endpoint and one sync endpoint.
- Store operation ID, payload hash, result reference, and processing state.
- Run POC-05 through POC-08.

### Step C — Android offline slice
- Persist a fictional product draft and outbox operation in Room in one local transaction.
- Schedule retry with WorkManager.
- Show pending, syncing, synced, failed, and conflict states.
- Run POC-04 through POC-08 with airplane mode and app restarts.

### Step D — Financial posting simulation
- Implement a test-only invoice draft and posting transaction.
- Allocate final invoice number on the server inside the posting transaction.
- Simulate duplicate retries and concurrent posting.
- Implement a test payment receipt and balanced journal entry.
- Run POC-09 through POC-11.

### Step E — Recovery and review
- Export and restore synthetic test data.
- Verify relationships and audit records.
- Run POC-12 and POC-13.
- Review cost, security, operational limits, and device testing before deciding whether to retain the provider.

## 6. Go / no-go gate

**Go only if:**
- All tenant and branch denial tests pass.
- Idempotency and concurrency tests pass.
- Offline retries do not duplicate financial or stock events.
- Invoice numbering is unique under concurrent posting.
- Backup restoration is demonstrated.
- Estimated recurring costs and provider limits are understood.

**No-go if:**
- Tenant isolation depends only on client-side filters.
- Any service-role or secret key is present in client code.
- Retried requests can duplicate invoices, payments, stock, or journals.
- Financial posting can silently overwrite another transaction.
- There is no successful restore test.

## 7. Current project state

- Documentation baseline: created in repository.
- Stack evaluation: recorded as a provisional proposal.
- Security, sync, API, and roadmap documents: created as design baselines.
- PoC code: not started.
- Provider accounts: not created by this plan.
- Paid services, Play Console registration, public deployment, and real data: not authorized by this plan.

**Next action:** Review this test plan and then implement only the smallest security-first backend proof, after the provider decision is approved.


---

<a id="source-11"></a>

# Source 11: docs/BACKEND_PROVIDER_COMPARISON.md

# Backend Provider Comparison — JayaKumar Bill

**Review date:** 2026-12-05  
**Status:** Research comparison; no provider selected and no account created.  
**Branch policy:** `main` only.

## 1. Requirements that matter most

JayaKumar Bill needs relational transactions, multi-company isolation, branch-level permissions, a shared API for Android and web/PWA, reliable backups, and an offline sync service. A free tier is useful for a synthetic proof-of-concept, but it is not automatically suitable for live billing or accounting.

## 2. Current provider comparison

| Provider | Current free-tier facts from official sources | Strength for this project | Important limitation |
|---|---|---|---|
| Supabase | $0; 500 MB database, 1 GB file storage, 5 GB egress, 50,000 MAU; free projects pause after one week of inactivity | PostgreSQL plus integrated Auth, Storage, APIs, and database Row Level Security make a small tenant-isolation PoC straightforward | No automatic backups on Free; project pausing; small quotas; production reliability requires paid plan and separate recovery design |
| Neon | Free plan announcement (Oct 2, 2026): 1 GB storage/project, 100 CU-hours/project/month, up to 2 CU autoscaling, 10 branches, 6-hour instant restore; Managed Better Auth up to 60,000 MAU and 5 GB object storage are also announced | PostgreSQL-focused option; generous experiment/project capacity; useful when the team wants to own more of the API/application layer | It is not automatically a full Supabase replacement; verify current product availability, authentication features, backup/restore guarantees, and regional requirements before relying on it |
| Render | Free web services spin down after 15 minutes idle; free Postgres is 1 GB and expires after 30 days | Can preview a backend service and test deployment mechanics | Official docs explicitly say free instances are not for production; database expiry makes it unsuitable for retaining PoC or business data without paid upgrade/export |

## 3. Recommendation

### For a synthetic security-first PoC: Supabase is the first candidate to test

Reason:
- PostgreSQL fits financial and inventory relationships.
- Integrated authentication and database RLS reduce the number of moving parts in the first isolation test.
- A small two-company test can be run without committing to a production subscription.

This is a **PoC recommendation only**, not final production vendor approval.

### Keep Neon as the second candidate

Neon's announced Free plan is attractive for PostgreSQL experimentation. It may be a better fit if we choose to build and operate more of the backend ourselves. Before selecting it, validate the current auth offering, function runtime, data access controls, backup/restore semantics, and operational pricing in a disposable test.

### Do not use Render Free Postgres for retained project data

Its official documentation states that Free Postgres expires 30 days after creation. It can be used for a short throwaway demo only, not for our persistent PoC data or any business records.

## 4. What must be tested before provider approval

1. Create only fictional Company A and Company B records.
2. Verify RLS/authorization blocks cross-company reads and writes.
3. Verify branch-restricted access.
4. Verify a server-side transaction can atomically write an invoice test record and journal test rows.
5. Verify duplicate idempotency keys cannot duplicate a transaction.
6. Export and restore synthetic data into a clean environment.
7. Measure actual cold-start/idle behavior, request latency, and free-tier quotas.
8. Confirm data region, privacy terms, deletion/export behavior, and service status.
9. Confirm a migration path to standard PostgreSQL without vendor-specific business logic.

## 5. Costs and service boundaries

- SMS OTP is not free by default. Firebase pricing states Phone Auth is billed per SMS sent.
- Firebase Cloud Messaging is listed as no-cost, but that does not cover WhatsApp Business messages or SMS.
- Google Play Console registration has a separate fee if/when a Play Store release is approved.
- Production needs a budget for always-on compute, database, backups, storage, domain, messaging, monitoring, and support.
- No paid account or plan should be started without explicit user approval.

## 6. Decision status

- **PoC first candidate:** Supabase Free, using synthetic data only, subject to user approval before account/project creation.
- **Alternative:** Neon Free, pending feature and operational verification.
- **Not recommended for retained data:** Render Free Postgres.
- **Production selection:** Open; decide only after PoC results, backup restore test, security review, and a realistic monthly cost estimate.

## 7. Official sources

- Supabase pricing: https://supabase.com/pricing
- Supabase free-project pausing: https://supabase.com/docs/guides/platform/free-project-pausing
- Supabase billing details: https://supabase.com/docs/guides/platform/billing-on-supabase
- Neon Free plan update, Oct 2, 2026: https://neon.com/blog/neon-free-plan-1-gb-per-project
- Render free service limits: https://render.com/docs/free
- Firebase pricing / Phone Auth SMS: https://firebase.google.com/pricing/
- Firebase Cloud Messaging: https://firebase.google.com/products/cloud-messaging

**Gate:** This comparison does not authorize account creation, paid usage, public deployment, or production data migration.


---

<a id="source-12"></a>

# Source 12: docs/SUPABASE_POC_SCHEMA_RLS.md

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


---

<a id="source-13"></a>

# Source 13: docs/POC_SQL_REVIEW.md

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


---

<a id="source-14"></a>

# Source 14: docs/ROLE_PERMISSION_MATRIX.md

# JayaKumar Bill — Role-Based Permission Matrix (PoC baseline)

**Status:** Proposed baseline for review; not yet implemented in SQL or application code.
**Scope:** Company-level roles and branch-scoped access for the first security PoC.
**Principle:** Deny by default. A user must have an active company membership, an active company, the required permission, and (where applicable) access to the selected branch.

## 1. Roles

| Role code | Intended responsibility |
|---|---|
| owner | Company owner; full company oversight and owner-level security settings |
| admin | Day-to-day administration; manages operational users and configuration within delegated authority |
| manager | Operational oversight for assigned branch(es); approvals only where explicitly granted |
| accountant | Financial records, receipts/payments, ledgers and financial reports; no stock-master administration by default |
| billing_staff | Customer billing, invoice preparation and permitted receipts; no accounting configuration or staff administration |
| stock_manager | Product master and inventory operations for assigned branch(es); no financial/accounting administration by default |

Custom roles are a later capability. The PoC must not treat an unknown role code as an allowed role.

## 2. Permission key

- **A** — Allow within assigned company/branch scope.
- **C** — Conditional: allow only with explicit permission, approval workflow, or ownership constraint described below.
- **D** — Deny by default.
- **—** — Not applicable in this PoC.

This is a proposed default matrix, not a final legal/accounting policy. Company owners may configure safe delegated permissions later, but users must never grant themselves permissions.

## 3. Proposed default matrix

| Capability | Owner | Admin | Manager | Accountant | Billing staff | Stock manager |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| View company profile | A | A | A | A | A | A |
| Edit company identity / GST settings | A | C | D | D | D | D |
| Create / deactivate branches | A | C | D | D | D | D |
| View assigned branch data | A | A | A | A | A | A |
| View all branches | A | C | D | C | D | D |
| Invite / deactivate staff | A | C | D | D | D | D |
| Assign roles / branch access | A | C | D | D | D | D |
| View product catalogue | A | A | A | A | A | A |
| Create / edit product master | A | A | C | D | D | A |
| Archive product (no hard delete) | A | C | C | D | D | C |
| View stock balances / movement | A | A | A | C | C | A |
| Record stock receipt / issue / adjustment | A | C | C | D | D | A |
| Approve stock adjustment / transfer | A | C | C | D | D | C |
| Create quotation / sales order | A | A | A | C | A | D |
| Create / post sales invoice | A | A | A | C | A | D |
| Cancel invoice with reason | A | C | C | C | D | D |
| Delete / purge invoice | D | D | D | D | D | D |
| Record customer receipt | A | A | A | A | C | D |
| Issue refund / credit note | A | C | C | C | D | D |
| Create purchase order | A | A | C | C | D | C |
| Record supplier invoice / GRN | A | C | C | A | D | C |
| Record supplier payment | A | C | D | A | D | D |
| Create / edit journal entry | A | D | D | A | D | D |
| Approve / lock accounting period | A | D | D | C | D | D |
| View financial reports | A | C | C | A | D | D |
| View sales / operational reports | A | A | A | C | C | C |
| Manage expense entries | A | C | C | A | D | D |
| Approve expenses | A | C | C | C | D | D |
| Export data | A | C | C | C | C | C |
| Manage invoice templates | A | C | C | D | D | D |
| View audit history | A | C | C | C | D | C |
| Manage security / 2FA policy | A | C | D | D | D | D |
| Manage backup / restore | A | C | D | D | D | D |

## 4. Mandatory guardrails

1. **Company isolation:** No role can access a different company without a separate active membership.
2. **Branch isolation:** Non-owner/admin roles see only branches explicitly assigned to them. Owner sees all active branches. Admin's all-branch access is conditional and must be explicitly granted.
3. **Server-side enforcement:** UI visibility is not authorization. Every API operation and database write must validate permissions server-side and through database policies.
4. **No self-promotion:** A user cannot grant or change their own role, company membership, or branch assignment.
5. **Invoice integrity:** Posted invoice numbers are never reused. Cancel with reason and immutable audit trail. Hard delete/purge is denied by default.
6. **Financial integrity:** Posted payments and journal entries are corrected through reversal/adjustment workflows, not silent edits or deletes.
7. **Approval separation:** Where approval is required, the person who creates a transaction should not approve their own transaction unless a documented owner override is used and audited.
8. **Custom roles:** Unknown/custom role codes are denied until an explicit permission set exists and has been tested.
9. **Sensitive operations:** Export, refund, period lock, backup restore, staff role changes and company suspension require audit events.
10. **Authentication:** Owner/Admin strong authentication is mandatory; recovery and break-glass flows remain separate design decisions.

## 5. PoC implementation boundary

For the current PoC, implement only these permissions first:

- `company.read`
- `branch.read_assigned`
- `branch.read_all`
- `product.read`
- `product.create`
- `product.update`

Suggested mapping for the initial product test:

| Role | product.read | product.create | product.update |
|---|:---:|:---:|:---:|
| owner | A | A | A |
| admin | A | A | A |
| manager | A | C | C |
| accountant | A | D | D |
| billing_staff | A | D | D |
| stock_manager | A | A | A |

For this first PoC, conditional manager product write permissions should remain **denied** until the manager permission is explicitly enabled. The SQL must enforce the selected policy; the table above does not itself grant access.

## 6. Decisions still required

- Should Admin automatically see every branch, or only branches explicitly assigned?
- Can Manager create/edit product master, or only request changes?
- Can Billing Staff record receipts, or should all receipts be handled by Accountant/Manager?
- Which roles may approve stock adjustments, refunds, expenses and purchase orders?
- Should branch managers see branch-level financial reports?
- What approval thresholds (amounts) apply to refunds, expenses, discounts and stock adjustments?
- Who can export customer and financial data?
- What exact permissions should custom roles support?

## 7. Release gate

Do not implement this matrix as production authorization until the owner confirms the open decisions. For the PoC, use the narrow initial permission subset above and test every role with positive and negative cases. No SQL has been changed or deployed by this document.


---

<a id="source-15"></a>

# Source 15: docs/POC_ROLE_PERMISSION_TESTS.md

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


---

<a id="source-16"></a>

# Source 16: docs/SUPABASE_BACKEND_SETUP_PLAN.md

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


---

<a id="source-17"></a>

# Source 17: docs/BACKEND_ENVIRONMENT_API_BOUNDARY.md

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


---

<a id="source-18"></a>

# Source 18: docs/API_CONTRACT_PHASE_1.md

# API Contract — Phase 1
## Company Registration, Owner Membership, Branches, and Product Catalogue

**Status:** Proposed API contract for review. These endpoints are not implemented.
**Repository:** `jayakumartech/JayaKumar-bill`
**Branch:** `main`
**API base path:** `/api/v1`

## 1. Scope

This first vertical slice defines:
1. Company registration.
2. Owner identity and company membership creation.
3. Branch creation and listing.
4. Product catalogue creation, reading, and updating.

Out of scope:
- Live authentication provider configuration.
- Actual Supabase project creation.
- SQL migrations for these domain tables.
- GST filing/compliance certification.
- Barcode printing, purchase entry, stock movement, and invoice posting.
- Production deployment.

All examples below are illustrative. IDs, tokens, and values are placeholders.

## 2. Shared API rules

### Authentication
- All endpoints except the explicitly public registration initiation require a valid authenticated session.
- A verified identity must be established before an owner membership is activated.
- The server derives the user identity from the verified session. Never accept an arbitrary `user_id` from the client as proof of identity.

### Tenant and branch scope
- Every company-owned resource is scoped to a company.
- Branch-scoped operations require active access to the target branch.
- The server verifies membership and permissions for every request.
- Client-supplied `company_id`, `branch_id`, and role values are context hints only; they are never authorization proof.
- Cross-company access must be denied even if the caller changes an ID in the request.

### Common headers
```http
Authorization: Bearer <verified-user-session>
Content-Type: application/json
Accept: application/json
X-Correlation-ID: <optional-client-generated-id>
Idempotency-Key: <required-for-retryable-create-or-post>
```

The server should generate a correlation ID when one is not supplied. Idempotency keys must be scoped to the authenticated actor and relevant operation.

### Common response shape
Success:
```json
{
  "data": {},
  "meta": {
    "requestId": "req_example",
    "apiVersion": "v1"
  }
}
```

Error:
```json
{
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "The request contains invalid fields.",
    "fieldErrors": [
      { "field": "name", "code": "REQUIRED" }
    ]
  },
  "meta": {
    "requestId": "req_example",
    "apiVersion": "v1"
  }
}
```

Do not return stack traces, SQL text, secrets, OTP values, or internal provider responses.

## 3. Company registration

### Endpoint

`POST /api/v1/companies/registration-requests`

Authentication: verified signed-in user required.

Purpose: create a company registration request associated with the currently authenticated user. This is not a client-side direct insert into privileged membership tables.

Example request:
```json
{
  "company": {
    "name": "Sri Devi Metals & Furniture",
    "legal_name": null,
    "gstin": null,
    "business_type": "retail",
    "address": {
      "line1": "Example address",
      "line2": null,
      "city": "Kallakurichi",
      "district": "Kallakurichi",
      "state": "Tamil Nadu",
      "postal_code": "606202",
      "country": "IN"
    },
    "preferred_language": "ta",
    "timezone": "Asia/Kolkata"
  },
  "initial_branch": {
    "name": "Main Branch",
    "code": "MAIN",
    "address": null
  }
}
```

Notes:
- The example is illustrative; it is not a claim that this company has been registered.
- GSTIN is optional at registration and may be added later after validation.
- Do not assume a GSTIN is valid merely because it matches a string pattern. Validate format and, where required, use an authoritative verification process.
- Company and initial branch creation should be atomic or recoverable as one registration workflow.
- A unique company identifier must be generated by the server.
- Registration status may be `pending_approval`, `active`, or `rejected` according to the configured onboarding policy.
- Self-registration with optional admin approval is a product requirement; the approval policy and who can approve a first company are still open decisions.
- Do not activate privileged membership before identity verification and the required approval checks.

Example response:
```json
{
  "data": {
    "registration_id": "reg_example",
    "company_id": "cmp_example",
    "status": "pending_approval",
    "created_at": "2026-12-06T10:00:00Z"
  },
  "meta": {
    "requestId": "req_example",
    "apiVersion": "v1"
  }
}
```

Possible errors:
- `UNAUTHENTICATED`
- `VALIDATION_FAILED`
- `DUPLICATE_REGISTRATION`
- `APPROVAL_REQUIRED`
- `RATE_LIMITED`

## 4. Owner membership and registration status

### Get current user's memberships

`GET /api/v1/me/company-memberships`

Returns only memberships belonging to the authenticated user.

Example response:
```json
{
  "data": [
    {
      "company_id": "cmp_example",
      "company_name": "Example Company",
      "role": "owner",
      "status": "active",
      "branch_access": "all"
    }
  ],
  "meta": {
    "requestId": "req_example",
    "apiVersion": "v1"
  }
}
```

### Get registration request status

`GET /api/v1/companies/registration-requests/{registration_id}`

The server must verify that the authenticated user is allowed to view this request. A guessed registration ID must not reveal another user's company details.

### Owner membership rules

- The authenticated user who submits a valid first-company registration is the proposed owner.
- The server creates the owner membership only after the required identity and approval checks.
- The client cannot assign itself the `owner` role.
- Membership changes must be audited.
- Owner membership cannot be removed through ordinary client-side membership editing.
- Recovery and transfer of company ownership require a separately reviewed secure workflow; not part of this phase.

## 5. Branches

### Create branch

`POST /api/v1/companies/{company_id}/branches`

Permission: company owner or a role explicitly granted branch-management permission.

Example request:
```json
{
  "name": "Kallakurichi Main",
  "code": "KAL-MAIN",
  "address": {
    "line1": "Example address",
    "city": "Kallakurichi",
    "state": "Tamil Nadu",
    "postal_code": "606202",
    "country": "IN"
  },
  "is_central_warehouse": false
}
```

Rules:
- The company scope is verified from the authenticated membership, not trusted from the path alone.
- Branch code must be unique within its company.
- A branch cannot be created for another tenant by changing the path ID.
- Creating a branch must generate an audit event.
- Central warehouse behavior and whether a company can have more than one warehouse require a final business rule; this contract does not assume a limit.

### List branches

`GET /api/v1/companies/{company_id}/branches`

Rules:
- Owner may view all active branches in their company.
- Other roles may view only branches allowed by their membership and permissions.
- Inactive branches should be excluded by default; an explicit authorized filter may include them.

Example response:
```json
{
  "data": [
    {
      "branch_id": "br_example",
      "name": "Kallakurichi Main",
      "code": "KAL-MAIN",
      "status": "active",
      "is_central_warehouse": false
    }
  ],
  "meta": {
    "requestId": "req_example",
    "apiVersion": "v1"
  }
}
```

## 6. Product catalogue

### Create product

`POST /api/v1/companies/{company_id}/products`

Permission: product-create permission within the authorized company/branch scope.

Example request:
```json
{
  "product_code": "CHAIR-001",
  "sku": "CHAIR-001",
  "name": "Example Chair",
  "description": null,
  "category_id": null,
  "brand": null,
  "base_unit": "piece",
  "purchase_price": "450.00",
  "selling_price": "650.00",
  "wholesale_price": null,
  "hsn_code": null,
  "gst_rate": null,
  "barcode": null,
  "track_stock": true,
  "minimum_stock": "2.000"
}
```

Rules:
- Monetary values and quantities use decimal-safe strings or a documented decimal representation; never calculate financial totals using binary floating-point.
- Currency defaults to INR at company level only if that is an approved setting; otherwise require an explicit company currency.
- GST/HSN values must be validated against the company's configured tax rules. This API does not certify tax compliance.
- Product code/SKU uniqueness scope must be defined. Proposed default: unique within a company, with branch stock tracked separately.
- Product catalogue identity is company-wide; branch stock balances and movements are separate records.
- Creating a catalogue item does not silently create opening stock. Opening stock must be recorded through a separately audited stock-opening operation.
- Product create/update requires the server-side role/permission check established in the role matrix.

### List products

`GET /api/v1/companies/{company_id}/products?limit=50&cursor={cursor}`

Supported filters may include:
- `search`
- `category_id`
- `status`
- `updated_after`

Rules:
- Enforce company isolation on every query.
- Validate pagination bounds on the server.
- Do not expose products belonging to another company.
- Return a stable cursor rather than relying on offset pagination for large, changing catalogues.

Example response:
```json
{
  "data": [
    {
      "product_id": "prd_example",
      "product_code": "CHAIR-001",
      "name": "Example Chair",
      "base_unit": "piece",
      "selling_price": "650.00",
      "track_stock": true,
      "version": 1,
      "status": "active"
    }
  ],
  "meta": {
    "requestId": "req_example",
    "apiVersion": "v1",
    "nextCursor": null
  }
}
```

### Get product

`GET /api/v1/companies/{company_id}/products/{product_id}`

The server verifies the product belongs to the requested company and the caller has read permission.

### Update product

`PATCH /api/v1/companies/{company_id}/products/{product_id}`

Example request:
```json
{
  "name": "Updated Chair Name",
  "selling_price": "675.00",
  "expected_version": 1
}
```

Rules:
- Partial update only; omitted fields remain unchanged.
- Require an expected version or equivalent concurrency token.
- If the stored version has changed, return `VERSION_CONFLICT`.
- Do not permit changing the product's company ownership through an update.
- Product archival is preferred over hard deletion where referenced by historical transactions.
- Stock quantity must not be edited directly on the product record; use stock movements.

## 7. Permission baseline for this slice

| Action | Owner | Admin | Manager | Accountant | Billing Staff | Stock Manager |
|---|---:|---:|---:|---:|---:|---:|
| Submit own company registration | Yes | No | No | No | No | No |
| View own company membership | Yes | Yes, if member | Yes, if member | Yes, if member | Yes, if member | Yes, if member |
| Create branch | Yes | Proposed: yes, subject to approved policy | No by default | No | No | No |
| List authorized branches | All company branches | All company branches in current PoC baseline | Assigned only | Assigned only | Assigned only | Assigned only |
| Create product | Yes | Yes | No by default | No | No | Yes |
| Read product catalogue | Yes | Yes | If permitted | If permitted | If permitted | Yes |
| Update product | Yes | Yes | No by default | No | No | Yes |

This is a proposed API mapping of the current PoC baseline, not a final production authorization policy. Custom roles and explicit per-action permissions must be supported by the eventual permission model.

## 8. Audit events

At minimum, create audit events for:
- Company registration submitted and approved/rejected.
- Owner membership activated or changed.
- Branch created, renamed, or deactivated.
- Product created, updated, or archived.

Audit records should include actor, company, branch where relevant, action, target ID, timestamp, request/correlation ID, and a safe change summary. Do not log secrets or OTPs. Clients must not be allowed to modify audit events.

## 9. Validation and test cases

### Company registration
- Unauthenticated request is rejected.
- GSTIN omitted is accepted.
- Invalid field types are rejected.
- Duplicate or abusive registration attempts are controlled.
- Registration status follows the configured approval policy.
- A user cannot register a company under another user's identity.

### Owner membership
- Client cannot set its own role to owner through a membership update.
- Membership query returns only the signed-in user's memberships.
- Pending/rejected registration does not accidentally grant active owner access.

### Branches
- Owner can list authorized company branches.
- Staff cannot list an unassigned branch.
- Changing company ID in the URL does not bypass tenant isolation.
- Duplicate branch code in the same company is rejected.
- Branch creation is audited.

### Products
- Company A cannot read or write Company B products.
- Unauthorized role cannot create or update products.
- Duplicate SKU/product code follows the documented company-level uniqueness rule.
- Client cannot change `company_id`, `created_by`, or stock balance.
- Stale version update returns `VERSION_CONFLICT`.
- Repeated create request with the same idempotency key does not create duplicates.

## 10. Open decisions before implementation

1. Whether first-company registration is automatically activated or always requires approval.
2. Who can approve a first-company registration.
3. Whether Admin may create branches in production.
4. Whether product code and SKU are both required and whether they share the same uniqueness rule.
5. Company-level currency and tax configuration defaults.
6. Whether branch-specific product availability is needed in addition to company-wide catalogue identity.
7. Exact custom-role permission administration workflow.
8. Exact REST/Edge Function implementation approach after provider selection.

## 11. Implementation status

| Item | Status |
|---|---|
| Phase 1 API contract | Documented |
| API endpoints | Not implemented |
| Database tables for this slice | Not implemented |
| Authentication provider | Not configured |
| Runtime tests | Not run |
| Android screens | Not implemented |
| Web screens | Not implemented |
| Production use | Not approved |

**Next engineering step:** review the unresolved onboarding and branch/product policy decisions, then create a database/API implementation plan that maps this contract to tables, constraints, RLS policies, and automated tests.



---

# Database Implementation Plan — Phase 1 Core Foundation

**Status:** Implementation specification drafted; not deployed or executed.
**Scope:** Company registration, owner membership, branches, product catalogue, authorization, and audit foundation.
**Target database:** PostgreSQL. Supabase remains a candidate, not a final production-provider decision.
**Migration rule:** Build a clean, versioned migration set for a disposable test database. Do not apply this plan to production data.

## 1. Implementation boundary

Phase 1 implements only the first secure vertical slice:
- Company and registration records.
- Verified global user identity mapping to the authentication provider.
- Company membership and role assignment.
- Branches and branch access.
- Company-wide product catalogue.
- Product categories and product units.
- Append-only audit events.
- Idempotency records for retriable create operations.

Not included: sales invoices, purchases, payments, accounting journals, stock balances/movements/transfers, customer/supplier ledgers, notifications, backup jobs, import/export, or sync queues. Authentication-provider configuration and production edge functions are also out of scope.

Do not create empty placeholder tables for every future module. Add each module in a later reviewed migration when its transaction and permission rules are ready.

## 2. Phase 1 entity map

| Entity | Purpose | Tenant scope |
|---|---|---|
| user_profiles | App profile linked to authenticated identity | Global user |
| companies | Tenant/company master | Self |
| company_registrations | Optional GST/other registration history | company_id |
| company_registration_requests | Onboarding workflow and approval state | company_id + requester |
| company_memberships | User membership and status | company_id |
| roles | System role definitions | System/company |
| permissions | Fine-grained permission definitions | System |
| role_permissions | Role-to-permission grants | Role |
| membership_roles | Role assignments to a membership | Company membership |
| branches | Physical/operating locations | company_id |
| membership_branch_access | Explicit branch assignments | company_id + membership |
| product_categories | Company product grouping | company_id |
| product_units | Unit definitions and precision | Company or approved shared catalog |
| products | Company-wide product identity and catalogue attributes | company_id |
| audit_events | Append-only security/business audit trail | company_id |
| idempotency_records | Safe retry handling for create commands | Actor + operation scope |

Company-wide product identity is separate from branch stock. This phase does not store stock quantities on products.

## 3. Relationships and integrity rules

1. One authenticated global user may have memberships in multiple companies.
2. A company has many branches, registrations, products, and memberships.
3. A membership belongs to exactly one company and one user.
4. Initial Owner membership is provisioned only by a trusted server workflow.
5. Branch assignments must reference a branch in the same company as the membership.
6. Product category parent/child references must remain inside the same company.
7. Product SKU and product code are unique within a company when present, after normalization.
8. Company-scoped foreign keys should include company_id where feasible to prevent cross-tenant references.
9. GSTIN is optional and stored as dated registration metadata with verification status.
10. Money uses NUMERIC, not FLOAT/REAL. API serializes decimals as strings.
11. Product quantity precision is unit/product-specific; do not assume every item uses three decimal places.
12. created_by and company_id are immutable after creation except through a separately audited trusted workflow.
13. No hard deletion for membership history, branches, products referenced by future transactions, or audit records; use status/archive fields.

## 4. Proposed types and constraints

- Primary IDs: UUID generated by server or trusted UUID generator.
- Timestamps: TIMESTAMPTZ stored in UTC.
- Currency: ISO 4217; INR may be the initial explicit company default.
- Money: NUMERIC(18,2) starting point; tax and quantity precision require module-specific review.
- Status fields: constrained values, not arbitrary client strings.
- Codes: trim and normalize before uniqueness checks.
- GSTIN: nullable; syntax validation is not proof of legal registration.

## 5. Authorization and RLS

- Enable RLS on every tenant-owned table.
- Revoke broad table privileges; grant only required operations.
- Anonymous users receive no tenant-data access.
- Authenticated users read only rows belonging to active memberships and permitted branch scope.
- Client-supplied company_id, branch_id, role_code, and user_id are never proof of authority.
- Owner membership provisioning, registration approval, role assignment, and audit insertion are trusted-server-only.
- Never ship a service-role key in Android, web, or PWA clients.

Reviewed helper functions should cover active company membership, owner/admin authority, branch access, and named permission checks. SECURITY DEFINER functions require a fixed/tightly controlled search_path, fully qualified object names, minimum execute grants, and privilege-escalation review.

Policy outline:
- companies: members read their own company; trusted server creates/updates.
- company_registrations: authorized company roles read; edits require registration-management permission; clients cannot self-verify.
- registration_requests: requester reads own request; approval/rejection is server-only.
- company_memberships: user reads own membership; provisioning/role changes server-only.
- branches: owner/admin with explicit branch permission create/update; users read authorized branches.
- membership_branch_access: server-managed; clients cannot grant themselves access.
- products/categories/units: tenant-scoped read; create/update require explicit product permissions; no stock quantity mutation here.
- audit_events: authorized read-only; trusted server inserts; no client update/delete.
- idempotency_records: private to trusted API workflow.

RLS is defense-in-depth, not a replacement for API authorization or least-privilege grants.

## 6. Registration transaction

A trusted server-side command must:
1. Validate authenticated user and verified identity.
2. Validate and normalize company and initial branch payload.
3. Apply abuse controls and duplicate-registration checks.
4. Create company with pending/active status according to the approved onboarding policy.
5. Create initial branch and registration request.
6. Create owner membership/role only when identity and approval rules permit.
7. Write audit event.
8. Persist idempotency result.
9. Return only status and data visible to the requester.

Required steps must roll back together or enter an explicit recoverable workflow. Never leave an active company without a valid owner.

**Unresolved:** automatic activation versus approval, and who approves a first company. Until decided, support pending approval and do not silently assume automatic activation.

## 7. Index plan

Create indexes for:
- company_memberships(user_id, status) and (company_id, status);
- branches(company_id, status) and unique(company_id, normalized_branch_code);
- membership_branch_access(company_id, membership_id, branch_id);
- products(company_id, status, updated_at);
- unique company-scoped normalized SKU and product_code where non-null;
- product_categories(company_id, parent_id, status);
- company_registrations(company_id, registration_type, effective_from);
- registration_requests(requester_user_id, created_at) and (company_id, status);
- audit_events(company_id, occurred_at DESC) and entity lookup;
- idempotency_records(actor_id, operation_key, idempotency_key), with a defined retention strategy.

Avoid redundant indexes duplicating unique constraints.

## 8. Audit and idempotency

Audit events include actor, company, optional branch, action, target type/ID, server timestamp, correlation/request ID, outcome, and a minimal safe change summary. Never log passwords, OTPs, tokens, service keys, payment credentials, or unnecessary personal data.

Retriable create commands accept Idempotency-Key. Same key + same request fingerprint returns the original result; same key + different fingerprint returns conflict. Scope keys to actor and operation. Retention duration must be set before production.

## 9. Migration and test sequence

1. Select provider and region before creating a disposable test project.
2. Create a fresh disposable PostgreSQL test database.
3. Apply a clean versioned migration set; do not blindly promote the earlier PoC schema.
4. Seed only synthetic users, companies, branches, memberships, and products.
5. Run tests under actual authenticated test users, not postgres/service_role.
6. Test RLS, grants, tenant foreign keys, uniqueness, immutable columns, and audit append-only behavior.
7. Test concurrent registration/product creation and idempotency replay.
8. Record expected/actual outcomes and test evidence.
9. Fix critical/high findings before client integration.
10. Do not import real business/customer data until release gates pass.

## 10. Required automated tests

- Anonymous/unauthenticated tenant access denied.
- Company A cannot read/insert/update/infer Company B rows.
- Inactive/suspended membership loses access.
- Branch-restricted staff cannot access unassigned branch data.
- Client cannot create/elevate Owner/Admin membership or grant itself branch access.
- Duplicate normalized branch code, SKU, and product code within company rejected.
- Cross-company category/product references rejected.
- Product company_id and created_by cannot be changed.
- Stale product version returns concurrency conflict.
- Identical idempotency replay does not duplicate; different payload with same key is rejected.
- Client cannot mutate/delete audit events.
- Failed registration leaves no orphaned active company or membership.
- Helper functions use safe search_path and restricted execute grants.

## 11. Decisions required before production

| Decision | Safe interim behavior |
|---|---|
| First company auto-activation or approval | Support pending approval; no automatic activation until confirmed |
| Who approves first registration | Trusted operator workflow, not a client role |
| Admin branch creation | Deny by default until approved |
| Product code and SKU requirement | Allow one stable code; enforce uniqueness when present |
| Currency default | Explicit company setting; INR proposed |
| GST configuration | Optional registration metadata; no compliance claim |
| Branch product availability | Company-wide catalogue; branch availability later |
| Custom roles | System roles first; custom role administration later |
| Backend provider | PostgreSQL target; provider undecided |
| API execution layer | Trusted server API/edge functions; provider choice pending |

## 12. Phase 1 database completion gate

Complete only when migrations are committed/reviewed, a disposable database is created, migrations apply from empty state, synthetic seed succeeds, automated RLS/authorization/integrity tests pass, results are documented, and no secrets are committed.

**Current status:** Plan only. No database project created, no migration executed, and no runtime test passed.


---

# Final Product & Engineering Specification — Documentation Completion Pack

**Document status:** Consolidated baseline completed for the first full product scope.
**Rule:** This master document is the sole living specification. Do not create more small planning documents. Amend this file when a requirement changes. Separate files are reserved for executable code, migrations, tests, build configuration, and release artifacts.
**Important:** “Documentation complete” means the scope and engineering rules are specified. It does not mean software has been built, compliance certified, or runtime tests passed.

## A. Product definition and release boundary

JayaKumar Bill is a multi-company, multi-branch billing, inventory, and business-management platform for Indian small and medium businesses. The initial product is free to use; there is no initial subscription/paywall. Infrastructure and third-party services may still incur operating costs.

### Supported clients
- Android application: native Kotlin + Jetpack Compose is the preferred direction.
- Web application: responsive web client.
- PWA: installable web experience with offline-capable workflows.
- All clients use one shared backend and one tenant-aware data model.
- Mobile-only development is a project constraint. Build, test, signing, and deployment procedures must be executable from Android where technically possible; any unavoidable desktop-only step must be identified before it becomes a blocker.

### Product principles
- Production-oriented implementation; no fake data presented as live business data.
- Offline-first for agreed workflows, with visible sync status.
- Company and branch isolation enforced server-side and at the database.
- Financial, stock, and audit events are traceable and corrected through reversal/adjustment, not silent overwrite.
- Tamil and English are first-class languages.
- No real customer/business data until security and recovery gates pass.

### Initial rollout recommendation
1. Build and test a secure backend foundation with synthetic tenants.
2. Deliver the Android/web/PWA shared-auth and company onboarding slice.
3. Deliver catalogue and branch foundation.
4. Deliver inventory and purchase workflows.
5. Deliver sales, billing, and payments.
6. Deliver accounting, reporting, backup, and migration tools.
7. Run a controlled pilot with explicit user consent and test evidence.
8. Only then consider public release.

No public production deployment is implied by this roadmap.

## B. Complete functional module catalogue

The following is the complete intended product scope. Each module is a planned capability; the status of implementation is tracked in the repository and must not be inferred from this specification.

### B1. Company onboarding and settings
- Sign up/sign in using Google or mobile OTP, subject to provider support and cost review.
- Link login methods to one global user only after proving control of both methods.
- Create a company, initial branch, optional GST registration, address, preferred language, time zone, and financial-year settings.
- Registration can be pending approval or active according to the onboarding policy. The safe initial default is pending until the owner/approval workflow is implemented and tested.
- Owner profile, company profile, branding, invoice defaults, tax settings, currency, financial year, and branch settings.
- Company closure/suspension and ownership recovery must be controlled server-side and audited.

### B2. Identity, team, and access
- Roles: Owner, Admin, Manager, Accountant, Billing Staff, Stock Manager, plus custom roles in a later controlled phase.
- Fine-grained permissions: view, create, edit, cancel, approve, export, print, manage settings, and manage users.
- Role grants are company-scoped; branch access is separate.
- Owner sees all branches in their company. Other roles see assigned branches only, unless a specific permission grants broader scope.
- Owner/Admin must use mandatory second factor when the selected identity provider supports a secure implementation; recovery must not be weaker than sign-in.
- Session/device list, remote logout/revoke, login history, failed-login throttling, and suspicious activity alerts.
- Never merge Google/phone identities based only on matching email/phone strings.

### B3. Dashboard and navigation
- Role-aware dashboard and navigation.
- Mobile bottom navigation; desktop/tablet sidebar.
- Dashboard widgets are permission-filtered and branch-aware.
- Core cards: today's sales, purchase, collections, expenses, outstanding receivables/payables, low stock, out-of-stock, pending approvals, sync errors, and daily summary.
- Date range, branch selector, and company selector where the user has access.
- Dashboard totals must reconcile to underlying posted transactions; drafts are not included in posted totals unless explicitly labelled.

### B4. Product catalogue
- Product name, product code, SKU, category, brand, image, description, HSN, tax category, barcode/QR, base unit, alternate units, conversion factors, purchase/selling/wholesale/retail price, and active/archive status.
- Company-wide product identity; branch-specific availability and stock are separate.
- Product-specific unit conversion where a universal conversion is invalid.
- Decimal precision is configurable by unit/product; steel, cement, TMT, roofing sheets, pipes, hardware, furniture, and utensils may require different units.
- Product changes must not rewrite historic invoice line snapshots.
- Opening stock is a separate audited stock-opening transaction, not a product field edit.

### B5. Inventory and warehouse
- Multiple branches and a central warehouse.
- Stock in/out, opening balance, adjustment, transfer request, approval, dispatch, receive confirmation, return, and stock movement history.
- Branch-to-branch transfers have explicit states: draft/requested, approved, dispatched, partially received/received, rejected, cancelled.
- Stock is reduced from source according to the approved dispatch event and added to destination only on accepted receipt; in-transit stock remains visible.
- Stock movement ledger is authoritative; stock balance is a derived/current read model.
- Negative stock is blocked by default. If a future business policy permits it, require explicit permission, warning, audit, and reconciliation.
- Stock valuation method must be selected and reviewed before accounting integration; proposed initial method is weighted average, subject to accountant approval.
- Batch/serial/expiry tracking is enabled only for product categories that require it.
- No direct client edits to stock balance. Corrections use stock adjustment events with reason and permission.

### B6. Purchase and receiving
- Purchase requisition/order, supplier, expected delivery, goods receipt (GRN), supplier invoice, partial receipt, accepted/rejected quantities, purchase return, and supplier payment.
- Stock increases only after verified receipt/GRN acceptance, not merely by saving a purchase order.
- Supplier invoice and GRN are linked but remain distinct records.
- Record supplier invoice number/date, tax breakdown, freight/other charges, discounts, payment terms, due date, and attachments.
- Support partial/full payment and outstanding balance.
- Duplicate supplier invoice detection should use supplier identity + supplier invoice reference + date/amount warning; never silently merge records.
- Purchase price history and supplier price comparison.

### B7. Sales and fulfilment
- Quotation → Sales Order → Delivery Challan → Invoice/POS, with optional stages according to business settings.
- Draft, pending approval, posted, partially paid, paid, cancelled, and returned/credited states must be distinct.
- Invoice posting is a single server-authoritative transaction: validate stock/tax/prices, allocate invoice number, persist immutable line snapshots, record stock movement, create ledger/accounting entries as enabled, write audit event, and return the final result.
- If any required posting step fails, roll back the transaction or leave a clearly recoverable pending operation; never show a success invoice when posting failed.
- Sales return and credit note link to original invoice. Stock return and financial reversal are separate controlled events.
- Customer sales history, branch reports, margin/profit reports, and exports.

### B8. Invoice numbering, tax, and print
- Suggested numbering: branch prefix + financial year + serial, e.g. `SDM/26-27/0001`; actual prefix and format are company-configurable.
- Number allocation is server-authoritative and serialized. Never reuse a number after a posted/cancelled invoice.
- Offline-created drafts use temporary local references only. They must not be represented as final legally numbered invoices until server allocation succeeds.
- Invoice language per document: Tamil, English, or bilingual.
- Formats: A4, A5, A6, 80mm, 58mm, and custom paper size.
- Template designer: logo, company/branch details, GSTIN, headings, columns, font, size, alignment, colors, header/footer, signature, QR, tax/discount visibility, multiple templates, branch-specific templates, live preview, PDF and print.
- Print compatibility, Tamil font rendering, Android print services, and thermal printers must be verified on actual devices before release.
- GST calculations, HSN, place of supply, CGST/SGST/IGST, rounding, credit notes, and invoice format require review by a qualified Indian tax professional before claiming compliance. This product specification is not a tax/legal certification.

### B9. Customer and supplier accounts
- Customer/supplier identity is company-wide; branch transactions and ledgers are branch-scoped.
- Customer profile: name, mobile, address, optional GSTIN, customer code, credit limit, notes, active status.
- Supplier profile: name, mobile, address, optional GSTIN, supplier code, credit terms, notes, active status.
- Statements, invoice/purchase history, receipts/payments, advances, outstanding, due dates, branch-wise balances, PDF/Excel export.
- Opening balances may be imported only through a controlled migration with source evidence, approval, and audit.
- Credit limit and overdue alerts are configurable; they do not automatically authorize credit sales.

### B10. Payments and receipts
- Methods: cash, UPI, bank transfer, card, cheque, credit/udhaar, split payment, and other configured methods.
- Support full/partial payment, advance, allocation across documents, unallocated amount, receipt, refund, reversal, and payment history.
- A payment record and its allocations must be transactionally consistent. Prevent over-allocation and duplicate posting.
- UPI QR generation only initiates payment; it is not proof of receipt. Payment is marked confirmed only after authorized manual confirmation or verified payment-provider/bank callback.
- Payment gateway/bank integration is optional and requires separate provider, fees, security, and reconciliation review.
- Never store card PAN/CVV or banking authentication secrets.

### B11. Accounting and finance
- Double-entry accounting with chart of accounts, journal entries/lines, general ledger, trial balance, P&L, balance sheet, cash flow, cash book, bank book, day book, petty cash, receipt/payment/contra vouchers, and branch-level reporting.
- Every posted journal must balance: total debit equals total credit.
- Sales, purchases, payments, receipts, expenses, stock valuation, returns, and adjustments create accounting postings through controlled server-side posting rules.
- Unique source references prevent duplicate journal creation.
- Posted journals are immutable; corrections use reversal and replacement entries.
- Financial periods can be locked; reopening requires elevated permission, reason, and audit.
- Bank statement import, transaction matching, unmatched list, reconciliation, and reconciliation reports.
- Chart of accounts and posting templates require review by a qualified accountant/CA before production use. Do not claim statutory/accounting certification.

### B12. Expense management
- Custom expense categories and optional custom fields.
- Daily/weekly/monthly, recurring, branch-wise expenses.
- Amount, date, vendor/payee, description, payment method, category, attachment/photo, approval state, creator, approver.
- Budget versus actual, expense ledger, exports, audit history.
- Approval thresholds configurable by company; creator cannot approve their own expense above configured threshold by default.

### B13. Reports and analytics
- Sales, purchase, inventory, stock movement, low stock, valuation, returns, customer/supplier outstanding, cash/bank, expenses, P&L, balance sheet, cash flow, branch comparison, top-selling products, growth, margins.
- Filters: date range, branch, category, customer/supplier, payment method, status.
- PDF, Excel, CSV, print.
- Report totals must reconcile to source transactions and display whether drafts/unposted entries are excluded.
- Exports require permission, tenant/branch filtering, audit event, and safe file access.

### B14. Notifications
- In-app and push notifications at initial release; WhatsApp delivery is a later integration subject to provider approval, consent, template rules, and charges.
- Events: low stock, out of stock, payment due, customer outstanding, supplier payment due, new sales, purchase updates, approvals, sync errors, backup status, employee activity, daily summary.
- Role/branch-aware recipients; no user receives data outside their access.
- Daily business summary at 9 PM local time is a proposed default and must be configurable per company.
- Delivery retries must be idempotent and failures visible to authorized administrators.

### B15. Backup, restore, and data portability
- User-facing Google Drive export/backup: daily automatic and manual, version history, secure access, restore workflow.
- Google Drive backup is not a substitute for independent database backup and disaster recovery.
- Backend must have provider-native/independent encrypted backups, retention, restore drills, and documented recovery objectives before real data.
- Restore requires elevated approval, target confirmation, audit, and protection against overwriting newer live data.
- Export/backup must respect tenant scope and permissions.
- Retention period, encryption key ownership, and recovery time/point objectives must be set before production.

### B16. Import and migration
- Excel, CSV, and supported PDF extraction; migration from legacy billing software only where usable export/API is available.
- Workflow: upload → preview → field mapping → validation → duplicate detection → dry run → approved import → result/error report.
- Import must be idempotent or protected against duplicate replay.
- Financial opening balances and stock opening balances require controlled migration records and reconciliation.
- PDF extraction quality depends on source readability/layout; do not promise perfect extraction for arbitrary scanned PDFs.
- Failed imports must not partially corrupt live ledgers; use staged import and atomic batches/rollback where possible.

### B17. Language, accessibility, theme, and branding
- Full Tamil and English UI; language selected per user.
- Invoice language selected per invoice independently of UI language.
- Light, Dark, Grey, and Custom theme; accent color, font size, display settings.
- Premium Glassmorphism + professional ERP hybrid; prioritize legibility over decorative blur.
- Responsive Android phone, tablet, and desktop.
- Accessible contrast, scalable text, touch target sizing, keyboard navigation for web, and screen-reader labels.
- Custom company branding with logo and approved print assets.

## C. System architecture and technology baseline

### C1. Architecture
- Start with a modular monolith and PostgreSQL relational database; do not start with microservices.
- Android: Kotlin, Jetpack Compose, Room local database, WorkManager for deferred sync.
- Web/PWA: responsive frontend, service worker, IndexedDB for offline cache/outbox.
- Backend: authenticated server-side API layer and transactional database operations. Supabase is a candidate for PoC; Neon is an alternative. Provider selection remains a separate cost/security decision.
- Push: FCM candidate.
- File storage: private object storage with signed, short-lived access; never public by default for invoices/backup attachments.
- GitHub repository is source control only; GitHub Pages alone cannot run the required secure backend.

### C2. Environment separation
- Local/development, disposable test/staging, and production must be separate.
- Separate credentials, database, storage buckets, OAuth redirect URLs, and push configuration.
- No production secrets in GitHub, APK, web bundle, screenshots, or chat.
- Client config may contain only public project URL and public/anon key where applicable; privileged service credentials stay server-side.
- Use environment variables/secrets manager and rotate exposed credentials immediately.

### C3. API conventions
- Version under `/api/v1`.
- JSON request/response envelope, stable error codes, request/correlation ID.
- Authenticated identity resolved server-side.
- Company/branch context validated on every operation.
- Cursor pagination for changing/large collections.
- Idempotency keys for retryable commands.
- Optimistic concurrency/version field for editable catalogue/settings.
- Sensitive commands are server-side transactional operations, not multiple client table writes.
- No client direct writes to membership/role provisioning, audit, invoice posting, payment confirmation, stock ledger, or journal ledger.

### C4. Offline synchronization
- Local cache + durable outbox with client-generated operation UUID and idempotency key.
- Sync states: queued, sending, accepted, applied, conflict, rejected, retry_wait.
- Pull changes by server cursor; persist last successful cursor.
- Retry with exponential backoff and jitter; pause when signed out or membership revoked.
- Conflict handling: ordinary profile/catalogue edits may use optimistic concurrency and explicit conflict resolution; invoice, payment, stock movement, transfer, and journal commands are never last-write-wins.
- Server is authoritative for final invoice number, payment confirmation, stock movement posting, and journal posting.
- Device data must be encrypted where supported and removed on logout/revocation according to data-retention policy.
- User sees last sync time, pending count, conflict/error state, and a manual retry action.

## D. Canonical workflow and state rules

### D1. Company registration
`draft → submitted → pending_approval → active | rejected`
- Only verified user identity may submit.
- Pending/rejected request grants no active Owner access.
- Approval creates/activates company, initial branch, Owner membership, and audit record in one trusted transaction.
- Automatic activation is not enabled until the abuse-control and recovery workflow has been tested.

### D2. Product lifecycle
`active → archived`
- Create/update requires permission and tenant validation.
- Product identity fields are protected from cross-company reassignment.
- Historical invoice descriptions/prices/tax are snapshots.
- Stock is not changed by product edit.

### D3. Purchase/GRN lifecycle
`draft → submitted → approved → partially_received | received → invoiced → partially_paid | paid`
- Exact transitions depend on company configuration.
- Stock enters accepted inventory on GRN acceptance.
- Supplier invoice payment and stock receipt remain distinct.

### D4. Sales invoice lifecycle
`draft → pending_approval (optional) → posted → partially_paid | paid`
- Cancellation after posting creates an auditable cancellation/reversal workflow; invoice number is never reused.
- Returns/credit notes reference original invoice.
- No hard delete of posted invoice.

### D5. Payment lifecycle
`initiated → pending_confirmation → confirmed → allocated`
- Other terminal states: failed, cancelled, reversed, refunded.
- UPI intent/QR does not move payment to confirmed.
- Confirmed payment correction requires reversal/refund with audit.

### D6. Stock transfer lifecycle
`draft → requested → approved → dispatched → partially_received | received`
- Rejected/cancelled paths require reason and audit.
- In-transit quantity is tracked separately.
- Receipt mismatch creates discrepancy/adjustment workflow, not silent overwrite.

### D7. Journal lifecycle
`draft → pending_approval (optional) → posted → reversed`
- Posted journal lines are immutable.
- Posting requires balanced debit/credit and unique source reference.
- Period lock blocks unauthorized backdated posting.

## E. Cross-cutting data and security requirements

1. Tenant-owned records carry company scope directly or through a constrained parent relation.
2. Composite foreign keys prevent cross-company links.
3. RLS is enabled on all tenant-owned tables where PostgreSQL supports it.
4. Server authorization checks active membership, branch scope, and permission on every command.
5. Deny by default; UI hiding is not security.
6. Audit sensitive changes and denied security-sensitive actions.
7. Audit log is append-only to normal app roles.
8. No hard-delete of posted financial or stock events.
9. All monetary arithmetic uses decimal-safe NUMERIC values.
10. Store timestamps UTC; render in configured time zone.
11. Rate-limit login, OTP, recovery, registration, export, and sensitive operations.
12. Secure session storage on Android; secure HttpOnly SameSite cookies on web where architecture allows.
13. No secrets or raw OTPs in logs.
14. Private files require short-lived access URLs and tenant checks.
15. Backups are encrypted and restore-tested.
16. Personal/business data retention, account closure, and deletion must follow applicable law and be reviewed before launch.

## F. Non-functional requirements and acceptance targets

These are initial engineering targets to validate, not claims of current performance.

| Area | Acceptance target |
|---|---|
| Tenant isolation | Automated positive and negative tests pass for every tenant-owned resource |
| Authorization | Every API command checks membership, branch scope, and action permission server-side |
| Financial correctness | Decimal arithmetic; balanced journals; no duplicate posting under retries |
| Offline safety | Outbox survives app restart; retries do not duplicate financial/stock events |
| Sync transparency | User can see pending, failed, and conflict states |
| Reliability | Failed transaction never returns a false success state |
| Performance | Common list/detail operations target p95 under 2 seconds on supported test network, measured before release |
| Accessibility | Scalable text, readable contrast, labelled controls, usable touch targets |
| Localization | Tamil and English strings, date/number/currency formatting verified |
| Compatibility | Supported Android versions and current major mobile browsers defined and tested before release |
| Backup | Restore drill passes before real customer data |
| Observability | Correlation IDs, safe error logs, health checks, no secrets in logs |
| Maintainability | Modular boundaries, code review, migrations, automated tests, reproducible build |

## G. Complete QA and release test matrix

### G1. Identity and access
- Google and phone sign-in, verified linking, duplicate identity prevention.
- OTP rate limits, expiry, replay prevention, recovery, session expiry, remote revoke.
- Owner/Admin second-factor enforcement and recovery.
- Role changes, suspended membership, removed branch assignment, custom permission denial.
- IDOR tests with guessed IDs and cross-company/branch references.

### G2. Company and branch
- Registration validation, duplicate registration, approval/rejection, atomic rollback.
- Owner membership is never client-self-assigned.
- Branch code uniqueness and branch access filtering.
- Multi-company user can switch company without leaking cached data across tenants.

### G3. Product and inventory
- SKU/code uniqueness, unit precision, conversion, price validation, archive.
- Stock opening, adjustment, transfer, partial receipt, mismatch, concurrent sales.
- Negative stock rule and stock valuation reconciliation.
- No direct stock balance mutation through client API.

### G4. Sales, purchase, and tax
- Invoice number concurrency, financial-year boundary, branch prefix.
- Draft vs posted totals, discount/tax rounding, Tamil print, thermal paper.
- Partial/full payment, split payment, cancellation, return, credit note.
- GRN partial receipt, supplier invoice matching, purchase return.
- GST scenarios reviewed against accountant-approved expected results.

### G5. Accounting and payments
- Balanced journal enforcement, duplicate source posting, reversal, period lock.
- Payment allocation bounds, duplicate webhook, UPI unconfirmed state, refund/reversal.
- Trial balance and statements reconcile to ledger entries.
- Bank import duplicate detection and reconciliation.

### G6. Offline and resilience
- Airplane mode, app termination, device restart, network loss mid-submit.
- Duplicate sync request, delayed response, out-of-order updates.
- Conflict handling for non-financial edits and hard rejection of unsafe financial conflicts.
- Logout/revocation while offline and subsequent sync behavior.
- Restore from backup and recovery of cursor/outbox state.

### G7. Export, privacy, and operations
- Export permission, branch filter, private download links, expiry.
- Import dry-run, invalid rows, duplicate replay, rollback.
- Backup encryption, retention, restore approval and audit.
- Log redaction, dependency scan, secret scan, signed release build.

**Release gate:** all critical/high security findings closed; core workflow tests pass; accountant/tax review completed for accounting/GST claims; Android device/print testing completed; backup restore passes; privacy and support processes documented.

## H. Operating and distribution model

- Initial product is free; do not add subscription gating without a later explicit product decision.
- Android distribution may use Play Store and signed APK. Play Console registration and policy requirements may involve fees and must be verified at release time.
- Web/PWA hosting and backend hosting are separate responsibilities.
- Cost review must include database, hosting, storage, OTP/SMS, email, push, WhatsApp, backups, domain, monitoring, and app distribution.
- Provider selection must compare actual current limits, data region, backup/restore, auth support, connection limits, offline API fit, and monthly cost.
- No third-party provider should be described as free without checking current limits and pricing.

## I. Explicit implementation decisions and safe defaults

To prevent repeated planning loops, use these defaults unless a legal/accounting constraint or explicit user instruction requires a change:

| Topic | Working default |
|---|---|
| Repository | One repository: `jayakumartech/JayaKumar-bill` |
| Branch | `main` only |
| Documentation | This single `PROJECT_DOCUMENTATION.md` file |
| Architecture | Modular monolith first |
| Database | PostgreSQL |
| Backend provider | Supabase disposable PoC candidate; not yet production-approved |
| Android | Kotlin + Jetpack Compose + Room + WorkManager |
| Web/PWA | Responsive web + service worker + IndexedDB |
| Tenant model | Shared database with strict RLS and server authorization for PoC |
| Company activation | Pending approval until trusted approval flow is tested |
| Owner | First verified registrant becomes proposed owner; active membership only after approved workflow |
| Branch access | Owner all branches; others assigned branches only |
| Product catalogue | Company-wide; stock branch/warehouse scoped separately |
| Product write | Owner/Admin/Stock Manager baseline; Manager denied until explicit permission |
| Stock negative | Block by default |
| Stock valuation | Weighted average proposed; accountant sign-off before live posting |
| Invoice number | Server-authoritative, branch + financial year sequence |
| Offline invoice | Draft/local reference only until server allocates final number |
| Financial records | Immutable after posting; reverse/correct, never hard-delete |
| Payments | UPI QR is not proof; manual/provider-confirmed only |
| Currency | INR initial company default, configurable |
| Languages | Tamil + English |
| Notifications | In-app + push first; WhatsApp later |
| Backup | Independent backend backup + optional Google Drive user export |
| Reports | Standard predefined reports first; custom builder deferred |
| Custom roles | Deferred until system role permission model is tested |
| Pricing | Free initial product; no paywall |
| Release | No public production launch until all release gates pass |

These defaults remove repeated design discussion. Only provider/cost, legal/tax/accounting validation, ownership recovery, retention/privacy, and actual production activation require explicit final approval before they can affect real data.

## J. Development sequence after documentation

Documentation is now considered complete enough to begin implementation. The next work should be delivered as coherent batches, not one tiny document at a time:

1. **Foundation batch:** repository app skeleton, environment templates, database migrations, seed fixtures, CI checks, and automated security tests.
2. **Identity batch:** authentication integration, secure account linking, company onboarding, Owner membership, branch access.
3. **Catalogue batch:** categories, units, product create/list/update/archive, barcode fields, tests.
4. **Inventory/purchase batch:** warehouses, stock ledger, GRN, purchase workflows, transfer workflow.
5. **Sales/billing batch:** invoice drafts/posting, numbering, tax calculations, payments, printing.
6. **Finance batch:** expenses, ledgers, double-entry posting, reports, reconciliation.
7. **Offline and release batch:** sync conflict handling, backup/restore, QA, signing, pilot, launch readiness.

Each batch must include code, tests, and verification together. Do not call a batch complete merely because its documentation or source files have been committed.

## K. Final documentation completion checklist

- [x] Product scope and platforms consolidated.
- [x] Company, branch, identity, and role model specified.
- [x] Billing, sales, purchase, inventory, payments, and party management specified.
- [x] Accounting, expenses, reports, notifications, backup, import/export specified.
- [x] UI, Tamil/English, themes, branding, responsive behavior specified.
- [x] Architecture, API conventions, offline sync, and data integrity specified.
- [x] Security, tenant isolation, audit, and privacy requirements specified.
- [x] Database Phase 1 entity/relationship/RLS/index plan specified.
- [x] Workflow states and transaction boundaries specified.
- [x] QA, non-functional, and release acceptance gates specified.
- [x] Working defaults and implementation sequence specified.
- [ ] Application code implemented.
- [ ] Database migrations executed in a disposable environment.
- [ ] Automated tests executed and passed.
- [ ] Production provider and operating costs approved.
- [ ] Production deployment and release approved.

**Documentation phase: COMPLETE.** The unchecked items are implementation/release work, not missing documentation. Do not restart the documentation phase unless the product requirements materially change.


---

## Foundation Batch — Initial Repository Implementation (2026-12-06)

**Status:** Initial foundation files committed. This is source-control work only; no database has been provisioned and no migration has been executed.

### Added implementation files
- `supabase/migrations/202612060001_phase1_core.sql` — one consolidated Phase 1 PostgreSQL/Supabase-candidate migration covering profiles, companies, registration requests, memberships, branches, branch access, permission catalogue, role permissions, product categories, units, products, audit events, idempotency records, indexes, composite tenant relationships, RLS, and conservative product write policies.
- `tests/test_phase1_migration_static.py` — four static checks for expected tables, RLS coverage, client provisioning restrictions, and tenant-safe product relations.
- `.github/workflows/foundation-checks.yml` — GitHub Actions workflow to run the static Python tests on pushes and pull requests to main.
- `.env.example` — placeholder-only local environment variable names; contains no credentials.
- `.gitignore` — excludes local secrets, Android signing keys, build output, and Python cache files.

### Important implementation boundaries
- This is a Supabase/PostgreSQL candidate migration because the backend provider is not finally approved.
- The migration is not yet runtime-validated against a PostgreSQL/Supabase instance.
- The static tests are committed but must pass in GitHub Actions before this batch can be called verified.
- The old `supabase/poc/001-004` files are retained as historical PoC evidence. New Phase 1 testing should use the consolidated migration, not apply both sequences.
- Registration approval, company/membership/branch provisioning, audit writes, and idempotency writes remain trusted-server responsibilities; no client grants are provided for these operations.
- The migration deliberately does not create future sales, purchase, stock-ledger, payment, or accounting tables prematurely. Those belong to their respective implementation batches.
- Do not execute this migration against a production or real-data project.

### Next foundation work
1. Check the GitHub Actions run and fix any static-test failures.
2. Perform an independent PostgreSQL migration/security review and test on a disposable database.
3. Build the backend API skeleton and environment-specific configuration.
4. Build the Android and web/PWA client skeletons after the backend boundary is established.

### Current completion statement
The initial Phase 1 schema source, static test source, and CI workflow are committed. Runtime migration execution, RLS session tests, application code, and deployment remain incomplete.


---

## Backend API Foundation — Initial Code Batch (2026-12-06)

**Status:** A minimal FastAPI service skeleton and health endpoint tests have been committed. This is not yet a business API or production backend.

### Added files
- `backend/app/main.py` — API app with liveness, fail-closed readiness, and API version metadata endpoints.
- `backend/app/config.py` — environment-based configuration; no secrets committed.
- `backend/app/middleware.py` — bounded request ID propagation/generation.
- `backend/tests/test_health.py` — endpoint tests for liveness, readiness, version, and request ID.
- `backend/requirements.txt` — pinned initial Python dependencies.
- `backend/README.md` — local run instructions and explicit safety boundaries.

### Why business endpoints are not enabled yet
The backend provider and runtime database are not provisioned or finally approved. Authentication token verification and dependency health probes must be implemented against the selected provider before enabling company, membership, branch, or product endpoints. This avoids creating insecure placeholder endpoints that appear functional but do not enforce tenant authorization.

### Verification status
The code and tests are committed, but no Python test run, dependency installation, live server run, database connection, or deployment has occurred in this environment. The readiness endpoint intentionally returns HTTP 503 until real dependency probes exist.
