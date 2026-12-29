package io.github.dehshat.timberline

import android.Manifest
import android.annotation.SuppressLint
import android.content.ClipboardManager
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.SystemClock
import android.view.View
import android.view.ViewTreeObserver
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.WebViewAssetLoader
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.util.concurrent.Executors
import java.util.concurrent.FutureTask
import java.util.concurrent.TimeUnit

/**
 * Hosts the Timberline web app from bundled assets. The only address it can reach is the Together server named at
 * build time, and a build without one can't reach the network at all.
 */
class MainActivity : ComponentActivity() {

    private lateinit var web: WebView
    private var webGone = false
    private val io = Executors.newSingleThreadExecutor()

    private var bridgeReady = false // the page has loaded and window.TimberlineBridge exists
    private var firstPaint = false // the web app has drawn its first screen
    private val startedAt = SystemClock.uptimeMillis()

    private var insetTop = 0f
    private var insetBottom = 0f

    @Volatile
    private var sharedText: String? = null
    @Volatile
    private var pendingAction: String? = null
    private var pendingSave: String? = null

    private val assetLoader by lazy {
        WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()
    }

    private val createDocument = registerForActivityResult(ActivityResultContracts.CreateDocument("application/json")) { uri ->
        val text = pendingSave
        pendingSave = null
        if (uri == null || text == null) callJs("onFileError", "cancelled") else writeText(uri, text)
    }

    private val openDocument = registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri == null) callJs("onFileError", "cancelled") else readText(uri)
    }

    private val pickPicture = registerForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
        if (uri == null) callJs("onText", "") else PictureText.read(this, uri) { text -> callJs("onText", text) }
    }

    val smsPermission = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted -> SmsGate.answered(this, granted) }

    private val notificationPermission = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (!granted) {
            callJs("onNotice", getString(R.string.notifications_off))
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT),
        )
        super.onCreate(savedInstanceState)
        if (savedInstanceState == null) handleIntent(intent) // a rebuilt screen has already dealt with it
        io.execute { Shortcuts.publish(applicationContext) }

        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
        web = WebView(this).apply {
            setBackgroundColor(NIGHT)
            isVerticalScrollBarEnabled = false
            overScrollMode = View.OVER_SCROLL_NEVER
            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                allowFileAccess = false
                allowContentAccess = false
                blockNetworkLoads = NET_HOST == null
                mediaPlaybackRequiresUserGesture = true
                setSupportZoom(false)
                builtInZoomControls = false
                displayZoomControls = false
                setSupportMultipleWindows(false)
                javaScriptCanOpenWindowsAutomatically = false
                textZoom = 100
            }
            addJavascriptInterface(NativeBridge(this@MainActivity), "TimberlineNative")
            webViewClient = AppClient()
        }

        val root = FrameLayout(this).apply {
            setBackgroundColor(NIGHT)
            addView(web, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT))
        }
        setContentView(root)

        // Edge to edge: the page draws under the system bars and gets their sizes as CSS variables.
        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            val imeVisible = insets.isVisible(WindowInsetsCompat.Type.ime())
            val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
            v.setPadding(bars.left, 0, bars.right, if (imeVisible) ime.bottom else 0)
            val d = resources.displayMetrics.density
            insetTop = bars.top / d
            insetBottom = if (imeVisible) 0f else bars.bottom / d
            pushInsets()
            WindowInsetsCompat.CONSUMED
        }

        // Keep the launch screen up until the valley has drawn, so there is no blank frame.
        root.viewTreeObserver.addOnPreDrawListener(object : ViewTreeObserver.OnPreDrawListener {
            override fun onPreDraw(): Boolean {
                val go = firstPaint || SystemClock.uptimeMillis() - startedAt > 2500
                if (go) root.viewTreeObserver.removeOnPreDrawListener(this)
                return go
            }
        })

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (!bridgeReady) return leave()
                web.evaluateJavascript("(window.TimberlineBridge && TimberlineBridge.onBack()) ? 1 : 0") { r ->
                    if (r?.trim() != "1") leave()
                }
            }

            private fun leave() {
                isEnabled = false
                onBackPressedDispatcher.onBackPressed()
                isEnabled = true
            }
        })

        // Everything the page needs is on disk, so a fresh load is always correct.
        web.loadUrl(START_URL)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleIntent(intent) // picked up by the page in onResume
    }

    override fun onResume() {
        super.onResume()
        web.onResume()
        callJs("onResume")
    }

    override fun onPause() {
        web.onPause()
        super.onPause()
    }

    // The language model takes a lot of memory, so it's let go while the app is out of sight.
    override fun onStop() {
        super.onStop()
        if (!isChangingConfigurations) Brain.release()
    }

    override fun onDestroy() {
        io.shutdown()
        if (!webGone) web.destroy()
        super.onDestroy()
    }

    private fun handleIntent(intent: Intent?) {
        if (intent == null || intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY != 0) return
        when (intent.action) {
            Intent.ACTION_SEND -> if (intent.type?.startsWith("text/") == true) sharedText = intent.getCharSequenceExtra(Intent.EXTRA_TEXT)?.toString()?.take(2000)
            Intent.ACTION_PROCESS_TEXT -> sharedText = intent.getCharSequenceExtra(Intent.EXTRA_PROCESS_TEXT)?.toString()?.take(2000)
            Intent.ACTION_VIEW -> sharedText = intent.dataString?.takeIf { INVITE.containsMatchIn(it) }
            Shortcuts.REVIEW -> pendingAction = "review"
            Shortcuts.CHECK -> pendingAction = "check"
            Shortcuts.LOG -> pendingAction = "log"
        }
    }

    /* ---------- called from NativeBridge ---------- */

    fun takeSharedText(): String {
        val t = sharedText
        sharedText = null
        return t ?: ""
    }

    fun takeAction(): String {
        val a = pendingAction
        pendingAction = null
        return a ?: ""
    }

    // The bridge runs on its own thread and the clipboard wants the main one.
    fun readClipboard(): String {
        val read = FutureTask {
            val clip = getSystemService(ClipboardManager::class.java)?.primaryClip
            if (clip == null || clip.itemCount == 0) "" else clip.getItemAt(0).coerceToText(this).toString().take(2000)
        }
        runOnUiThread(read)
        return runCatching { read.get(2, TimeUnit.SECONDS) }.getOrDefault("")
    }

    fun onFirstPaint() = runOnUiThread {
        firstPaint = true
        web.invalidate()
    }

    fun haptic(kind: String) = runOnUiThread {
        val c = when (kind) {
            "success" -> if (Build.VERSION.SDK_INT >= 30) android.view.HapticFeedbackConstants.CONFIRM else android.view.HapticFeedbackConstants.VIRTUAL_KEY
            "heavy" -> android.view.HapticFeedbackConstants.LONG_PRESS
            else -> android.view.HapticFeedbackConstants.CLOCK_TICK
        }
        web.performHapticFeedback(c)
    }

    fun setReminder(on: Boolean, hour: Int, minute: Int, title: String, body: String) {
        Reminders.save(this, on, hour, minute, title, body)
        if (on && Build.VERSION.SDK_INT >= 33 &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) {
            runOnUiThread { notificationPermission.launch(Manifest.permission.POST_NOTIFICATIONS) }
        }
    }

    fun saveFile(name: String, text: String) = runOnUiThread {
        pendingSave = text
        try {
            createDocument.launch(name)
        } catch (e: Exception) {
            pendingSave = null
            callJs("onFileError", "No app here can save files.")
        }
    }

    fun pickImage() = runOnUiThread {
        try {
            pickPicture.launch(androidx.activity.result.PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
        } catch (e: Exception) {
            callJs("onText", "")
        }
    }

    fun askForNotifications() {
        if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            notificationPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
        }
    }

    fun openFile() = runOnUiThread {
        try {
            openDocument.launch(arrayOf("application/json", "text/*", "application/octet-stream", "application/vnd.ms-excel"))
        } catch (e: Exception) {
            callJs("onFileError", "No app here can open files.")
        }
    }

    fun shareImage(base64: String, text: String) {
        io.execute {
            try {
                val bytes = android.util.Base64.decode(base64, android.util.Base64.DEFAULT)
                val dir = java.io.File(cacheDir, "shared").apply { mkdirs() }
                val file = java.io.File(dir, "timberline-postcard.png").apply { writeBytes(bytes) }
                val uri = androidx.core.content.FileProvider.getUriForFile(this, "$packageName.files", file)
                val send = Intent(Intent.ACTION_SEND).apply {
                    type = "image/png"
                    putExtra(Intent.EXTRA_STREAM, uri)
                    if (text.isNotBlank()) putExtra(Intent.EXTRA_TEXT, text)
                    clipData = android.content.ClipData.newRawUri("", uri)
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                }
                runOnUiThread { startActivity(Intent.createChooser(send, null)) }
            } catch (e: Exception) {
                callJs("onNotice", getString(R.string.share_failed))
            }
        }
    }

    fun shareText(text: String) = runOnUiThread {
        val send = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_TEXT, text)
        }
        startActivity(Intent.createChooser(send, null))
    }

    /* ---------- helpers ---------- */

    private fun writeText(uri: Uri, text: String) = io.execute {
        try {
            contentResolver.openOutputStream(uri, "wt")?.use { it.write(text.toByteArray(Charsets.UTF_8)) }
                ?: error("no stream")
            callJs("onFile", "saved")
        } catch (e: Exception) {
            callJs("onFileError", "Could not save the file.")
        }
    }

    private fun readText(uri: Uri) = io.execute {
        try {
            val text = contentResolver.openInputStream(uri)?.use { input ->
                val bytes = input.readBytes()
                require(bytes.size <= MAX_IMPORT) { "too big" }
                String(bytes, Charsets.UTF_8)
            } ?: error("no stream")
            callJs("onFile", text)
        } catch (e: Exception) {
            callJs("onFileError", "Could not read that file.")
        }
    }

    private fun pushInsets() {
        if (bridgeReady) web.evaluateJavascript("window.TimberlineBridge && TimberlineBridge.setInsets($insetTop, $insetBottom)", null)
    }

    /** Calls window.TimberlineBridge[fn](...args) with each argument passed as a JS string literal. */
    fun callJs(fn: String, vararg args: String) {
        val list = args.joinToString(",") { JSONObject.quote(it) }
        runOnUiThread {
            if (bridgeReady) web.evaluateJavascript("window.TimberlineBridge && TimberlineBridge.$fn && TimberlineBridge.$fn($list)", null)
        }
    }

    private inner class AppClient : WebViewClient() {
        override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
            if (request.url.host == WebViewAssetLoader.DEFAULT_DOMAIN) {
                return assetLoader.shouldInterceptRequest(request.url) ?: notFound()
            }
            if (NET_HOST != null && request.url.scheme == "https" && request.url.host == NET_HOST) return null
            return notFound() // nothing else is ever loaded
        }

        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean =
            request.url.host != WebViewAssetLoader.DEFAULT_DOMAIN

        override fun onPageFinished(view: WebView, url: String) {
            bridgeReady = true
            pushInsets()
        }

        // If the system kills the page's renderer (low memory, crash), rebuild the screen
        // instead of taking the whole app down. The ledger is safe on disk.
        override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
            if (view != web) return false
            webGone = true
            (view.parent as? FrameLayout)?.removeView(view)
            view.destroy()
            recreate()
            return true
        }

        private fun notFound() = WebResourceResponse("text/plain", "utf-8", 404, "Not found", emptyMap(), ByteArrayInputStream(ByteArray(0)))
    }

    companion object {
        private val NET_HOST: String? = Uri.parse(BuildConfig.NET_URL).host
        private val INVITE = Regex("invite/[A-Za-z0-9_-]{20,64}")
        private const val START_URL = "https://${WebViewAssetLoader.DEFAULT_DOMAIN}/assets/www/index.html"
        private const val NIGHT = 0xFF17302B.toInt()
        private const val MAX_IMPORT = 8 * 1024 * 1024
    }
}
