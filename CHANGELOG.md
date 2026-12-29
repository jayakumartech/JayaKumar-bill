# JayaKumar Bill — Release Notes / அப்டேட் குறிப்புகள்

## v1.1.0 (Latest)
- **Apple iOS Liquid Glass Dark Theme (with Light/Dark toggle ☀️/🌙):**
  - `website-builder-liquid-glass` & `web-app-development` skills படி முழு UX redesign: `#07090f` obsidian surfaces, `backdrop-filter: blur(20px) saturate(180%)`, Inter + Noto Sans Tamil typography, specular glass borders, `44px` minimum mobile touch targets, `prefers-reduced-motion` support.
  - Complete SEO, Open Graph & Twitter Card metadata + Android `AndroidTheme` live status/nav bar color sync.
- **Vyapar / myBillBook / TallyPrime-Style Business Reports (`assets/reports.js`):**
  - Date-range filters (`மொத்தம்`, `இன்று`, `7 நாட்கள்`, `இந்த மாதம்`, `கடந்த மாதம்`).
  - 7-day **Sales Trend** bar chart & **Net Margin %**.
  - **Payment Mode Breakdown** (Cash / UPI / Bank Transfer / Card / Credit).
  - **GSTR-1 Style Slab-wise GST Table** (`0%`, `5%`, `12%`, `18%`, `28%`).
  - **Top-Selling Products**, **Customer Udhaar Aging**, and **Stock Valuation / Low-Stock Reorder Alert**.

## v1.0.9
- **Auto English/Tanglish → Tamil Converter (`assets/search.js`):**
  - 120+ retail/furniture/metal/vessel/appliance/grocery/customer சொற்கள் + offline phonetic transliteration.
  - உம்: `bero` → `பீரோ`, `chair` → `நாற்காலி`, `brass vessel` → `பித்தளை பாத்திரம்`, `cooker` → `குக்கர்`, `5L steel cooker` → `5L எஃகு குக்கர்`.
  - இங்கிலீஷில் டைப் செய்யும்போது தமிழ் பெயர் தானாக நிரம்பி, **English + Tamil இரண்டும் சேமிக்கப்படும்** (கைமுறையாக மாற்றினாலும் மதிக்கப்படும்).
- **Full Drag-and-Drop Invoice Editor (`assets/invoice-editor.js`):**
  - 8 பில் பிரிவுகளை drag ⋮⋮ அல்லது `↑ ↓` மூலம் வரிசைப்படுத்தலாம் + ஒவ்வொன்றையும் show/hide செய்யலாம்.
  - A4, A5, Thermal 80mm, Thermal 58mm paper sizes, Table styles (Striped/Grid/Minimal), Header alignment, Logo size, Font size slider, Accent Color presets.
  - 14+ field toggles, Watermark, Bank Name/Branch/A/C/IFSC, UPI ID, Terms & Conditions, Authorized & Customer Signatures, Thank You Footer.
  - Live Preview, `Template சேமி`, `Test Print`, மற்றும் தனி **`இயல்புநிலைக்கு மீட்டமை (Reset)`** button.

## v1.0.8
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
