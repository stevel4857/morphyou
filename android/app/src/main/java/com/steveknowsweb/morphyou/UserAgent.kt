package com.steveknowsweb.morphyou

/**
 * Desktop Chrome so YouTube serves the same markup the extension parses.
 * WebView markers are stripped so Google sign-in is less likely to refuse the session.
 */
object UserAgent {
    const val DESKTOP_CHROME =
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"

    fun desktopChrome(): String = DESKTOP_CHROME

    fun containsWebViewMarker(ua: String): Boolean {
        val lower = ua.lowercase()
        return lower.contains("; wv") || lower.contains(";wv") || Regex("""\bversion/\d""").containsMatchIn(lower)
    }
}
