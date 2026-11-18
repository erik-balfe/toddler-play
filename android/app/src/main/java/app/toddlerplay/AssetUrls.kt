package app.toddlerplay

/** The WebView may only ever load our own bundled assets. Everything else is refused. */
object AssetUrls {
    const val HOST = "appassets.androidplatform.net"
    const val START = "https://$HOST/index.html"

    fun isAllowed(url: String): Boolean = url.startsWith("https://$HOST/") || url == "https://$HOST" || url.startsWith("data:") || url.startsWith("blob:")
}
