package app.toddlerplay

import android.annotation.SuppressLint
import android.app.ActivityManager
import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Intent
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.util.Log
import android.view.View
import android.view.WindowManager
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.widget.FrameLayout
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.annotation.VisibleForTesting
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewClientCompat
import java.io.ByteArrayInputStream

/**
 * The whole app: one fullscreen activity hosting the bundled web app.
 *
 * Lockdown layers:
 *  - immersive sticky fullscreen, screen kept on, Back does nothing, no external navigation, no permissions;
 *  - Lock Task Mode (startLockTask) when play starts: screen pinning, or full kiosk if we are device owner.
 */
class MainActivity : ComponentActivity(), KioskHost {
    private lateinit var root: FrameLayout
    private var webView: WebView? = null
    private val dpm by lazy { getSystemService(DevicePolicyManager::class.java) }
    private val admin by lazy { ComponentName(this, AdminReceiver::class.java) }
    private val prefs by lazy { getSharedPreferences("tp", MODE_PRIVATE) }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        if (Build.VERSION.SDK_INT >= 28) window.attributes.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) { override fun handleOnBackPressed() { /* Back is a no-op: a child cannot leave with it */ } })
        configureDeviceOwner()
        root = FrameLayout(this).apply { setBackgroundColor(Color.BLACK) }
        setContentView(root)
        hideSystemBars()
        route()
    }

    private fun route() {
        val skip = intent.getBooleanExtra(EXTRA_SKIP_SETUP, false) || prefs.getBoolean("setup_dismissed", false)
        if (skip || pinningEnabled() || isDeviceOwner()) showPlay() else showSetup()
    }

    // ---------- setup screen ----------
    private fun showSetup() {
        webView?.let { root.removeView(it); it.destroy() }; webView = null
        root.removeAllViews()
        root.addView(SetupScreen(this,
            onOpenSettings = { try { startActivity(Intent(Settings.ACTION_SECURITY_SETTINGS)) } catch (_: Exception) { startActivity(Intent(Settings.ACTION_SETTINGS)) } },
            onCheck = { showSetup() },
            onStart = { showPlay() },
            onDontShow = { prefs.edit().putBoolean("setup_dismissed", true).apply(); showPlay() },
        ).build(pinningEnabled(), isDeviceOwner()))
        showSystemBars() // the setup screen is for the parent, who may need the system bars to reach Settings
    }

    // ---------- play ----------
    @SuppressLint("SetJavaScriptEnabled")
    private fun showPlay() {
        root.removeAllViews()
        hideSystemBars()
        val loader = WebViewAssetLoader.Builder().addPathHandler("/", WebViewAssetLoader.AssetsPathHandler(this)).build()
        val wv = WebView(this).apply {
            setBackgroundColor(Color.BLACK)
            overScrollMode = View.OVER_SCROLL_NEVER
            isVerticalScrollBarEnabled = false; isHorizontalScrollBarEnabled = false
            isLongClickable = false; isHapticFeedbackEnabled = false
            setOnLongClickListener { true }                      // no long-press menus / text selection handles
            settings.apply {
                javaScriptEnabled = true; domStorageEnabled = true
                mediaPlaybackRequiresUserGesture = false         // sounds work from the first tap without extra setup
                allowFileAccess = false; allowContentAccess = false
                setSupportZoom(false); builtInZoomControls = false; displayZoomControls = false; textZoom = 100
                javaScriptCanOpenWindowsAutomatically = false; setSupportMultipleWindows(false)
                mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
                setGeolocationEnabled(false); safeBrowsingEnabled = false
            }
            webChromeClient = WebChromeClient()                  // defaults: denies permission requests, no popups
            webViewClient = object : WebViewClientCompat() {
                override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = true       // never navigate anywhere
                override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                    if (!AssetUrls.isAllowed(request.url.toString())) return WebResourceResponse("text/plain", "utf-8", 403, "Forbidden", emptyMap(), ByteArrayInputStream(ByteArray(0)))
                    return loader.shouldInterceptRequest(request.url)
                }
            }
            addJavascriptInterface(KioskBridge(this@MainActivity), "AndroidKiosk")   // must exist before the page loads
        }
        webView = wv
        liveWebView = wv
        root.addView(wv, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT))
        wv.loadUrl(AssetUrls.START)
    }

    // ---------- immersive ----------
    private fun controller() = WindowInsetsControllerCompat(window, window.decorView)
    private fun hideSystemBars() {
        controller().apply { systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE; hide(WindowInsetsCompat.Type.systemBars()) }
    }
    private fun showSystemBars() { controller().show(WindowInsetsCompat.Type.systemBars()) }
    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus && webView != null) hideSystemBars()      // re-hide after the transient bars / dialogs go away
    }
    override fun onResume() { super.onResume(); webView?.onResume(); webView?.resumeTimers() }
    override fun onPause() { webView?.onPause(); super.onPause() }
    override fun onDestroy() { if (liveWebView === webView) liveWebView = null; webView?.let { root.removeView(it); it.destroy() }; webView = null; super.onDestroy() }

    // ---------- lock task / device owner ----------
    private fun configureDeviceOwner() {
        if (!isDeviceOwner()) return
        try {
            dpm.setLockTaskPackages(admin, arrayOf(packageName))
            if (Build.VERSION.SDK_INT >= 28) dpm.setLockTaskFeatures(admin, DevicePolicyManager.LOCK_TASK_FEATURE_NONE)   // no Home, Recents, notifications, system info
        } catch (e: Exception) { Log.w(TAG, "device owner setup failed", e) }
    }
    private fun pinningEnabled(): Boolean = try {
        Settings.System.getInt(contentResolver, "lock_to_app_enabled", 0) == 1 || Settings.Secure.getInt(contentResolver, "lock_to_app_enabled", 0) == 1
    } catch (_: Exception) { false }

    override fun isDeviceOwner(): Boolean = try { dpm.isDeviceOwnerApp(packageName) } catch (_: Exception) { false }

    override fun lock() = runOnUiThread {
        try { startLockTask() } catch (e: Exception) { Log.w(TAG, "startLockTask failed", e) }
    }
    override fun unlock() = runOnUiThread {
        try { if (isLocked()) stopLockTask() } catch (e: Exception) { Log.w(TAG, "stopLockTask failed", e) }
    }
    override fun exit() = runOnUiThread {
        try { if (isLocked()) stopLockTask() } catch (e: Exception) { Log.w(TAG, "stopLockTask failed", e) }
        finishAndRemoveTask()
    }
    @Suppress("DEPRECATION")
    override fun clearDeviceOwner() = runOnUiThread {
        try { if (isLocked()) stopLockTask(); if (isDeviceOwner()) dpm.clearDeviceOwnerApp(packageName) } catch (e: Exception) { Log.w(TAG, "clearDeviceOwnerApp failed", e) }
    }
    private fun isLocked(): Boolean = getSystemService(ActivityManager::class.java).lockTaskModeState != ActivityManager.LOCK_TASK_MODE_NONE

    @VisibleForTesting fun webViewForTest(): WebView? = webView

    companion object {
        /** Test hook: the live WebView, readable without going through the (possibly never-idle) main looper. */
        @Volatile @VisibleForTesting var liveWebView: WebView? = null

        private const val TAG = "ToddlerPlay"
        /** Tests / provisioning scripts can launch with this extra to go straight to play. */
        const val EXTRA_SKIP_SETUP = "skip_setup"
    }
}
