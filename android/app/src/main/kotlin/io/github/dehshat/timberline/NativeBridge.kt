package io.github.dehshat.timberline

import android.webkit.JavascriptInterface

/**
 * The methods the web app can call as window.TimberlineNative. They run on a WebView
 * background thread, so each one hands its work to the activity.
 */
class NativeBridge(private val activity: MainActivity) {
    private val ledger = LedgerStore(activity.applicationContext)

    // Empty when nothing is saved. A file that can't be decrypted throws, which the page sees as an
    // error and offers a restore, so unreadable data is never overwritten without asking.
    @JavascriptInterface
    fun readLedger(): String = ledger.read()

    @JavascriptInterface
    fun saveLedger(text: String?): Boolean = !text.isNullOrBlank() && runCatching { ledger.write(text) }.isSuccess

    @JavascriptInterface
    fun eraseLedger(): Boolean = runCatching { ledger.erase() }.isSuccess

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

    /** "check" or "log" when a shortcut or the widget opened the app, once. */
    @JavascriptInterface
    fun consumeAction(): String = activity.takeAction()

    /** Only called when the person taps Paste. */
    @JavascriptInterface
    fun readClipboard(): String = activity.readClipboard()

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

    /* ---------- records ---------- */

    private val core = Core.get(activity)

    @JavascriptInterface
    fun coreOpen(): String = core.open()

    @JavascriptInterface
    fun core(command: String?): String = core.call(command.orEmpty())

    @JavascriptInterface
    fun coreRaw(): String = core.raw()

    @JavascriptInterface
    fun coreReset() = core.reset()

    /* ---------- bank messages, only in the SMS build ---------- */

    /** "null" in the standard build, which has no SMS code or permission. */
    @JavascriptInterface
    fun smsState(): String = SmsGate.state(activity)

    @JavascriptInterface
    fun setSms(on: Boolean) = activity.runOnUiThread { SmsGate.set(activity, on) }

    /** Picks one picture and reads its text on the phone. The page hears back through TimberlineBridge.onText. */
    @JavascriptInterface
    fun pickImage() = activity.pickImage()

    /* ---------- Together ---------- */

    /** The address and public key of the Together server, or empty when this build has none. */
    @JavascriptInterface
    fun netConfig(): String = org.json.JSONObject().put("url", BuildConfig.NET_URL).put("key", BuildConfig.NET_KEY).put("invite", BuildConfig.INVITE_HOST).toString()

    @JavascriptInterface
    fun secret(id: String?): String = core.secret(id.orEmpty().take(80))

    @JavascriptInterface
    fun keepSecret(id: String?, text: String?): Boolean = core.keepSecret(id.orEmpty().take(80), text.orEmpty())

    /* ---------- Pip's language model ---------- */

    @JavascriptInterface
    fun aiState(): String = Brain.state(activity).toString()

    /** Answers through TimberlineBridge.onAi(id, json). */
    @JavascriptInterface
    fun aiAsk(id: Int, head: String?, tail: String?, grammar: String?, max: Int) = Brain.ask(activity, id, head.orEmpty(), tail.orEmpty(), grammar.orEmpty(), max) { activity.callJs("onAi", id.toString(), it.toString()) }

    @JavascriptInterface
    fun aiCancel(upTo: Int) = Brain.cancel(upTo)
}
