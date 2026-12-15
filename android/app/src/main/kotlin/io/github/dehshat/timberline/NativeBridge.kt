package io.github.dehshat.timberline

import android.webkit.JavascriptInterface

/**
 * The methods the web app can call as window.TimberlineNative. They run on a WebView
 * background thread, so each one hands its work to the activity.
 */
class NativeBridge(private val activity: MainActivity) {

    @JavascriptInterface
    fun readLedger(): String? = activity.ledger.read()

    @JavascriptInterface
    fun saveLedger(text: String): Boolean = activity.ledger.write(text)

    @JavascriptInterface
    fun eraseLedger(): Boolean = activity.ledger.erase()

    @JavascriptInterface
    fun lockEnabled(): Boolean = activity.privacy.enabled()

    @JavascriptInterface
    fun screensPrivate(): Boolean = activity.privacy.privateScreen()

    @JavascriptInterface
    fun changeLock(on: Boolean) = activity.runOnUiThread { activity.privacy.authenticate(on) }

    @JavascriptInterface
    fun changeScreens(on: Boolean) = activity.runOnUiThread { activity.privacy.setScreen(on) }

    @JavascriptInterface
    fun ready() = activity.onFirstPaint()

    @JavascriptInterface
    fun haptic(kind: String?) = activity.haptic(kind ?: "light")

    @JavascriptInterface
    fun setReminder(on: Boolean, hour: Int, minute: Int, title: String?, body: String?): Boolean {
        activity.setReminder(on, hour.coerceIn(0, 23), minute.coerceIn(0, 59), title.orEmpty().take(80), body.orEmpty().take(200))
        return true
    }

    @JavascriptInterface
    fun consumeSharedText(): String = activity.takeSharedText()

    @JavascriptInterface
    fun exitApp() = activity.runOnUiThread { activity.finish() }

    @JavascriptInterface
    fun appVersion(): String = BuildConfig.VERSION_NAME

    @JavascriptInterface
    fun saveFile(name: String?, text: String?, mime: String?) =
        activity.saveFile(name?.take(80)?.ifBlank { null } ?: "timberline-backup.json", text.orEmpty())

    @JavascriptInterface
    fun openFile(mime: String?) = activity.openFile()

    @JavascriptInterface
    fun shareImage(base64: String?, text: String?) = activity.shareImage(base64.orEmpty(), text.orEmpty())

    @JavascriptInterface
    fun shareText(text: String?) = activity.shareText(text.orEmpty())
}
