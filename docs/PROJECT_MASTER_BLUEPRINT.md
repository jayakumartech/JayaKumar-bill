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
