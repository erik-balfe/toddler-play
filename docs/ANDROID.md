# Porting to Android (kiosk WebView)

The web app is plain HTML/CSS/ES modules with no build step and no platform code. An Android app only needs to host it in a `WebView` and add real kiosk behaviour. The web layer already blocks everything a page can block; the native side closes the gaps a page cannot (home/recents buttons, system gestures, task switching).

## 1. Host the files

Copy the repo root (everything except `tests/`, `docs/`, `node_modules/`) into `app/src/main/assets/www/`.

Serve it with `WebViewAssetLoader`, so the page has a secure origin and the service worker, Web Audio and the wake lock work:

```kotlin
val loader = WebViewAssetLoader.Builder()
    .addPathHandler("/", WebViewAssetLoader.AssetsPathHandler(this))   // https://appassets.androidplatform.net/www/index.html
    .build()
webView.webViewClient = object : WebViewClientCompat() {
    override fun shouldInterceptRequest(v: WebView, r: WebResourceRequest) = loader.shouldInterceptRequest(r.url)
    override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest) = true   // never leave the app
}
webView.settings.apply { javaScriptEnabled = true; domStorageEnabled = true; mediaPlaybackRequiresUserGesture = false
    setSupportZoom(false); builtInZoomControls = false; allowFileAccess = false }
webView.loadUrl("https://appassets.androidplatform.net/www/index.html")
```

## 2. The JS bridge

`js/kiosk.js` calls `window.AndroidKiosk` if it exists. All calls are optional.

| Native method (exposed with `addJavascriptInterface(obj, "AndroidKiosk")`) | When the web layer calls it |
|---|---|
| `exit()` | after the adult entered the correct PIN and chose **Unlock & exit** |
| `onLock()` | play mode started (the first tap on the big play button, or `ToddlerPlay.lock()`) |
| `onUnlock()` | play mode ended |

Web functions that native code can call with `evaluateJavascript`:

| Call | Effect |
|---|---|
| `ToddlerPlay.lock()` | start play mode (needs a user gesture for audio) |
| `ToddlerPlay.unlock()` | leave play mode and show the play button |
| `ToddlerPlay.isLocked()` | boolean |

Minimal native object:

```kotlin
class KioskBridge(private val act: Activity) {
    @JavascriptInterface fun exit() = act.runOnUiThread { act.stopLockTask(); act.finish() }
    @JavascriptInterface fun onLock() = act.runOnUiThread { act.startLockTask() }
    @JavascriptInterface fun onUnlock() = act.runOnUiThread { act.stopLockTask() }
}
webView.addJavascriptInterface(KioskBridge(this), "AndroidKiosk")
```

## 3. Native kiosk pieces to add

- `startLockTask()` (screen pinning), or a Device Owner app with `setLockTaskPackages` for a true kiosk.
- `onBackPressed` / `OnBackPressedCallback` that does nothing.
- Immersive sticky mode: `WindowInsetsControllerCompat.hide(systemBars())` with `BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE`.
- `FLAG_KEEP_SCREEN_ON`, and `android:screenOrientation="fullSensor"` (the app handles both orientations).
- `android:launchMode="singleTask"`; no intent filters other than MAIN/LAUNCHER (and HOME, for a dedicated device).
- Optionally `setMediaPlaybackRequiresUserGesture(false)`, so the first tap is not needed for audio.

## 4. What changes in the web layer

Nothing is required. When `AndroidKiosk` exists, a good follow-up is to hide the web-only fullscreen toggle in the parent panel. The history trap, `beforeunload`, context-menu and selection blocks stay on as a second layer.
