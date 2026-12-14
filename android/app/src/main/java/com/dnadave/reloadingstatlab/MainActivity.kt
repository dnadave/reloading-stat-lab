package com.dnadave.reloadingstatlab

import android.annotation.SuppressLint
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.provider.OpenableColumns
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.activity.OnBackPressedCallback
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.IntentCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import androidx.webkit.WebViewAssetLoader
import androidx.window.layout.FoldingFeature
import androidx.window.layout.WindowInfoTracker
import androidx.window.layout.WindowLayoutInfo
import androidx.window.layout.WindowMetricsCalculator
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.nio.charset.StandardCharsets
import kotlin.math.roundToInt

class MainActivity : AppCompatActivity() {

    private lateinit var rootContainer: FrameLayout
    private lateinit var webView: WebView

    private var filePathCallback: ValueCallback<Array<Uri>>? = null
    private var pendingBackupJson: String? = null
    private var pendingExternalFile: Pair<String, String>? = null
    private var webReady: Boolean = false

    private var lastLayoutInfo: WindowLayoutInfo? = null
    private var safeTopDp: Int = 0
    private var safeRightDp: Int = 0
    private var safeBottomDp: Int = 0
    private var safeLeftDp: Int = 0

    private val openDocumentLauncher = registerForActivityResult(
        ActivityResultContracts.OpenDocument()
    ) { uri: Uri? ->
        val cb = filePathCallback
        filePathCallback = null
        cb?.onReceiveValue(if (uri != null) arrayOf(uri) else null)
    }

    private val createDocumentLauncher = registerForActivityResult(
        ActivityResultContracts.CreateDocument("application/json")
    ) { uri: Uri? ->
        val json = pendingBackupJson
        pendingBackupJson = null
        if (uri == null || json == null) {
            notifyBackupResult(false, "Backup export canceled.")
            return@registerForActivityResult
        }
        try {
            contentResolver.openOutputStream(uri)?.use { out ->
                out.write(json.toByteArray(StandardCharsets.UTF_8))
                out.flush()
            }
            notifyBackupResult(true, "JSON backup saved to device.")
        } catch (e: Exception) {
            notifyBackupResult(false, "Backup save failed: ${e.localizedMessage ?: "I/O error"}")
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)

        rootContainer = FrameLayout(this).apply {
            setBackgroundColor(Color.parseColor("#0F172A"))
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        webView = WebView(this).apply {
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
            setBackgroundColor(Color.parseColor("#0F172A"))
            overScrollMode = WebView.OVER_SCROLL_NEVER

            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                databaseEnabled = true
                allowFileAccess = false
                allowContentAccess = true
                cacheMode = WebSettings.LOAD_DEFAULT
                builtInZoomControls = false
                displayZoomControls = false
                setSupportZoom(false)
                useWideViewPort = true
                loadWithOverviewMode = true
                mediaPlaybackRequiresUserGesture = true
            }

            addJavascriptInterface(AndroidBridge(), "AndroidBridge")

            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(
                    view: WebView,
                    request: WebResourceRequest
                ): WebResourceResponse? {
                    return assetLoader.shouldInterceptRequest(request.url)
                }

                override fun shouldOverrideUrlLoading(
                    view: WebView,
                    request: WebResourceRequest
                ): Boolean {
                    val uri = request.url ?: return false
                    if (uri.host == "appassets.androidplatform.net") {
                        return false
                    }
                    return try {
                        startActivity(Intent(Intent.ACTION_VIEW, uri))
                        true
                    } catch (_: Exception) {
                        true
                    }
                }
            }

            webChromeClient = object : WebChromeClient() {
                override fun onShowFileChooser(
                    webView: WebView?,
                    callback: ValueCallback<Array<Uri>>?,
                    fileChooserParams: FileChooserParams?
                ): Boolean {
                    filePathCallback?.onReceiveValue(null)
                    filePathCallback = callback
                    return try {
                        // Use */* so Android DocumentsUI never grays out Athlon .csv or .json files
                        openDocumentLauncher.launch(arrayOf("*/*"))
                        true
                    } catch (_: Exception) {
                        filePathCallback = null
                        false
                    }
                }
            }
        }

        rootContainer.addView(webView)
        setContentView(rootContainer)

        setupInsetsListener()
        setupFoldObserver()
        setupBackNavigation()

        handleIncomingIntent(intent)
        webView.loadUrl(START_URL)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleIncomingIntent(intent)
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        pushLayoutStateToWeb()
    }

    override fun onDestroy() {
        filePathCallback?.onReceiveValue(null)
        filePathCallback = null
        webView.removeJavascriptInterface("AndroidBridge")
        webView.destroy()
        super.onDestroy()
    }

    private fun setupInsetsListener() {
        ViewCompat.setOnApplyWindowInsetsListener(rootContainer) { _, insets ->
            val bars = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
            )
            val density = resources.displayMetrics.density.coerceAtLeast(1f)
            safeTopDp = (bars.top / density).roundToInt()
            safeRightDp = (bars.right / density).roundToInt()
            safeBottomDp = (bars.bottom / density).roundToInt()
            safeLeftDp = (bars.left / density).roundToInt()
            pushLayoutStateToWeb()
            insets
        }
        ViewCompat.requestApplyInsets(rootContainer)
    }

    private fun setupFoldObserver() {
        lifecycleScope.launch(Dispatchers.Main) {
            repeatOnLifecycle(Lifecycle.State.STARTED) {
                WindowInfoTracker.getOrCreate(this@MainActivity)
                    .windowLayoutInfo(this@MainActivity)
                    .collect { layoutInfo ->
                        lastLayoutInfo = layoutInfo
                        pushLayoutStateToWeb()
                    }
            }
        }
    }

    private fun setupBackNavigation() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (!webReady) {
                    finish()
                    return
                }
                webView.evaluateJavascript(
                    "(typeof window.__handleAndroidBack === 'function') ? window.__handleAndroidBack() : false"
                ) { result ->
                    if (result != "true") {
                        isEnabled = false
                        onBackPressedDispatcher.onBackPressed()
                    }
                }
            }
        })
    }

    private fun pushLayoutStateToWeb() {
        if (!webReady) return
        val density = resources.displayMetrics.density.coerceAtLeast(1f)
        val bounds = WindowMetricsCalculator.getOrCreate()
            .computeCurrentWindowMetrics(this)
            .bounds
        val widthDp = (bounds.width() / density).roundToInt()
        val heightDp = (bounds.height() / density).roundToInt()

        val fold = lastLayoutInfo?.displayFeatures
            ?.filterIsInstance<FoldingFeature>()
            ?.firstOrNull()

        var posture = if (widthDp >= 600) "unfolded" else "folded"
        var hingeOrientation = "none"
        var hingeLeftDp = 0
        var hingeWidthDp = 0
        var hingeTopDp = 0
        var hingeHeightDp = 0

        if (fold != null) {
            val isVert = fold.orientation == FoldingFeature.Orientation.VERTICAL
            val isHoriz = fold.orientation == FoldingFeature.Orientation.HORIZONTAL
            hingeLeftDp = (fold.bounds.left / density).roundToInt()
            hingeWidthDp = (fold.bounds.width() / density).roundToInt()
            hingeTopDp = (fold.bounds.top / density).roundToInt()
            hingeHeightDp = (fold.bounds.height() / density).roundToInt()

            when {
                fold.state == FoldingFeature.State.HALF_OPENED && isVert -> {
                    posture = "book"
                    hingeOrientation = "vertical"
                }
                fold.state == FoldingFeature.State.HALF_OPENED && isHoriz -> {
                    posture = "tabletop"
                    hingeOrientation = "horizontal"
                }
                fold.state == FoldingFeature.State.FLAT -> {
                    posture = if (widthDp >= 600) "unfolded" else "folded"
                    if (fold.isSeparating && isVert) {
                        hingeOrientation = "vertical"
                    }
                }
            }
        }

        val payload = JSONObject().apply {
            put("posture", posture)
            put("hingeOrientation", hingeOrientation)
            put("hingeLeftDp", hingeLeftDp)
            put("hingeWidthDp", hingeWidthDp)
            put("hingeTopDp", hingeTopDp)
            put("hingeHeightDp", hingeHeightDp)
            put("viewportWidthDp", widthDp)
            put("viewportHeightDp", heightDp)
            put("safeTopDp", safeTopDp)
            put("safeRightDp", safeRightDp)
            put("safeBottomDp", safeBottomDp)
            put("safeLeftDp", safeLeftDp)
        }

        runOnUiThread {
            webView.evaluateJavascript(
                "window.__applyAndroidLayout && window.__applyAndroidLayout(${payload});",
                null
            )
        }
    }

    private fun handleIncomingIntent(intent: Intent?) {
        if (intent == null) return
        val action = intent.action ?: return
        when (action) {
            Intent.ACTION_VIEW -> {
                intent.data?.let { readUriAndImport(it) }
            }
            Intent.ACTION_SEND -> {
                val streamUri = IntentCompat.getParcelableExtra(
                    intent,
                    Intent.EXTRA_STREAM,
                    Uri::class.java
                )
                if (streamUri != null) {
                    readUriAndImport(streamUri)
                } else {
                    val sharedText = intent.getStringExtra(Intent.EXTRA_TEXT)
                    if (!sharedText.isNullOrBlank()) {
                        deliverExternalFile("shared.csv", sharedText)
                    }
                }
            }
        }
    }

    private fun readUriAndImport(uri: Uri) {
        try {
            val filename = resolveDisplayName(uri) ?: "imported.csv"
            val bytes = contentResolver.openInputStream(uri)?.use { stream ->
                val maxBytes = 5 * 1024 * 1024
                val out = java.io.ByteArrayOutputStream()
                val chunk = ByteArray(8192)
                var total = 0
                while (total < maxBytes) {
                    val n = stream.read(chunk, 0, minOf(chunk.size, maxBytes - total))
                    if (n <= 0) break
                    out.write(chunk, 0, n)
                    total += n
                }
                out.toByteArray()
            } ?: return
            val content = String(bytes, StandardCharsets.UTF_8)
            deliverExternalFile(filename, content)
        } catch (_: Exception) {
            // Ignore unreadable URI gracefully
        }
    }

    private fun resolveDisplayName(uri: Uri): String? {
        return try {
            contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c ->
                if (c.moveToFirst()) c.getString(0) else null
            }
        } catch (_: Exception) {
            uri.lastPathSegment
        }
    }

    private fun deliverExternalFile(filename: String, content: String) {
        if (!webReady) {
            pendingExternalFile = filename to content
            return
        }
        val safeName = JSONObject.quote(filename)
        val safeContent = JSONObject.quote(content)
        runOnUiThread {
            webView.evaluateJavascript(
                "window.__importExternalFile && window.__importExternalFile($safeName, $safeContent);",
                null
            )
        }
    }

    private fun notifyBackupResult(ok: Boolean, message: String) {
        val safeMsg = JSONObject.quote(message)
        runOnUiThread {
            webView.evaluateJavascript(
                "window.__onAndroidBackupResult && window.__onAndroidBackupResult($ok, $safeMsg);",
                null
            )
        }
    }

    private fun applyNativeTheme(theme: String) {
        val bgHex = when (theme) {
            "light" -> "#F8FAFC"
            "sun" -> "#FFFFFF"
            else -> "#0F172A"
        }
        val isLight = theme != "dark"
        runOnUiThread {
            val bgColor = Color.parseColor(bgHex)
            rootContainer.setBackgroundColor(bgColor)
            webView.setBackgroundColor(bgColor)
            val controller = WindowInsetsControllerCompat(window, window.decorView)
            controller.isAppearanceLightStatusBars = isLight
            controller.isAppearanceLightNavigationBars = isLight
        }
    }

    inner class AndroidBridge {
        @JavascriptInterface
        fun onWebReady() {
            webReady = true
            pushLayoutStateToWeb()
            pendingExternalFile?.let { (name, content) ->
                pendingExternalFile = null
                deliverExternalFile(name, content)
            }
        }

        @JavascriptInterface
        fun onThemeChanged(theme: String) {
            applyNativeTheme(theme)
        }

        @JavascriptInterface
        fun exportJsonBackup(filename: String, jsonContent: String) {
            pendingBackupJson = jsonContent
            runOnUiThread {
                try {
                    createDocumentLauncher.launch(filename.ifBlank { "reloading-stat-lab-backup.json" })
                } catch (_: Exception) {
                    pendingBackupJson = null
                    notifyBackupResult(false, "Unable to open Android file saver.")
                }
            }
        }
    }

    companion object {
        private const val START_URL = "https://appassets.androidplatform.net/assets/www/index.html"
    }
}
