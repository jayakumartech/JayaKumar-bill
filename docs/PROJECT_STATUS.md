# JayaKumar Bill — Verified Project Status

**Last reviewed:** 2026-12-07  
**Repository:** `jayakumartech/JayaKumar-bill`  
**Working branch:** `main`  
**Status:** In active development; not production-ready.

This document records repository facts verified against the current `main` branch. It does not treat proposed designs or mocked tests as deployed functionality.

## 1. Current repository baseline

- The repository contains a static web client, PWA manifest/service-worker shell, a FastAPI backend foundation, draft PostgreSQL migrations, API documentation, and automated checks.
- The latest reviewed commit before the local-first decision was `1787bdf578e26187417cecf56d84ab1b0f3b2344` (documentation and verified CI status).
- The Backend checks workflow for that commit completed successfully, including backend unit/API tests and the PostgreSQL 16 migration/integration job. GitHub Pages deployment also completed successfully. The latest integration batch verified tenant isolation, manager directory denial, membership role/branch updates and audit rows, foreign-branch rejection without mutation, branch lifecycle audit rows, foreign-branch deactivation denial, and last-active-branch protection.
- GitHub Pages is enabled for the repository. A successful static-site deployment does not mean the API or database is deployed.

## 2. Implemented backend foundation

The current code includes:

- Verified OIDC JWT/JWKS authentication boundary (provider-neutral; no live provider configured).
- Identity provisioning primitives.
- Company registration and platform-admin approval primitives.
- Company membership and branch authorization primitives.
- Company access endpoint.
- Branch creation and deactivation APIs with audit events.
- Owner/Admin member directory.
- Member role and branch-assignment update API with audit events.
- Invitation creation, directory, revocation, and acceptance APIs with authorization checks and audit events.
- Unit/API tests using fake database cursors and dependency overrides.

These are code-level implementations and test coverage, not proof of a live production service.

## 3. Not yet implemented or verified in production

- No production PostgreSQL database is configured; migrations 001–005 are drafts and have not been applied to a live database.
- No live Google sign-in, mobile OTP, account linking, or Owner/Admin 2FA provider is configured.
- No invitation email/SMS delivery provider is configured; invitation tokens are currently returned for manual sharing.
- CI now runs PostgreSQL 16 integration tests against an ephemeral database, including migration/constraint checks, database-backed authorization checks, and a two-connection concurrent invitation-acceptance race test. No production PostgreSQL database is configured and production migrations have not been applied.
- Business APIs for product catalogue, stock, purchasing, sales, invoices, payments, accounting, reports, and notifications are not yet delivered as production-connected modules.
- The web UI is not yet connected end-to-end to the backend business APIs.
- Full offline business-data persistence, outbox synchronization, conflict handling, and cross-device sync have not been demonstrated.
- The Android native application has not been built or released.
- Backup/restore, including Google Drive backup and restore drills, is not yet implemented and verified.
- Security, performance, accessibility, printer, and device release gates remain open.

## 4. Immediate engineering sequence

Continue from the existing backend work without restarting the repository:

1. Continue auditing service SQL against migrations 001–006, including transaction boundaries and append-only audit behavior.
2. Continue expanding real PostgreSQL security coverage for invitation revocation/replay, ownership/admin edge cases, and concurrent company/branch lifecycle operations.
3. Complete remaining company/member administration lifecycle APIs and their API contracts.
4. Resolve database/hosting constraints without Vercel or a paid cloud database; assess a local-first architecture with IndexedDB and Google Drive backup/restore.
5. Implement authentication/session management and connect the existing client to the backend.
6. Build business modules in vertical slices: products/inventory, customers/suppliers, purchases, sales, GST, payments and accounting.
7. Implement offline sync, Android packaging, backup/restore drills, and release QA.
8. Do not use real customer data until the security and recovery gates pass.

## 5. Deferred feature — bilingual smart search

**Priority:** Deferred to the final feature phase, as requested. Do not implement it during the current backend work.

When this phase begins, Product, Customer, and Supplier entry fields must be search/autocomplete controls rather than static dropdowns. Search must work in both directions: English query finds Tamil and English names, and Tamil query finds Tamil and English names. Results should show both names. Store editable English and Tamil display names in the data model. Support manual correction of Tamil translation/transliteration, duplicate detection, and consistent search across online API and offline local data. Translation/transliteration assistance may be used, but saved user-corrected names remain authoritative.

## 6. Completion rule

A module is complete only after its database schema, API, authorization, UI integration, offline behavior where required, audit behavior, tests, and relevant device/release checks are demonstrated. A passing unit-test workflow or a deployed static page alone is not a 100% completion claim.


## 7. User-confirmed local-first architecture (2026-12-07)

- Decision: local database on each device; Google Drive encrypted backup/restore only; no paid hosting and no cloud database.
- Android target: Room + Android Keystore + WorkManager.
- Web/PWA target: IndexedDB + WebCrypto; GitHub Pages serves static files only.
- Existing FastAPI/PostgreSQL code is preserved as an optional future self-hosted backend, not a required runtime.
- Backup/restore is not live synchronization. Central invitations, SMS OTP, remote logout, central login history, and centrally enforced roles require a trusted server and are not available in the local-only baseline.
- Authentication & Session Security phase has started with an architecture/security boundary document. No session implementation is claimed complete.

## 8. Current authentication/session phase

See docs/LOCAL_FIRST_AUTH_SESSION_SECURITY.md. The next implementation work is device-local unlock, encryption-key protection, lock lifecycle, and encrypted backup identity boundaries. Do not implement fake server-side refresh sessions or remote revocation without a trusted server and persistent session store.

## 9. Web/PWA IndexedDB migration — implemented and CI-verified

- Added `assets/storage.js`, a versioned IndexedDB adapter using database `jayakumar_bill_local`, object store `appState`, and a single `workspace` record.
- The first-run migration reads the legacy `jayakumar_bill_v1` localStorage record, validates the expected settings/products/customers/invoices sections, writes it in a read-write IndexedDB transaction, and removes the legacy key only after transaction completion.
- If IndexedDB is unavailable or legacy JSON is invalid, initialization reports an error and leaves the legacy copy intact. An existing IndexedDB workspace is authoritative and is not overwritten by a stale legacy key.
- The web app now loads and saves its workspace through IndexedDB. JSON backup/restore and CSV export remain available; backup encryption is not implemented yet.
- Added browser tests for empty initialization, migration, reload persistence, invalid legacy data preservation, and IndexedDB-unavailable behavior. Existing billing tests now reset IndexedDB between cases.
- **Verification:** GitHub Actions run `47882339510` completed successfully: all 7 Playwright browser tests passed and GitHub Pages deployment succeeded. This confirms the tested browser scenarios only; it does not prove encryption, app lock, authentication, Android Room/Keystore, or Google Drive backup.
- CI audit found the JavaScript syntax-check command was folded into one shell command and only checked the first file. It is being corrected to check each JavaScript file separately. The previous passing run must not be treated as proof of those separate syntax checks.

## 10. Completed batches update (2026-12-28)

- **Web/PWA hardening & features (`1cdedac`, `1d3d8b0`, `3e4d335`, `d452ce0`):**
  - Strict field-level `validateState()` checks in `assets/storage.js` (backwards-compatible with older backups).
  - Form validation fixes, local-timezone `today()` (fixes IST midnight rollover), cart sync on product edit/delete, monotonic `invoiceSeq`, CSV formula escaping, print escaping, customer editing, fixed modal padding, fixed Purchases overflow, compact scrollable sidebar, and network-first Service Worker (`jk-bill-shell-v7`).
  - Core billing upgrades: GST (`0%`/`5%`/`12%`/`18%`/`28%` CGST+SGST), invoice cancel/void with stock restore, Udhaar/credit partial payments & collection, Suppliers & Purchases (`+Stock`), Expenses, and Net profit summary in Reports.
  - Local security & print: `assets/crypto.js` (`PBKDF2-SHA256` + `AES-GCM` encrypted backup/restore + optional App Lock with inactivity timeout) and A4 / Thermal 80mm / Thermal 58mm print layouts.
  - Bilingual smart search: `assets/search.js` (editable `nameTa` on products/customers/suppliers, offline Tamil↔English/Tanglish glossary auto-suggest, duplicate warning, live filter in Products/Customers/Billing).
  - Google Drive encrypted backup: `assets/gdrive.js` (`appDataFolder` minimal scope, GIS loaded on demand, in-memory OAuth access token only, encrypted before upload).
  - Fixed flaky parallel IndexedDB Playwright race (`workers: 1`). Verified CI runs `#52287166904` and `#52289795470` succeeded.
- **Backend audit fixes (`backend/app/`):**
  - Cached `PyJWKClient` per JWKS URL in `auth.py`.
  - Added conditional `CORSMiddleware` in `main.py` when `ALLOWED_ORIGINS` is configured.
  - Added `BranchConflict` handling (`psycopg.errors.UniqueViolation` → HTTP 409) in `branch_management.py` and `main.py`.
  - Cleaned self-edit check (`target_user_id == actor_id`) in `member_updates.py`.
- **Android scaffold (`android/`):**
  - Created Kotlin/Gradle DSL scaffold with Room entities/DAOs (mirroring bilingual `nameTa`, GST, Udhaar, purchases, expenses), Android Keystore AES-256-GCM helper (`KeystoreCrypto.kt`), WorkManager daily worker (`BackupWorker.kt`), and `MainActivity.kt` PWA shell (`allowBackup="false"`). APK compilation requires Android SDK/Gradle in Android Studio or a CI runner.
