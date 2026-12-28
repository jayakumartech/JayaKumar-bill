package com.jayakumartech.bill.update

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import androidx.core.content.FileProvider
import com.jayakumartech.bill.BuildConfig
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import kotlin.concurrent.thread

/**
 * User-consented HTTPS auto-updater backed by official GitHub Releases.
 *
 * Security invariants:
 * - Only downloads APKs from https://github.com/jayakumartech/JayaKumar-bill/releases/
 * - Always verifies SHA-256 checksum when present before launching Android's installer
 * - Never attempts silent installation; Android's package installer always confirms
 */
object UpdateChecker {
    private const val MANIFEST_URL =
        "https://github.com/jayakumartech/JayaKumar-bill/releases/latest/download/latest.json"
    private const val ALLOWED_APK_PREFIX =
        "https://github.com/jayakumartech/JayaKumar-bill/releases/"

    fun checkForUpdates(activity: Activity, silentIfCurrent: Boolean = true) {
        thread(name = "jk-update-check") {
            try {
                val manifestText = fetchText(MANIFEST_URL)
                val json = JSONObject(manifestText)
                val remoteCode = json.optInt("versionCode", 0)
                val remoteName = json.optString("versionName", "")
                val apkUrl = json.optString("apkUrl", "")
                val expectedSha256 = json.optString("sha256", "").lowercase()
                val notes = json.optString("notes", "")

                if (!apkUrl.startsWith(ALLOWED_APK_PREFIX)) return@thread

                if (remoteCode > BuildConfig.VERSION_CODE) {
                    activity.runOnUiThread {
                        if (activity.isFinishing || activity.isDestroyed) return@runOnUiThread
                        showUpdateDialog(activity, remoteName, notes, apkUrl, expectedSha256)
                    }
                } else if (!silentIfCurrent) {
                    activity.runOnUiThread {
                        Toast.makeText(activity, "நீங்கள் சமீபத்திய பதிப்பைப் பயன்படுத்துகிறீர்கள்.", Toast.LENGTH_SHORT).show()
                    }
                }
            } catch (_: Exception) {
                if (!silentIfCurrent) {
                    activity.runOnUiThread {
                        Toast.makeText(activity, "Update சரிபார்க்க முடியவில்லை.", Toast.LENGTH_SHORT).show()
                    }
                }
            }
        }
    }

    private fun showUpdateDialog(
        activity: Activity,
        versionName: String,
        notes: String,
        apkUrl: String,
        expectedSha256: String
    ) {
        val message = buildString {
            append("புதிய பதிப்பு $versionName கிடைத்துள்ளது.")
            if (notes.isNotBlank()) {
                append("\n\n")
                append(notes)
            }
            append("\n\nஇப்போது பதிவிறக்கம் செய்து Update செய்யவா?")
        }
        AlertDialog.Builder(activity)
            .setTitle("புதிய Update")
            .setMessage(message)
            .setPositiveButton("Update") { _, _ ->
                if (!activity.packageManager.canRequestPackageInstalls()) {
                    Toast.makeText(
                        activity,
                        "தயவுசெய்து 'Install unknown apps' அனுமதியை இயக்கி மீண்டும் முயற்சிக்கவும்.",
                        Toast.LENGTH_LONG
                    ).show()
                    val intent = Intent(
                        Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:${activity.packageName}")
                    )
                    activity.startActivity(intent)
                    return@setPositiveButton
                }
                downloadAndInstall(activity, apkUrl, expectedSha256)
            }
            .setNegativeButton("பின்னர்", null)
            .show()
    }

    private fun downloadAndInstall(activity: Activity, apkUrl: String, expectedSha256: String) {
        Toast.makeText(activity, "Update பதிவிறக்கம் செய்யப்படுகிறது...", Toast.LENGTH_SHORT).show()
        thread(name = "jk-update-download") {
            try {
                val updatesDir = File(activity.cacheDir, "updates").apply { mkdirs() }
                val apkFile = File(updatesDir, "jayakumar-bill-update.apk")
                val conn = (URL(apkUrl).openConnection() as HttpURLConnection).apply {
                    connectTimeout = 10000
                    readTimeout = 30000
                    instanceFollowRedirects = true
                }
                conn.inputStream.use { input ->
                    apkFile.outputStream().use { output -> input.copyTo(output) }
                }
                conn.disconnect()

                if (expectedSha256.isNotBlank()) {
                    val actual = sha256Hex(apkFile)
                    if (actual != expectedSha256) {
                        apkFile.delete()
                        activity.runOnUiThread {
                            Toast.makeText(
                                activity,
                                "Update பாதுகாப்புச் சரிபார்ப்பு (SHA-256) தோல்வியடைந்தது.",
                                Toast.LENGTH_LONG
                            ).show()
                        }
                        return@thread
                    }
                }

                activity.runOnUiThread {
                    val apkUri = FileProvider.getUriForFile(
                        activity,
                        "${activity.packageName}.fileprovider",
                        apkFile
                    )
                    val installIntent = Intent(Intent.ACTION_VIEW).apply {
                        setDataAndType(apkUri, "application/vnd.android.package-archive")
                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    }
                    activity.startActivity(installIntent)
                }
            } catch (_: Exception) {
                activity.runOnUiThread {
                    Toast.makeText(activity, "Update பதிவிறக்கம் தோல்வியடைந்தது.", Toast.LENGTH_LONG).show()
                }
            }
        }
    }

    private fun fetchText(urlString: String): String {
        val conn = (URL(urlString).openConnection() as HttpURLConnection).apply {
            connectTimeout = 8000
            readTimeout = 8000
            instanceFollowRedirects = true
        }
        try {
            if (conn.responseCode !in 200..299) {
                throw IllegalStateException("HTTP ${conn.responseCode}")
            }
            return conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
        } finally {
            conn.disconnect()
        }
    }

    private fun sha256Hex(file: File): String {
        val digest = MessageDigest.getInstance("SHA-256")
        file.inputStream().use { input ->
            val buf = ByteArray(8192)
            while (true) {
                val read = input.read(buf)
                if (read <= 0) break
                digest.update(buf, 0, read)
            }
        }
        return digest.digest().joinToString("") { "%02x".format(it) }
    }
}
