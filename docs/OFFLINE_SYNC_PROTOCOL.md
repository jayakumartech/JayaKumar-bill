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
