package com.fluix.launcher

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.Drawable
import android.net.Uri
import android.os.Build
import android.provider.MediaStore
import android.provider.Settings
import android.util.Base64
import android.webkit.JavascriptInterface
import android.webkit.WebView
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedInputStream
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.zip.ZipInputStream
import kotlin.concurrent.thread

class FluixNativeBridge(
    private val context: Context,
    private val webView: WebView
) {

    private val prefs by lazy {
        context.getSharedPreferences("fluix_ota_prefs", Context.MODE_PRIVATE)
    }

    @JavascriptInterface
    fun getInstalledApps(): String {
        val pm = context.packageManager
        val intent = Intent(Intent.ACTION_MAIN).apply {
            addCategory(Intent.CATEGORY_LAUNCHER)
        }

        val resolveInfos = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            pm.queryIntentActivities(intent, PackageManager.ResolveInfoFlags.of(0L))
        } else {
            @Suppress("DEPRECATION")
            pm.queryIntentActivities(intent, 0)
        }

        val list = JSONArray()
        val seenPackages = HashSet<String>()

        resolveInfos
            .sortedBy { it.loadLabel(pm).toString().lowercase() }
            .forEach { info ->
                val pkg = info.activityInfo.packageName
                if (pkg == context.packageName || !seenPackages.add(pkg)) {
                    return@forEach
                }

                val label = info.loadLabel(pm).toString()
                val iconBase64 = runCatching {
                    drawableToBase64(info.loadIcon(pm))
                }.getOrDefault("")

                val obj = JSONObject().apply {
                    put("packageName", pkg)
                    put("name", label)
                    put("iconBase64", iconBase64)
                }
                list.put(obj)
            }

        return list.toString()
    }

    @JavascriptInterface
    fun launchApp(packageName: String): Boolean {
        return try {
            val launchIntent = context.packageManager.getLaunchIntentForPackage(packageName)
                ?: return false
            launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(launchIntent)
            true
        } catch (_: Exception) {
            false
        }
    }

    @JavascriptInterface
    fun openAppInfo(packageName: String) {
        try {
            val intent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                data = Uri.fromParts("package", packageName, null)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
        } catch (_: Exception) {
        }
    }

    @JavascriptInterface
    fun openDefaultLauncherSettings() {
        try {
            val intent = Intent(Settings.ACTION_HOME_SETTINGS).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
        } catch (_: Exception) {
            val fallback = Intent(Settings.ACTION_SETTINGS).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(fallback)
        }
    }

    @JavascriptInterface
    fun isDefaultLauncher(): Boolean {
        val intent = Intent(Intent.ACTION_MAIN).apply {
            addCategory(Intent.CATEGORY_HOME)
        }
        val resolveInfo = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            context.packageManager.resolveActivity(
                intent,
                PackageManager.ResolveInfoFlags.of(PackageManager.MATCH_DEFAULT_ONLY.toLong())
            )
        } else {
            @Suppress("DEPRECATION")
            context.packageManager.resolveActivity(intent, PackageManager.MATCH_DEFAULT_ONLY)
        }
        return resolveInfo?.activityInfo?.packageName == context.packageName
    }

    @SuppressLint("WrongConstant")
    @JavascriptInterface
    fun expandNotifications() {
        try {
            val statusBarService = context.getSystemService("statusbar") ?: return
            val statusBarManager = Class.forName("android.app.StatusBarManager")
            val method = statusBarManager.getMethod("expandNotificationsPanel")
            method.invoke(statusBarService)
        } catch (_: Exception) {
        }
    }

    @JavascriptInterface
    fun launchCamera() {
        try {
            val intent = Intent(MediaStore.INTENT_ACTION_STILL_IMAGE_CAMERA).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
        } catch (_: Exception) {
        }
    }

    @JavascriptInterface
    fun getAppVersionInfo(): String {
        val otaDir = File(context.filesDir, "web_ota")
        val hasOtaBundle = File(otaDir, "index.html").isFile
        val otaCommitSha = if (hasOtaBundle) {
            prefs.getString("ota_commit_sha", "") ?: ""
        } else {
            ""
        }
        val otaBuildNumber = if (hasOtaBundle) {
            prefs.getInt("ota_build_number", BuildConfig.FLUIX_BUILD_NUMBER)
        } else {
            BuildConfig.FLUIX_BUILD_NUMBER
        }

        val effectiveCommitSha = otaCommitSha.ifEmpty { BuildConfig.FLUIX_COMMIT_SHA }

        return try {
            val info = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                context.packageManager.getPackageInfo(
                    context.packageName,
                    PackageManager.PackageInfoFlags.of(0L)
                )
            } else {
                @Suppress("DEPRECATION")
                context.packageManager.getPackageInfo(context.packageName, 0)
            }
            val code = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                info.longVersionCode
            } else {
                @Suppress("DEPRECATION")
                info.versionCode.toLong()
            }
            JSONObject().apply {
                put("versionName", info.versionName ?: "1.0.0")
                put("versionCode", code)
                put("repo", BuildConfig.FLUIX_REPO)
                put("apkCommitSha", BuildConfig.FLUIX_COMMIT_SHA)
                put("commitSha", effectiveCommitSha)
                put("buildNumber", otaBuildNumber)
                put("hasOtaBundle", hasOtaBundle)
            }.toString()
        } catch (_: Exception) {
            JSONObject().apply {
                put("versionName", "1.0.0")
                put("versionCode", 1)
                put("repo", BuildConfig.FLUIX_REPO)
                put("apkCommitSha", BuildConfig.FLUIX_COMMIT_SHA)
                put("commitSha", effectiveCommitSha)
                put("buildNumber", otaBuildNumber)
                put("hasOtaBundle", hasOtaBundle)
            }.toString()
        }
    }

    @JavascriptInterface
    fun downloadAndApplyWebOta(zipUrl: String, commitSha: String, buildNumber: Int): Boolean {
        val parsed = runCatching { Uri.parse(zipUrl) }.getOrNull() ?: return false
        val host = parsed.host?.lowercase() ?: return false
        if (parsed.scheme != "https" ||
            (!host.endsWith("github.com") && !host.endsWith("githubusercontent.com"))
        ) {
            emitOtaEvent(0, "error", commitSha, buildNumber, "Only HTTPS GitHub release URLs are permitted.")
            return false
        }

        thread {
            val stagingDir = File(context.filesDir, "web_ota_staging")
            val otaDir = File(context.filesDir, "web_ota")
            val zipFile = File(context.cacheDir, "fluix-web-bundle.zip")

            try {
                emitOtaEvent(8, "downloading", commitSha, buildNumber, null)

                var currentUrl = zipUrl
                var connection: HttpURLConnection
                var redirects = 0
                while (true) {
                    connection = (URL(currentUrl).openConnection() as HttpURLConnection).apply {
                        instanceFollowRedirects = false
                        connectTimeout = 15000
                        readTimeout = 30000
                    }
                    val code = connection.responseCode
                    if (code in 300..399) {
                        val location = connection.getHeaderField("Location") ?: break
                        connection.disconnect()
                        currentUrl = location
                        redirects++
                        if (redirects > 6) break
                    } else {
                        break
                    }
                }

                if (connection.responseCode !in 200..299) {
                    emitOtaEvent(0, "error", commitSha, buildNumber, "Download failed (HTTP ${connection.responseCode}).")
                    return@thread
                }

                val totalBytes = connection.contentLengthLong
                var downloadedBytes = 0L

                connection.inputStream.use { input ->
                    FileOutputStream(zipFile).use { output ->
                        val buffer = ByteArray(16 * 1024)
                        var bytesRead: Int
                        var lastPct = 8
                        while (input.read(buffer).also { bytesRead = it } != -1) {
                            output.write(buffer, 0, bytesRead)
                            downloadedBytes += bytesRead
                            if (totalBytes > 0) {
                                val pct = (8 + (downloadedBytes * 62) / totalBytes).toInt().coerceIn(8, 70)
                                if (pct >= lastPct + 5) {
                                    lastPct = pct
                                    emitOtaEvent(pct, "downloading", commitSha, buildNumber, null)
                                }
                            }
                        }
                    }
                }

                emitOtaEvent(75, "unpacking", commitSha, buildNumber, null)

                if (stagingDir.exists()) stagingDir.deleteRecursively()
                stagingDir.mkdirs()

                val canonicalStaging = stagingDir.canonicalPath
                ZipInputStream(BufferedInputStream(zipFile.inputStream())).use { zis ->
                    var entry = zis.nextEntry
                    val buffer = ByteArray(16 * 1024)
                    while (entry != null) {
                        val outFile = File(stagingDir, entry.name)
                        val canonicalOut = outFile.canonicalPath
                        if (!canonicalOut.startsWith(canonicalStaging + File.separator)) {
                            throw SecurityException("Blocked invalid zip entry: ${entry.name}")
                        }
                        if (entry.isDirectory) {
                            outFile.mkdirs()
                        } else {
                            outFile.parentFile?.mkdirs()
                            FileOutputStream(outFile).use { fos ->
                                var count: Int
                                while (zis.read(buffer).also { count = it } != -1) {
                                    fos.write(buffer, 0, count)
                                }
                            }
                        }
                        zis.closeEntry()
                        entry = zis.nextEntry
                    }
                }

                if (!File(stagingDir, "index.html").isFile) {
                    stagingDir.deleteRecursively()
                    emitOtaEvent(0, "error", commitSha, buildNumber, "Bundle zip is missing index.html.")
                    return@thread
                }

                if (otaDir.exists()) otaDir.deleteRecursively()
                if (!stagingDir.renameTo(otaDir)) {
                    stagingDir.copyRecursively(otaDir, overwrite = true)
                    stagingDir.deleteRecursively()
                }
                zipFile.delete()

                prefs.edit()
                    .putString("ota_commit_sha", commitSha)
                    .putInt("ota_build_number", buildNumber)
                    .apply()

                emitOtaEvent(100, "ready", commitSha, buildNumber, null)
            } catch (e: Exception) {
                stagingDir.deleteRecursively()
                emitOtaEvent(0, "error", commitSha, buildNumber, e.message ?: "Failed to unpack web OTA bundle.")
            }
        }

        return true
    }

    @JavascriptInterface
    fun reloadWebView() {
        webView.post {
            webView.clearCache(true)
            webView.loadUrl("https://appassets.androidplatform.net/assets/www/index.html")
        }
    }

    @JavascriptInterface
    fun clearWebOta() {
        val otaDir = File(context.filesDir, "web_ota")
        if (otaDir.exists()) otaDir.deleteRecursively()
        prefs.edit().remove("ota_commit_sha").remove("ota_build_number").apply()
        reloadWebView()
    }

    @JavascriptInterface
    fun openExternalUrl(url: String) {
        val parsed = runCatching { Uri.parse(url) }.getOrNull() ?: return
        if (parsed.scheme != "https") return
        try {
            val intent = Intent(Intent.ACTION_VIEW, parsed).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
        } catch (_: Exception) {
        }
    }

    private fun emitOtaEvent(
        progress: Int,
        status: String,
        commitSha: String,
        buildNumber: Int,
        error: String?
    ) {
        val payload = JSONObject().apply {
            put("progress", progress)
            put("status", status)
            put("commitSha", commitSha)
            put("buildNumber", buildNumber)
            if (error != null) put("error", error)
        }.toString()

        webView.post {
            webView.evaluateJavascript(
                "window.dispatchEvent(new CustomEvent('fluix:otaProgress', { detail: $payload }));",
                null
            )
        }
    }

    private fun drawableToBase64(drawable: Drawable): String {
        val size = 96
        val bitmap = if (drawable is BitmapDrawable && drawable.bitmap != null) {
            Bitmap.createScaledBitmap(drawable.bitmap, size, size, true)
        } else {
            Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888).also { bmp ->
                val canvas = Canvas(bmp)
                drawable.setBounds(0, 0, canvas.width, canvas.height)
                drawable.draw(canvas)
            }
        }

        val stream = ByteArrayOutputStream()
        bitmap.compress(Bitmap.CompressFormat.PNG, 90, stream)
        return Base64.encodeToString(stream.toByteArray(), Base64.NO_WRAP)
    }
}
