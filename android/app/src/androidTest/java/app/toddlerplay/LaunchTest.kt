package app.toddlerplay

import android.content.Intent
import android.os.Handler
import android.os.Looper
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

/**
 * Launches the real activity on an emulator and checks that the bundled web app loaded inside the WebView.
 * The page animates continuously, so the main looper is never idle: we avoid ActivityScenario.onActivity
 * (it waits for idle) and talk to the WebView through plain Handler posts instead.
 */
class LaunchTest {
    private val main = Handler(Looper.getMainLooper())

    private fun js(script: String): String {
        var out = ""
        val latch = CountDownLatch(1)
        main.post {
            val wv = MainActivity.liveWebView
            if (wv == null) { out = "<no webview>"; latch.countDown() }
            else wv.evaluateJavascript(script) { out = it ?: ""; latch.countDown() }
        }
        assertTrue("JS callback for: $script", latch.await(15, TimeUnit.SECONDS))
        return out.trim('"')
    }

    @Test(timeout = 240_000) fun webAppLoadsAndBridgeIsPresent() {
        val ctx = InstrumentationRegistry.getInstrumentation().targetContext
        ctx.startActivity(Intent(ctx, MainActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK).putExtra(MainActivity.EXTRA_SKIP_SETUP, true))
        var scene = ""
        for (i in 0 until 60) {
            if (MainActivity.liveWebView != null) { scene = js("document.body.dataset.scene || ''"); if (scene.isNotEmpty() && scene != "null") break }
            Thread.sleep(500)
        }
        val info = if (MainActivity.liveWebView != null) js("document.readyState + ' body=' + (document.body ? document.body.innerHTML.length : -1) + ' ua=' + navigator.userAgent") else "no webview"
        assertTrue("a scene is rendered, got '$scene'; state=$info", scene in listOf("farm", "forest", "ocean", "garden", "safari", "jungle", "arctic", "pond", "sky", "night"))
        // the bundled recordings must be served by the asset loader and decode in this WebView (no network, no INTERNET permission)
        js("window.__mp3 = 'pending'; fetch(new URL('assets/sounds/cow.mp3', location.href)).then(r => r.arrayBuffer()).then(b => { window.__mp3 = 'bytes=' + b.byteLength; return new (window.AudioContext || window.webkitAudioContext)().decodeAudioData(b); }).then(a => { window.__mp3 += ' sec=' + a.duration.toFixed(1); }).catch(e => { window.__mp3 = 'error ' + e; }); 1")
        var mp3 = ""
        for (i in 0 until 30) { mp3 = js("window.__mp3"); if (mp3.contains("sec=") || mp3.startsWith("error")) break; Thread.sleep(500) }
        assertTrue("cow.mp3 is bundled and decodes in the WebView, got '$mp3'", mp3.contains("sec="))
        assertEquals("true", js("String(typeof window.AndroidKiosk === 'object')"))
        assertEquals("false", js("String(window.AndroidKiosk.isDeviceOwner())"))
        assertEquals("true", js("String(document.getElementById('lock') !== null && document.getElementById('start') !== null)"))
    }
}
