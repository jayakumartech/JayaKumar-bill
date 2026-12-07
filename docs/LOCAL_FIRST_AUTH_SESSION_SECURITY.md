# Local-First Authentication & Session Security

**Status:** Local-first architecture locked; Web/PWA IndexedDB storage foundation implemented. Encryption, app lock, Android authentication and Drive backup remain unimplemented.  
**Repository:** `jayakumartech/JayaKumar-bill`  
**Branch:** `main`  
**Decision:** Local database on each device; Google Drive is backup storage only; no paid hosting and no cloud database.

## 1. Security boundary

JayaKumar Bill will operate as a local-first application:
- Android: Room database is the local source of truth.
- Website/PWA: IndexedDB is the local source of truth.
- Service worker: caches application assets; it is not a database or sync server.
- Google Drive: stores encrypted backup archives only.
- GitHub Pages: serves static web/PWA assets only.
- No always-on hosted API, cloud database, Vercel deployment, or paid backend is part of the selected baseline.

The Android and web databases are separate. A Google Drive backup can move data between devices through an explicit restore process, but this is not live synchronization. A restore must show the backup timestamp, company scope, device/source metadata, and overwrite/merge warning before changing local data.

## 2. Important capability trade-offs

The local-only decision changes the capabilities of the earlier shared-backend design:

| Capability | Local-only behavior |
|---|---|
| One device, one operator | Supported target |
| Multiple companies on one device | Can be stored locally |
| Multiple staff profiles on one device | Can be implemented as local profiles, but are not centrally verified |
| Multiple branches | Can be stored locally |
| Two devices using the same live database | Not supported |
| Live cross-device stock/invoice synchronization | Not supported |
| Central invitations and account linking | Not supported without a trusted server |
| Remote logout / remote device revocation | Not supported without a trusted online authority |
| Central login history / failed-login alerts | Not supported |
| Local audit history | Supported, subject to device integrity |
| Google Drive backup/restore | Supported as encrypted file backup, after OAuth and restore testing |
| OTP over SMS | Not included in the no-paid baseline; SMS delivery has a per-message cost |
| Google sign-in | Optional identity/Drive authorization only; it does not create shared live data or server-enforced roles |

If multi-device live collaboration, remote revocation, centrally enforced roles, or shared live inventory becomes mandatory, the architecture must change to a trusted local-network server or a hosted backend. Google Drive backup must not be misrepresented as synchronization.

## 3. Local authentication and app unlock

### Android
- Use Android Credential Manager only if Google account sign-in is enabled as an optional identity feature.
- Protect local encryption keys with Android Keystore.
- Require device credential or biometric confirmation to unlock the app according to the user's security setting.
- Never store PINs, passwords, access tokens, or encryption keys in plain text or SharedPreferences.
- Local role/profile checks are app-level controls; they do not provide central account verification.

### Web/PWA
- Use WebCrypto for encryption operations and IndexedDB for application data.
- Never store passwords, PINs, OAuth refresh tokens, or raw encryption keys in localStorage.
- Use a reviewed password-based key derivation design and authenticated encryption; version the encrypted data envelope so algorithms can be upgraded.
- Explain that browser-local protection cannot defend against a compromised device, malicious browser extensions, same-origin script injection, or a user with full device/browser control.
- Use a clear lock screen and inactivity lock; do not claim that this equals server-side session revocation.

### Google identity and Drive access
- Treat Google sign-in and Google Drive authorization as separate scopes and permissions.
- Request the minimum Drive scope needed for the app-specific backup folder.
- Use OAuth authorization code with PKCE for public clients where supported.
- Keep short-lived access tokens in memory where practical; never commit credentials or put client secrets in the web bundle.
- Google account identity is not proof of company membership, role, branch access, or approval.
- Do not automatically link local profiles by matching email addresses.

## 4. Backup encryption and restore

- Encrypt backup contents before upload; Google Drive is storage, not the encryption boundary.
- Use authenticated encryption (AES-GCM or an equally reviewed platform primitive) with unique nonces.
- Derive or unwrap the backup key using a reviewed, versioned key-management design. Do not store the only recovery key beside the encrypted backup.
- A lost recovery secret may make backups unrecoverable; explain this before enabling encrypted backup.
- Include schema version, backup format version, created time, app version, company identifiers, and integrity metadata in the encrypted payload.
- Validate the full archive before replacing local data.
- Restore must be transactional where the local database supports it, preserve a pre-restore backup, and produce an audit event.
- Android WorkManager can provide best-effort scheduled backup. A PWA cannot guarantee a daily background task while the browser is closed; web backup runs when the app is active or through browser-supported best-effort background facilities.
- Test backup and restore on a second device before relying on the feature.

## 5. Session lifecycle under local-only mode

There is no central backend session to refresh or revoke in this architecture. The session is a device-local unlocked state:
1. App starts locked.
2. User authenticates locally using the configured device credential/biometric or app unlock method.
3. The app unlocks the local encryption key for the current app session.
4. Inactivity, app background timeout, manual lock, or device lock returns the app to locked state.
5. Sign-out clears in-memory keys and tokens; it does not delete business data unless the user explicitly chooses data removal.
6. Remote logout is unavailable because no trusted always-online session authority exists.

Do not implement fake refresh-token rotation, remote logout, server-side device revocation, or central session history without a real trusted server and persistent session store.

## 6. Existing FastAPI backend boundary

The existing FastAPI code contains a provider-neutral OIDC/JWKS bearer-token verification boundary and company/member APIs backed by PostgreSQL. It is not a deployed backend, and no live OIDC provider or production database is configured.

Under the selected local-only baseline:
- Do not connect the PWA or Android app to this API as a required production dependency.
- Do not enable public company/member APIs or treat the current OIDC verifier as a complete login/session system.
- Preserve the code and tests as an optional future self-hosted backend foundation; do not delete or rewrite it as part of this decision.
- Any future LAN/self-hosted backend mode requires a separate explicit architecture review, server-side persistent sessions, trusted authorization, backups, and security tests.

## 7. Security phase exit criteria

Before calling local authentication/session security complete:
- Android local key protection and lock lifecycle tests pass.
- Web/PWA encryption and lock lifecycle tests pass.
- No secrets are stored in localStorage, source control, or client bundles.
- Google Drive OAuth scopes are minimal and consent behavior is tested.
- Backup archives are encrypted, versioned, and integrity-checked.
- Wrong password/recovery secret, corrupted backup, interrupted restore, and schema migration tests pass.
- Sign-out, timeout, app background, device reboot, and key-loss behavior are tested.
- UI clearly distinguishes local sign-out, Google sign-out, backup, restore, and data deletion.
- Limitations around remote logout, OTP, and live multi-device sync are disclosed.

**Current phase state:** Architecture boundary documented. No authentication/session implementation is claimed complete yet.

## 8. Web/PWA local storage implementation update (2026-12-07)

The first storage implementation slice has been added to the existing web client:
- `assets/storage.js` provides IndexedDB version 1 with a single versioned workspace record.
- Legacy `jayakumar_bill_v1` migration validates required sections and commits to IndexedDB before removing the old key.
- Invalid legacy data and IndexedDB initialization failures preserve the legacy copy and stop app initialization rather than silently creating a replacement workspace.
- An existing IndexedDB workspace takes precedence over any stale legacy key.
- Browser tests cover empty install, migration of products/customers/invoices/settings, reload persistence, malformed legacy data, and missing IndexedDB.

This is a storage foundation only. It does not encrypt records, derive or protect a recovery key, implement an app lock, or provide authentication/session controls. The first verification run passed 7 browser tests, but its JavaScript syntax-check command was malformed and did not independently check every source file. A CI correction is committed; rerun and expanded migration/backup tests are required before this slice is fully verified. Next: complete CI verification, then design WebCrypto key derivation and unlock lifecycle before implementing encryption.
