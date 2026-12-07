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


## 7. User-confirmed architecture decision — 2026-12-07

Selected: local database + Google Drive backup only + no paid hosting. This supersedes the earlier Supabase/shared-backend candidate for the current release.

- Android: Kotlin + Jetpack Compose + Room + Android Keystore + WorkManager.
- Web/PWA: existing static web client, service worker, IndexedDB + WebCrypto.
- Hosting: GitHub Pages for static assets only.
- Backup: encrypted archives in the user's Google Drive app-specific folder, subject to OAuth approval and storage quota.
- No cloud database, Vercel, or paid API hosting.

The existing FastAPI/PostgreSQL foundation is preserved as optional future self-hosted/LAN mode and is not the current runtime. No live cross-device sync, central session revocation, or SMS OTP can be promised under this baseline. See docs/LOCAL_FIRST_AUTH_SESSION_SECURITY.md.
