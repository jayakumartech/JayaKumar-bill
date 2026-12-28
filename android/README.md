# JayaKumar Bill — Android App (Scaffold)

This folder contains the Kotlin/Android scaffold aligned with the local-first architecture:

- **Room (`data/`)**: Local database schema (`ProductEntity`, `CustomerEntity`, `SupplierEntity`, `InvoiceEntity`, `PurchaseEntity`, `ExpenseEntity`) with bilingual `nameTa`, GST, cancel/void, and Udhaar fields.
- **Android Keystore (`security/KeystoreCrypto.kt`)**: AES-256-GCM encryption helper backed by `AndroidKeyStore`.
- **WorkManager (`worker/BackupWorker.kt`)**: Daily periodic backup check scheduler.
- **MainActivity (`MainActivity.kt`)**: Android shell hosting the deployed JayaKumar Bill PWA (`https://jayakumartech.github.io/JayaKumar-bill/`) while native screens are built out.
- **`android:allowBackup="false"`**: Prevents unencrypted OS auto-backups.

## Status

Scaffold created. Not yet compiled into a signed APK in this environment (requires Android SDK / Gradle in Android Studio or a CI runner with Android SDK).
