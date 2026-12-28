# JayaKumar Bill — Android App

Kotlin/Android project aligned with the local-first architecture:

- **Room (`data/`)**: Local database schema (`ProductEntity`, `CustomerEntity`, `SupplierEntity`, `InvoiceEntity`, `PurchaseEntity`, `ExpenseEntity`) with bilingual `nameTa`, GST, cancel/void, and Udhaar fields.
- **Android Keystore (`security/KeystoreCrypto.kt`)**: AES-256-GCM encryption helper backed by `AndroidKeyStore`.
- **WorkManager (`worker/BackupWorker.kt`)**: Daily periodic backup check scheduler.
- **In-App Auto-Updater (`update/UpdateChecker.kt`)**: Checks `latest.json` from official GitHub Releases, enforces the official HTTPS prefix, verifies **SHA-256** checksum before launch, and opens Android's standard package installer via scoped `FileProvider`.
- **Hardened `MainActivity` & `AndroidManifest.xml`**: `allowBackup="false"`, `usesCleartextTraffic="false"`, `allowFileAccess="false"`, `MIXED_CONTENT_NEVER_ALLOW`, and trusted-origin allowlist (`jayakumartech.github.io`, `accounts.google.com`).

## 1. Permanent Signing Setup (prevents signature mismatch forever)

Generate **one permanent keystore** (keep a secure offline backup — **never commit it to Git**):

```bash
keytool -genkeypair -v -keystore release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias jayakumar-bill
base64 -w 0 release.jks
```

Add these 4 secrets in GitHub → **Settings → Secrets and variables → Actions**:

| Secret | Value |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | Single-line base64 string of `release.jks` |
| `ANDROID_STORE_PASSWORD` | Keystore password |
| `ANDROID_KEY_ALIAS` | `jayakumar-bill` |
| `ANDROID_KEY_PASSWORD` | Key password |

Once set, `.github/workflows/android-build.yml` automatically builds a **consistently signed release APK** with a monotonically increasing `versionCode` (`github.run_number`), computes its SHA-256 checksum, and publishes `jayakumar-bill.apk` + `latest.json` to GitHub Releases. Every future APK will upgrade cleanly over the previous one with **no signature mismatch**.

## 2. Google Play Protect Note

This app applies legitimate Android hardening: stable release signing key, minimum permissions (`INTERNET` + `REQUEST_INSTALL_PACKAGES` for updates), HTTPS-only traffic, R8 shrinking, and restricted WebView navigation.

However, Google Play Protect cannot be bypassed in code and may still display an "unknown app/developer" warning for APKs sideloaded outside the Google Play Store. To remove that warning completely, publish via Google Play (or closed testing) or submit the permanently signed APK through Google's Play Protect appeal form.
