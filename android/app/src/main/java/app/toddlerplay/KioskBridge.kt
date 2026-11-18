package app.toddlerplay

import android.webkit.JavascriptInterface

/** What the web layer can ask the native shell to do. Exposed to JS as `window.AndroidKiosk`. */
interface KioskHost {
    fun lock()
    fun unlock()
    fun exit()
    fun isDeviceOwner(): Boolean
    fun clearDeviceOwner()
}

class KioskBridge(private val host: KioskHost) {
    @JavascriptInterface fun onLock() = host.lock()
    @JavascriptInterface fun onUnlock() = host.unlock()
    @JavascriptInterface fun exit() = host.exit()
    @JavascriptInterface fun isDeviceOwner(): Boolean = host.isDeviceOwner()
    @JavascriptInterface fun clearDeviceOwner() = host.clearDeviceOwner()
}
