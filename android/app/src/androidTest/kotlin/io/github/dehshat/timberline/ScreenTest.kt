package io.github.dehshat.timberline

import android.webkit.WebView
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

/** Opens the real app and talks to the page inside it. */
@RunWith(AndroidJUnit4::class)
class ScreenTest {
    private val tools = InstrumentationRegistry.getInstrumentation()

    private fun ask(scenario: ActivityScenario<MainActivity>, js: String): String {
        var out = ""; val done = CountDownLatch(1)
        scenario.onActivity { a -> a.findViewById<android.view.ViewGroup>(android.R.id.content).let(::webIn)!!.evaluateJavascript(js) { out = it; done.countDown() } }
        done.await(20, TimeUnit.SECONDS); return out
    }
    private fun webIn(v: android.view.View): WebView? = v as? WebView ?: (v as? android.view.ViewGroup)?.let { g -> (0 until g.childCount).firstNotNullOfOrNull { webIn(g.getChildAt(it)) } }
    private fun until(scenario: ActivityScenario<MainActivity>, js: String): Boolean { repeat(90) { if (ask(scenario, js) == "true") return true; Thread.sleep(1000) }; return false }
    private fun shot(name: String) {
        val b = tools.uiAutomation.takeScreenshot() ?: return
        fun keep(n: String, x: android.graphics.Bitmap, q: Int) = File(tools.targetContext.getExternalFilesDir(null), "$n.jpg").outputStream().use { x.compress(android.graphics.Bitmap.CompressFormat.JPEG, q, it) }
        keep(name, b, 85); keep("small-$name", android.graphics.Bitmap.createScaledBitmap(b.copy(android.graphics.Bitmap.Config.ARGB_8888, false), 360, 360 * b.height / b.width, true), 50)
    }

    @Test fun opensToTheFirstQuestionAndKeepsWhatIsRecorded() {
        Core.get(tools.targetContext).reset()
        ActivityScenario.launch(MainActivity::class.java).use { s ->
            assertTrue("first screen", until(s, "document.body.innerText.includes('What are you looking forward to?')")); Thread.sleep(4000); shot("first")
            assertEquals("true", ask(s, "(async()=>{const m=await import('https://appassets.androidplatform.net/assets/www/js/home/state.js');window.T=m.app;const b=await import('https://appassets.androidplatform.net/assets/www/js/engine/blueprint.js');T.do('createGoal',{name:'Kyoto in spring',target:15000000,saved:6000000,world:b.forTheme('japan','Kyoto',7)});T.prefs.ready=true;T.prefs.focus=T.view.goals[0].id;T.save();window.made=1})();true"))
            assertTrue(until(s, "window.made===1")); s.recreate()
            assertTrue("goal is back", until(s, "document.querySelector('#place')?.innerText.includes('Kyoto in spring')===true")); Thread.sleep(6000); shot("world")
            android.util.Log.i("TimberlineTest", "page: " + ask(s, "JSON.stringify({gl:!document.querySelector('.nogl'),info:window.T?.world?.info?.()||null,ua:navigator.userAgent})"))
        }
    }
}
