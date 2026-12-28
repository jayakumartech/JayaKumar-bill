# JayaKumar Bill

A mobile-first, multi-company billing, inventory, and business-management platform.

## Documentation

**All project documentation is consolidated into one master file:**

[Open PROJECT_DOCUMENTATION.md](PROJECT_DOCUMENTATION.md)

This is the single source of truth for product requirements, architecture, database design, security, offline sync, API contracts, backend evaluation, proof-of-concept review, implementation roadmap, and unresolved decisions.

The original topic files remain in `docs/` for traceability. New documentation updates should normally be made in `PROJECT_DOCUMENTATION.md`, not split into many small files.

## Repository status

- **Web/PWA (`index.html`, `assets/`, `sw.js`)**: Implemented local-first app with IndexedDB storage, GST (CGST/SGST), invoice cancel/void with stock restore, Udhaar/credit payment tracking, suppliers/purchases (stock-in), expenses, A4/Thermal 80mm/58mm print layouts, bilingual Tamil↔English smart search (`assets/search.js`), WebCrypto AES-GCM encrypted backup/restore (`assets/crypto.js`), optional PBKDF2 App Lock, and Google Drive `appDataFolder` encrypted backup (`assets/gdrive.js`). Deployed via GitHub Pages.
- **Android (`android/`)**: Initial Kotlin scaffold with Room schema, Android Keystore AES-256-GCM helper, WorkManager daily backup worker, and WebView shell (`allowBackup="false"`). Not yet compiled into a signed APK.
- **Optional FastAPI Backend (`backend/`)**: Auth/CORS/JWKS caching/branch conflict fixes applied; draft PostgreSQL migrations (`001`–`006`); not connected to the local-first runtime.
- **Production verification**: Google Drive OAuth live test on deployed origin and Android APK signing/build remain to be verified by the user.

## Implemented backend foundation (optional, not yet connected to a live database)

- Verified-identity company registration and platform approval primitives.
- Server-resolved company access context and fail-closed role/branch authorization.
- Audited branch create/deactivate endpoints; the final active branch cannot be deactivated.
- Owner/Admin-only member directory with role, membership status, and active branch assignments.
- Audited member role and branch assignment updates; server-side Owner/Admin policy.
- Invitation creation, directory, revocation, and acceptance APIs with draft PostgreSQL migrations (`001`–`006`).
- No production database, live authentication provider, or email/SMS delivery is configured.

## Development principles

- One repository; use the `main` branch.
- Mobile-first workflow; Android phone-friendly development.
- Secure company/tenant isolation and server-side permissions.
- Offline-first sync with safe conflict handling.
- Financial and stock records require auditability; no unsafe hard deletes.
