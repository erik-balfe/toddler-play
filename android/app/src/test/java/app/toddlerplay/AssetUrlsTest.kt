package app.toddlerplay

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class AssetUrlsTest {
    @Test fun allowsBundledAssets() {
        assertTrue(AssetUrls.isAllowed(AssetUrls.START))
        assertTrue(AssetUrls.isAllowed("https://appassets.androidplatform.net/js/main.js"))
    }
    @Test fun blocksEverythingElse() {
        assertFalse(AssetUrls.isAllowed("https://example.com/"))
        assertFalse(AssetUrls.isAllowed("http://appassets.androidplatform.net/index.html"))
        assertFalse(AssetUrls.isAllowed("https://appassets.androidplatform.net.evil.com/index.html"))
        assertFalse(AssetUrls.isAllowed("market://details?id=x"))
        assertFalse(AssetUrls.isAllowed("intent://scan/#Intent;scheme=zxing;end"))
        assertFalse(AssetUrls.isAllowed("file:///etc/passwd"))
    }
}
