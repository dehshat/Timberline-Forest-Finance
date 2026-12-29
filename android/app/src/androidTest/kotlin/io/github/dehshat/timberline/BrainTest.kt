package io.github.dehshat.timberline

import android.util.Log
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.TimeUnit
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Test
import org.junit.runner.RunWith

/** The real model, in the app's own process. Skipped in builds that don't include one. */
@RunWith(AndroidJUnit4::class)
class BrainTest {
    private val c = InstrumentationRegistry.getInstrumentation().targetContext
    private fun state() = Brain.state(c)["state"]!!.jsonPrimitive.content
    private fun ask(id: Int, head: String, tail: String, grammar: String, max: Int): JsonObject { val q = LinkedBlockingQueue<JsonObject>(); Brain.ask(c, id, head, tail, grammar, max) { q.put(it) }; return q.poll(240, TimeUnit.SECONDS)!! }
    private fun JsonObject.s(k: String) = this[k]!!.jsonPrimitive.content

    @Test fun answersOnThePhoneAndKeepsToTheGrammar() {
        assumeTrue("this build has a model", state() != "none"); assertTrue(state(), state() in listOf("cold", "ready"))
        val head = "<|im_start|>system\nAnswer yes or no.<|im_end|>\n"; val tail = "<|im_start|>user\nIs the sky blue on a clear day?<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n"; val g = "root ::= \"yes\" | \"no\""
        val t0 = System.currentTimeMillis(); val a = ask(1, head, tail, g, 8); val first = System.currentTimeMillis() - t0; assertEquals("done", a.s("end")); assertEquals("yes", a.s("text"))
        val b = ask(2, head, tail, g, 8); assertEquals(a.s("text"), b.s("text")); assertTrue("the instructions were kept", b.s("reused").toDouble() > 0)
        val w = ask(3, head, "<|im_start|>user\nTell me about red pandas.<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n", "", 40)
        Log.i("TimberlineTest", "pip: first answer ${first} ms, ${w.s("made")} tokens in ${w.s("write")} ms, pss ${android.os.Debug.getPss() / 1024} MB. ${w.s("text")}")
        Brain.cancel(4); assertEquals("stopped", ask(4, head, tail, g, 8).s("end")); assertEquals("done", ask(5, head, tail, g, 8).s("end")); Brain.release()
    }
    @Test fun aBuildWithoutAModelSaysSo() { assumeTrue(state() == "none"); assertTrue(ask(90, "a", "b", "", 4).s("end").startsWith("error")) }
}
