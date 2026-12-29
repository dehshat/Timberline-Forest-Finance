package io.github.dehshat.timberline

import android.content.Context
import androidx.room.Room
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray
import timberline.Host
import timberline.JSON
import java.io.File

/**
 * The money engine with its storage. The screens and the SMS receiver share this one copy, so they can't disagree.
 * A command counts only once its rows are in the database. If storing fails, the engine takes the change back.
 */
class Core private constructor(context: Context) {
    private val app = context.applicationContext
    private var db: VaultDb? = null
    private var sealer = Sealer(app)
    private var host: Host? = null

    private fun dao() = (db ?: Room.databaseBuilder(app, VaultDb::class.java, File(app.noBackupFilesDir, DB).path).build().also { db = it }).dao()

    @Synchronized
    fun open(): String = try {
        engine()
        "{\"ok\":true}"
    } catch (e: Exception) {
        fail("unreadable", "Your saved records can't be read.")
    }

    private fun engine(): Host = host ?: Host(rows().toString()).also { host = it }

    private fun rows() = buildJsonArray {
        fun row(type: String, id: String, body: ByteArray) = add(buildJsonObject { put("t", type); put("id", id); put("v", JSON.parseToJsonElement(sealer.open("$type/$id", body))) })
        for (r in dao().ledger()) row("entry", r.id, r.body)
        for (r in dao().records()) row(r.type, r.id, r.body)
    }

    @Synchronized
    fun call(command: String): String {
        val engine = try { engine() } catch (e: Exception) { return fail("unreadable", "Your saved records can't be read.") }
        val reply = engine.call(command)
        val out = JSON.parseToJsonElement(reply).jsonObject
        val changes = out["changes"]?.jsonArray.orEmpty().map { it.jsonObject }
        if (out["ok"]?.jsonPrimitive?.content != "true" || changes.isEmpty()) return reply
        return try {
            store(JSON.parseToJsonElement(command).jsonObject["cmd"]?.jsonPrimitive?.content in REPLACING, changes)
            reply
        } catch (e: Exception) {
            engine.rollback()
            fail("storage", "That couldn't be saved, so nothing was changed.")
        }
    }

    private fun store(replaceAll: Boolean, changes: List<JsonObject>) {
        val entries = ArrayList<LedgerRow>(); val records = ArrayList<RecordRow>(); val dropped = ArrayList<Pair<String, String>>()
        for (c in changes) {
            val type = c.getValue("t").jsonPrimitive.content; val id = c.getValue("id").jsonPrimitive.content; val v = c["v"]
            when {
                v == null || v is JsonNull -> dropped += type to id
                type == "entry" -> entries += LedgerRow(id, sealer.seal("$type/$id", v.toString()))
                else -> records += RecordRow(type, id, sealer.seal("$type/$id", v.toString()))
            }
        }
        check(replaceAll || dropped.none { it.first == "entry" }) { "Entries are never deleted one by one" }
        dao().store(replaceAll, entries, records, dropped)
    }

    /** The stored rows as they are, for a person whose records won't open and who wants to keep a copy. */
    @Synchronized
    fun raw(): String = runCatching {
        fun hex(b: ByteArray) = b.joinToString("") { "%02x".format(it) }
        buildJsonObject {
            put("format", "timberline-sealed")
            putJsonArray("rows") {
                for (r in dao().ledger()) add(buildJsonObject { put("t", "entry"); put("id", r.id); put("sealed", hex(r.body)) })
                for (r in dao().records()) add(buildJsonObject { put("t", r.type); put("id", r.id); put("sealed", hex(r.body)) })
            }
        }.toString()
    }.getOrDefault("")

    @Synchronized
    fun reset() {
        host = null
        db?.close(); db = null
        for (end in listOf("", "-wal", "-shm", "-journal")) File(app.noBackupFilesDir, DB + end).delete()
        sealer.erase(); sealer = Sealer(app)
    }

    /** The sign-in token for Together. It is sealed like everything else and never appears in a backup. */
    @Synchronized
    fun secret(id: String): String = runCatching { dao().secret(id)?.let { sealer.open("secret/$id", it) } }.getOrNull().orEmpty()

    @Synchronized
    fun keepSecret(id: String, text: String): Boolean = runCatching {
        if (text.isEmpty()) dao().drop("secret", id) else dao().put(listOf(RecordRow("secret", id, sealer.seal("secret/$id", text))))
    }.isSuccess

    private fun fail(code: String, message: String) = buildJsonObject { put("ok", false); put("error", code); put("message", message); putJsonArray("changes") {} }.toString()

    companion object {
        private const val DB = "core.db"
        private val REPLACING = setOf("restore", "eraseAll")
        @Volatile private var one: Core? = null
        fun get(context: Context): Core = one ?: synchronized(this) { one ?: Core(context).also { one = it } }
    }
}
