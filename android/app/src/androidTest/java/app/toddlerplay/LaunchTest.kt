package app.toddlerplay

import android.content.Intent
import androidx.test.core.app.ActivityScenario
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

/** Launches the real activity on an emulator and checks that the bundled web app loaded inside the WebView. */
class LaunchTest {
    private fun js(scenario: ActivityScenario<MainActivity>, script: String): String {
        var out = ""
        val latch = CountDownLatch(1)
        scenario.onActivity { a -> a.webViewForTest()!!.evaluateJavascript(script) { out = it ?: ""; latch.countDown() } }
        assertTrue("JS callback", latch.await(10, TimeUnit.SECONDS))
        return out.trim('"')
    }

    @Test fun webAppLoadsAndBridgeIsPresent() {
        val ctx = InstrumentationRegistry.getInstrumentation().targetContext
        val intent = Intent(ctx, MainActivity::class.java).putExtra(MainActivity.EXTRA_SKIP_SETUP, true)
        ActivityScenario.launch<MainActivity>(intent).use { sc ->
            var scene = ""
            for (i in 0 until 40) { scene = js(sc, "document.body.dataset.scene || ''"); if (scene.isNotEmpty() && scene != "null") break; Thread.sleep(500) }
            assertTrue("a scene is rendered, got '$scene'; state=" + js(sc, "document.readyState + ' body=' + (document.body ? document.body.innerHTML.length : -1) + ' ua=' + navigator.userAgent"), scene in listOf("farm", "forest", "ocean", "garden", "safari"))
            assertEquals("true", js(sc, "String(typeof window.AndroidKiosk === 'object')"))
            assertEquals("false", js(sc, "String(window.AndroidKiosk.isDeviceOwner())"))
            assertEquals("true", js(sc, "String(document.getElementById('lock') !== null && document.getElementById('start') !== null)"))
        }
    }
}
