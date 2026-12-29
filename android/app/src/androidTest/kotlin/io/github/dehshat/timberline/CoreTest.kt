package io.github.dehshat.timberline

import android.content.pm.PackageManager
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File
import java.time.LocalDate

/** The money engine on a real Android database and Keystore. */
@RunWith(AndroidJUnit4::class)
class CoreTest {
    private val context = InstrumentationRegistry.getInstrumentation().targetContext
    private val core = Core.get(context)

    private fun run(cmd: String, vararg more: Pair<String, Any>): JSONObject {
        val c = JSONObject().put("cmd", cmd).put("now", System.currentTimeMillis()).put("today", LocalDate.now().toString())
        for ((k, v) in more) c.put(k, v)
        return JSONObject(core.call(c.toString()))
    }
    private fun ok(cmd: String, vararg more: Pair<String, Any>): JSONObject = run(cmd, *more).also { assertTrue(it.toString(), it.getBoolean("ok")) }

    @Before fun clean() = core.reset()

    /** What a restart does: the same files, read by a new engine. */
    private fun reopened(): Core = Core::class.java.getDeclaredConstructor(android.content.Context::class.java).apply { isAccessible = true }.newInstance(context)

    @Test fun recordsSurviveARestart() {
        val goal = ok("createGoal", "name" to "Bali", "target" to 100000, "saved" to 20000).getJSONObject("result").getString("id")
        ok("record", "kind" to "SAVE", "amount" to 5000, "goal" to goal)
        val view = JSONObject(reopened().call("{\"cmd\":\"view\",\"now\":1,\"today\":\"${LocalDate.now()}\"}")).getJSONObject("result")
        assertEquals(25000, view.getJSONArray("goals").getJSONObject(0).getInt("saved"))
    }

    @Test fun theSameTapTwiceRecordsOnce() {
        ok("record", "kind" to "SPEND", "amount" to 4500, "idem" to "tap-1")
        ok("record", "kind" to "SPEND", "amount" to 4500, "idem" to "tap-1")
        assertEquals(1, ok("view").getJSONObject("result").getInt("entries"))
    }

    @Test fun nothingReadableReachesTheDisk() {
        ok("createGoal", "name" to "Zanzibar honeymoon", "target" to 100000)
        ok("record", "kind" to "SPEND", "amount" to 4500, "note" to "Pharmacy")
        for (f in context.noBackupFilesDir.listFiles().orEmpty().filter { it.name.startsWith("core.") }) {
            val text = String(f.readBytes(), Charsets.ISO_8859_1)
            assertFalse(f.name, "Zanzibar" in text || "Pharmacy" in text)
        }
    }

    @Test fun aLostKeyIsReportedAndNothingIsReplaced() {
        ok("createGoal", "name" to "Bali", "target" to 100000)
        val key = File(context.noBackupFilesDir, "core.key"); val was = key.readBytes()
        key.writeBytes(ByteArray(60))
        assertFalse(JSONObject(reopened().open()).getBoolean("ok"))
        key.writeBytes(was)
        assertTrue(JSONObject(reopened().open()).getBoolean("ok"))
    }

    @Test fun aBackupGoesBackIn() {
        ok("createGoal", "name" to "Bali", "target" to 100000, "saved" to 1000)
        val rows = ok("export").getJSONArray("result")
        ok("record", "kind" to "SPEND", "amount" to 700)
        ok("restore", "rows" to rows)
        assertEquals(1, ok("view").getJSONObject("result").getInt("entries"))
        ok("eraseAll")
        assertEquals(0, JSONObject(reopened().call("{\"cmd\":\"view\",\"now\":1,\"today\":\"${LocalDate.now()}\"}")).getJSONObject("result").getInt("entries"))
    }

    @Test fun theTokenIsSealedAndLeftOutOfTheRecords() {
        assertTrue(core.keepSecret("auth", "abc"))
        assertEquals("abc", reopened().secret("auth"))
        assertFalse("abc" in ok("export").toString())
        core.keepSecret("auth", ""); assertEquals("", core.secret("auth"))
    }

    @Test fun theVersion6FileStillOpens() {
        val old = LedgerStore(context); val was = old.read()
        old.write("{\"v\":1}"); assertEquals("{\"v\":1}", LedgerStore(context).read())
        if (was.isEmpty()) old.erase() else old.write(was)
        assertThrows(Exception::class.java) { File(context.noBackupFilesDir, "forest.bin").apply { writeBytes(ByteArray(40)) }; LedgerStore(context).read() }
        old.erase()
    }

    @Test fun onlyTheSmsBuildAsksForMessages() {
        val asked = context.packageManager.getPackageInfo(context.packageName, PackageManager.GET_PERMISSIONS).requestedPermissions.orEmpty().filter { "SMS" in it }
        assertEquals(if (BuildConfig.FLAVOR == "sms") listOf("android.permission.RECEIVE_SMS") else emptyList<String>(), asked)
    }
}
