package io.github.dehshat.timberline

import android.app.ActivityManager
import android.content.Context
import android.os.ParcelFileDescriptor
import java.io.File
import java.security.MessageDigest
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicInteger
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.longOrNull
import kotlinx.serialization.json.put

/**
 * Pip's language model. It comes inside the app and runs on this phone's processor. It is given text and returns text:
 * it can't reach the ledger, the network or any file. When a build has no model, or the phone can't run it, [state] says so.
 */
object Brain {
    private const val MODEL = "pip/model.gguf"
    private const val ABOUT = "pip/model.json"
    private const val WINDOW = 3072
    private val thread = Executors.newSingleThreadExecutor { Thread(it, "pip").apply { priority = Thread.NORM_PRIORITY - 1 } }
    private val stopped = AtomicInteger(0) // every job up to this number has been cancelled
    @Volatile private var opened = false
    @Volatile private var failed: String? = null
    private var held: ParcelFileDescriptor? = null

    private external fun open(fd: Int, at: Long, threads: Int, window: Int, repack: Boolean): String
    private external fun close()
    private external fun stop()
    private external fun run(head: ByteArray, tail: ByteArray, grammar: ByteArray, max: Int, stats: DoubleArray): ByteArray

    private val library: Boolean by lazy {
        val fast = runCatching { File("/proc/cpuinfo").readText() }.getOrDefault("").let { "asimddp" in it && "asimdhp" in it }
        (if (fast) listOf("pipfast", "pip") else listOf("pip")).any { runCatching { System.loadLibrary(it) }.isSuccess }
    }
    private fun about(c: Context): JsonObject? = runCatching { Json.parseToJsonElement(c.assets.open(ABOUT).use { it.readBytes().decodeToString() }) as JsonObject }.getOrNull()
    private fun JsonObject.text(k: String) = this[k]?.jsonPrimitive?.content.orEmpty()
    private fun memoryMB(c: Context) = ActivityManager.MemoryInfo().also { c.getSystemService(ActivityManager::class.java).getMemoryInfo(it) }.totalMem / 1_000_000

    /** none: this build has no model. small: too little memory. broken: it didn't open. Otherwise cold or ready. */
    fun state(c: Context): JsonObject {
        val a = about(c); val s = when { a == null || !library -> "none"; memoryMB(c) < (a["minMemoryMB"]?.jsonPrimitive?.longOrNull ?: 0) -> "small"; failed != null -> "broken"; opened -> "ready"; else -> "cold" }
        return buildJsonObject { put("state", s); if (a != null) { put("name", a.text("name")); put("licence", a.text("licence")); put("think", a["think"]?.jsonPrimitive?.booleanOrNull ?: false) }; failed?.let { put("why", it) } }
    }

    /** Runs one request. [done] gets how it ended, the text and the timings, on the model's own thread. */
    fun ask(c: Context, id: Int, head: String, tail: String, grammar: String, max: Int, done: (JsonObject) -> Unit) = thread.execute {
        fun end(how: String, text: String = "", s: DoubleArray = DoubleArray(5)) = done(buildJsonObject { put("end", how); put("text", text); listOf("prompt", "reused", "made", "read", "write").forEachIndexed { i, k -> put(k, JsonPrimitive(s[i])) } })
        if (id <= stopped.get()) return@execute end("stopped")
        try {
            if (!opened) load(c.applicationContext)
            if (!opened) return@execute end("error:${failed ?: "closed"}")
            val s = DoubleArray(5); val out = run(head.toByteArray(), tail.toByteArray(), grammar.toByteArray(), max.coerceIn(0, 512), s).decodeToString()
            end(if (id <= stopped.get()) "stopped" else out.substringBefore('\n'), out.substringAfter('\n'), s)
        } catch (e: Throwable) { end("error:${e.javaClass.simpleName}") }
    }
    fun cancel(upTo: Int) { stopped.accumulateAndGet(upTo) { a, b -> maxOf(a, b) }; if (opened) stop() }

    /** Lets go of the memory when the app leaves the screen. It opens again at the next question. */
    fun release() { if (!opened) return; stop(); thread.execute { if (opened) { close(); opened = false; held?.close(); held = null } } }

    private fun load(c: Context) {
        val a = about(c); if (a == null || !library) { failed = "none"; return }
        val threads = (Runtime.getRuntime().availableProcessors() / 2).coerceIn(2, 4); val roomy = memoryMB(c) > 7000
        // Inside the APK when it's stored uncompressed at an address the processor can read straight from. Nothing is copied.
        val fd = runCatching { c.assets.openFd(MODEL) }.getOrNull()
        val why = if (fd != null && fd.startOffset % 32 == 0L) { held = fd.parcelFileDescriptor; open(fd.parcelFileDescriptor.fd, fd.startOffset, threads, WINDOW, roomy) }
        else { fd?.close(); val f = unpack(c, a) ?: run { failed = "space"; return }; held = ParcelFileDescriptor.open(f, ParcelFileDescriptor.MODE_READ_ONLY); open(held!!.fd, 0, threads, WINDOW, roomy) }
        opened = why.isEmpty(); failed = why.ifEmpty { null }
    }
    /** One checked copy on disk, for builds where the model can't be read in place. */
    private fun unpack(c: Context, a: JsonObject): File? {
        val sum = a.text("sha256"); val bytes = a["bytes"]?.jsonPrimitive?.longOrNull ?: return null; val dir = File(c.noBackupFilesDir, "pip").apply { mkdirs() }; val f = File(dir, "${sum.take(16)}.gguf")
        dir.listFiles()?.forEach { if (it != f) it.delete() }; if (f.length() == bytes) return f; if (dir.usableSpace < bytes + 50_000_000) return null
        val part = File(dir, "part"); val md = MessageDigest.getInstance("SHA-256")
        c.assets.open(MODEL).use { i -> part.outputStream().use { o -> val b = ByteArray(1 shl 20); while (true) { val n = i.read(b); if (n < 0) break; md.update(b, 0, n); o.write(b, 0, n) } } }
        if (md.digest().joinToString("") { "%02x".format(it) } != sum || !part.renameTo(f)) { part.delete(); return null }
        return f
    }
}
