# The JS bridge is called by name from the web layer.
-keepclassmembers class app.toddlerplay.KioskBridge { @android.webkit.JavascriptInterface <methods>; }
