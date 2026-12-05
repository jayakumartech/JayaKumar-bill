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
