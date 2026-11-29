package com.fluix.launcher

import android.annotation.SuppressLint
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.graphics.Color
import android.os.Bundle
import android.view.View
import android.view.WindowManager
import android.webkit.MimeTypeMap
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.WindowCompat
import androidx.webkit.WebViewAssetLoader
import java.io.File
import java.io.FileInputStream

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView

    private val packageChangeReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            if (::webView.isInitialized) {
                webView.post {
                    webView.evaluateJavascript(
                        "window.dispatchEvent(new CustomEvent('fluix:appsChanged'));",
                        null
                    )
                }
            }
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // Keep the user's real wallpaper visible and completely untouched behind Fluix
        WindowCompat.setDecorFitsSystemWindows(window, false)
        window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WALLPAPER)
        window.statusBarColor = Color.TRANSPARENT
        window.navigationBarColor = Color.TRANSPARENT

        val otaDir = File(filesDir, "web_ota")
        val apkAssetsHandler = WebViewAssetLoader.AssetsPathHandler(this)

        // Local override loader: checks internal web_ota/ first, falls back to APK assets/www/
        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/www/") { path ->
                val cleanPath = path.trimStart('/').ifEmpty { "index.html" }

                val hasOtaIndex = File(otaDir, "index.html").isFile
                if (hasOtaIndex) {
                    val otaFile = File(otaDir, cleanPath)
                    val canonicalOtaDir = otaDir.canonicalPath
                    val canonicalTarget = runCatching { otaFile.canonicalPath }.getOrNull()
                    if (canonicalTarget != null &&
                        canonicalTarget.startsWith(canonicalOtaDir + File.separator) &&
                        otaFile.isFile
                    ) {
                        return@addPathHandler WebResourceResponse(
                            guessMimeType(cleanPath),
                            "UTF-8",
                            FileInputStream(otaFile)
                        )
                    }
                }

                apkAssetsHandler.handle("www/$cleanPath")
            }
            .build()

        webView = WebView(this).apply {
            setBackgroundColor(Color.TRANSPARENT)
            setLayerType(View.LAYER_TYPE_HARDWARE, null)
            overScrollMode = View.OVER_SCROLL_NEVER

            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                databaseEnabled = true
                allowFileAccess = false
                allowContentAccess = true
                mediaPlaybackRequiresUserGesture = false
                mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            }

            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(
                    view: WebView,
                    request: WebResourceRequest
                ): WebResourceResponse? {
                    return assetLoader.shouldInterceptRequest(request.url)
                }
            }

            addJavascriptInterface(
                FluixNativeBridge(this@MainActivity, this),
                "FluixAndroid"
            )
        }

        setContentView(webView)
        webView.loadUrl("https://appassets.androidplatform.net/assets/www/index.html")

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                webView.evaluateJavascript(
                    "window.dispatchEvent(new CustomEvent('fluix:homePressed'));",
                    null
                )
            }
        })

        val filter = IntentFilter().apply {
            addAction(Intent.ACTION_PACKAGE_ADDED)
            addAction(Intent.ACTION_PACKAGE_REMOVED)
            addAction(Intent.ACTION_PACKAGE_CHANGED)
            addDataScheme("package")
        }
        registerReceiver(packageChangeReceiver, filter)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        if (::webView.isInitialized) {
            webView.evaluateJavascript(
                "window.dispatchEvent(new CustomEvent('fluix:homePressed'));",
                null
            )
        }
    }

    override fun onDestroy() {
        unregisterReceiver(packageChangeReceiver)
        webView.destroy()
        super.onDestroy()
    }

    private fun guessMimeType(path: String): String {
        val lower = path.lowercase()
        return when {
            lower.endsWith(".html") -> "text/html"
            lower.endsWith(".js") || lower.endsWith(".mjs") -> "application/javascript"
            lower.endsWith(".css") -> "text/css"
            lower.endsWith(".json") -> "application/json"
            lower.endsWith(".svg") -> "image/svg+xml"
            lower.endsWith(".png") -> "image/png"
            lower.endsWith(".jpg") || lower.endsWith(".jpeg") -> "image/jpeg"
            lower.endsWith(".webp") -> "image/webp"
            lower.endsWith(".woff2") -> "font/woff2"
            else -> {
                val ext = MimeTypeMap.getFileExtensionFromUrl(lower)
                MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext)
                    ?: "application/octet-stream"
            }
        }
    }
}
