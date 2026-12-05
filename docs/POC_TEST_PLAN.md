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
