# JayaKumar Bill — Release Notes / அப்டேட் குறிப்புகள்

## v1.0.8 (Latest)
- **Android Status Bar / Notification Bar Overlap Fix:**
  - Android 15/16 edge-to-edge திரைகளில் ஆப்பின் மேல் பட்டை (topbar) notification bar-க்கு அடியில் மறைந்த பிரச்சனையை **`WindowInsetsCompat` (status bar + camera cutout + bottom gesture bar + keyboard IME)** மூலம் நிரந்தரமாகச் சரிசெய்யப்பட்டது.
  - Light `#F1F5F9` status bar + dark icons + PWA safe-area CSS (`env(safe-area-inset-top)`).

## v1.0.7
- **In-App Update Center (Settings → App Updates & Release Notes):**
  - இப்போது GitHub-க்குப் போகாமலேயே, ஆப்பின் உள்ளே இருந்தே **`Update சரிபார்`** தட்டி புதிய APK-ஐப் பதிவிறக்கி update செய்யலாம்.
  - தற்போதைய installed version & சமீபத்திய release notes ஆப்பிற்குள்ளேயே காட்டும்.
  - Android APK-க்குள் **`AndroidUpdater`** native bridge மூலம் SHA-256 security check + `FileProvider` installer நேரடியாகத் திறக்கும்.
- **Automated Release Notes in CI:**
  - இனிமேல் வெளியாகும் ஒவ்வொரு APK release-லும் `latest.json` & GitHub Release notes-இல் உண்மையான மாற்றங்களின் சுருக்கம் தானாகச் சேரும்.

## v1.0.6
- **Native Biometric Login Fix (Android APK):**
  - WebView-ல் `"Biometric login is not supported"` பிழையைச் சரிசெய்து **`AndroidBiometric` native `BiometricPrompt` bridge** சேர்க்கப்பட்டது.
- **Mobile Screenshot UI Fixes:**
  - `[hidden]` CSS bug fix (இயக்காத `நீக்கு` / `Sign Out` buttons மறைக்கப்படும்).
  - Toast message பெரிய வட்டமாகத் தெரிந்ததை சுத்தமான rounded rectangle-ஆக மாற்றியது.
  - `360×800` mobile header `"அமைப்புகள்"` வெட்டுப்படாமல் முழுமையாகத் தெரியும்.
  - Dashboard 2×2 KPI cards சம உயரம் + நசுங்காத icons.

## v1.0.5
- **Complete Responsive Redesign:** Desktop dark slate sidebar, Tablet auto-stacking, Mobile Bottom Navigation Bar (`முகப்பு`, `பில்`, `பொருள்`, `வாடிக்.`, `மேலும்`).
- **Custom Brand Logo & Android Adaptive Icon:** Invoice + Gold ₹ Badge logo.
- **WebAuthn + Android BiometricPrompt** login UI.

## v1.0.3
- **Per-product HSN/SAC & GST%**, **Quotations / Estimates (`QT-0001` → `பில் ஆக்கு`)**, **Supplier Edit & Purchase `பாக்கி` / `செலுத்து`**, **Reports GST Summary (Taxable, CGST, SGST, Total GST)**.

## v1.0.2
- First permanently signed release APK (GitHub Actions Secrets keystore — zero signature mismatch on future updates).
- In-app GitHub Releases auto-updater (`UpdateChecker.kt`) with SHA-256 verification.
