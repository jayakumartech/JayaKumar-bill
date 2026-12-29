package com.jayakumartech.bill

import android.annotation.SuppressLint
import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.appcompat.app.AppCompatActivity
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import com.jayakumartech.bill.update.UpdateChecker
import com.jayakumartech.bill.worker.BackupWorker

class MainActivity : AppCompatActivity() {
    private lateinit var webView: WebView
    private lateinit var rootContainer: FrameLayout
    private var authenticated = false

    private val appUrl = "https://jayakumartech.github.io/JayaKumar-bill/"
    private val trustedHosts = setOf("jayakumartech.github.io", "accounts.google.com")

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        BackupWorker.scheduleDaily(this)

        // Ensure consistent edge-to-edge behavior across Android 8–16 (dark Liquid Glass default)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        val controller = WindowInsetsControllerCompat(window, window.decorView)
        controller.isAppearanceLightStatusBars = false
        controller.isAppearanceLightNavigationBars = false

        webView = WebView(this).apply {
            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(
                    view: WebView?,
                    request: WebResourceRequest?
                ): Boolean {
                    val uri = request?.url ?: return false
                    if (uri.scheme == "https" && uri.host in trustedHosts) {
                        return false
                    }
                    startActivity(Intent(Intent.ACTION_VIEW, uri))
                    return true
                }
            }
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.databaseEnabled = true
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            settings.cacheMode = WebSettings.LOAD_DEFAULT
            addJavascriptInterface(AndroidBiometricBridge(), "AndroidBiometric")
            addJavascriptInterface(AndroidUpdaterBridge(), "AndroidUpdater")
            addJavascriptInterface(AndroidThemeBridge(), "AndroidTheme")
            loadUrl(appUrl)
        }

        rootContainer = FrameLayout(this).apply {
            setBackgroundColor(Color.parseColor("#07090F"))
            addView(
                webView,
                FrameLayout.LayoutParams(
                    FrameLayout.LayoutParams.MATCH_PARENT,
                    FrameLayout.LayoutParams.MATCH_PARENT
                )
            )
        }

        ViewCompat.setOnApplyWindowInsetsListener(rootContainer) { view, windowInsets ->
            val insets = windowInsets.getInsets(
                WindowInsetsCompat.Type.systemBars() or
                    WindowInsetsCompat.Type.displayCutout() or
                    WindowInsetsCompat.Type.ime()
            )
            view.setPadding(insets.left, insets.top, insets.right, insets.bottom)
            WindowInsetsCompat.CONSUMED
        }

        setContentView(rootContainer)

        UpdateChecker.checkForUpdates(this, silentIfCurrent = true)
        promptBiometricIfAvailable(closeOnCancel = true)
    }

    private fun canUseBiometric(): Boolean {
        val authenticators = BiometricManager.Authenticators.BIOMETRIC_STRONG or
            BiometricManager.Authenticators.DEVICE_CREDENTIAL
        return BiometricManager.from(this).canAuthenticate(authenticators) ==
            BiometricManager.BIOMETRIC_SUCCESS
    }

    private fun promptBiometricIfAvailable(
        closeOnCancel: Boolean,
        onResult: ((Boolean, String) -> Unit)? = null
    ) {
        if (closeOnCancel && authenticated) {
            onResult?.invoke(true, "")
            return
        }
        if (!canUseBiometric()) {
            authenticated = true
            onResult?.invoke(false, "Biometric/Screen Lock is not set up on this device.")
            return
        }

        val authenticators = BiometricManager.Authenticators.BIOMETRIC_STRONG or
            BiometricManager.Authenticators.DEVICE_CREDENTIAL
        val executor = ContextCompat.getMainExecutor(this)
        val prompt = BiometricPrompt(
            this,
            executor,
            object : BiometricPrompt.AuthenticationCallback() {
                override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                    super.onAuthenticationSucceeded(result)
                    authenticated = true
                    onResult?.invoke(true, "")
                }

                override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
                    super.onAuthenticationError(errorCode, errString)
                    onResult?.invoke(false, errString.toString())
                    if (closeOnCancel && (
                        errorCode == BiometricPrompt.ERROR_NEGATIVE_BUTTON ||
                            errorCode == BiometricPrompt.ERROR_USER_CANCELED
                        )
                    ) {
                        finish()
                    }
                }

                override fun onAuthenticationFailed() {
                    super.onAuthenticationFailed()
                }
            }
        )

        val info = BiometricPrompt.PromptInfo.Builder()
            .setTitle("JayaKumar Bill")
            .setSubtitle("தொடர Fingerprint / Screen Lock மூலம் திறக்கவும்")
            .setAllowedAuthenticators(authenticators)
            .build()
        prompt.authenticate(info)
    }

    inner class AndroidBiometricBridge {
        @JavascriptInterface
        fun isAvailable(): Boolean = canUseBiometric()

        @JavascriptInterface
        fun authenticate() {
            runOnUiThread {
                promptBiometricIfAvailable(closeOnCancel = false) { ok, err ->
                    val safeErr = err.replace("\\", "\\\\").replace("'", "\\'")
                    val js = "window.__jkNativeBioResult && window.__jkNativeBioResult(${if (ok) "true" else "false"}, '$safeErr');"
                    webView.evaluateJavascript(js, null)
                }
            }
        }
    }

    inner class AndroidUpdaterBridge {
        @JavascriptInterface
        fun getVersionName(): String = BuildConfig.VERSION_NAME

        @JavascriptInterface
        fun getVersionCode(): Int = BuildConfig.VERSION_CODE

        @JavascriptInterface
        fun checkForUpdates() {
            runOnUiThread {
                UpdateChecker.checkForUpdates(this@MainActivity, silentIfCurrent = false)
            }
        }
    }

    inner class AndroidThemeBridge {
        @JavascriptInterface
        fun setDarkBars(isDark: Boolean) {
            runOnUiThread {
                val controller = WindowInsetsControllerCompat(window, window.decorView)
                controller.isAppearanceLightStatusBars = !isDark
                controller.isAppearanceLightNavigationBars = !isDark
                if (this@MainActivity::rootContainer.isInitialized) {
                    rootContainer.setBackgroundColor(Color.parseColor(if (isDark) "#07090F" else "#F1F5F9"))
                }
            }
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        if (this::webView.isInitialized && webView.canGoBack()) {
            webView.goBack()
        } else {
            super.onBackPressed()
        }
    }
}
