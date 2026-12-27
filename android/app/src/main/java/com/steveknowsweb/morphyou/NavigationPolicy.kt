package com.steveknowsweb.morphyou

import java.net.URI

object NavigationPolicy {
    const val HOME_URL = "https://www.youtube.com/"
    const val SIGN_IN_URL =
        "https://accounts.google.com/ServiceLogin?service=youtube&continue=https%3A%2F%2Fwww.youtube.com%2F"

    private val allowedHosts = listOf(
        "youtube.com",
        "youtu.be",
        "youtube-nocookie.com",
        "googlevideo.com",
        "ytimg.com",
        "ggpht.com",
        "google.com",
        "googleusercontent.com",
        "gstatic.com",
        "googleapis.com"
    )

    fun hostAllowed(host: String?): Boolean {
        val value = host?.lowercase().orEmpty()
        if (value.isEmpty()) return false
        return allowedHosts.any { value == it || value.endsWith(".$it") }
    }

    fun isYouTube(url: String?): Boolean {
        val host = hostOf(url)
        return host == "youtube.com" || host.endsWith(".youtube.com") || host == "youtu.be"
    }

    fun isYouTubeOrigin(origin: String?): Boolean {
        if (origin.isNullOrBlank()) return false
        return try {
            val uri = URI(origin)
            val scheme = uri.scheme?.lowercase().orEmpty()
            scheme == "https" && isYouTube(origin)
        } catch (_: Exception) {
            false
        }
    }

    val youtubeMessageOrigins = setOf(
        "https://www.youtube.com",
        "https://youtube.com",
        "https://m.youtube.com",
        "https://music.youtube.com"
    )

    fun shouldInject(url: String?): Boolean = isYouTube(url)

    fun isSafeExternalUrl(url: String?): Boolean {
        if (url.isNullOrBlank()) return false
        return try {
            val scheme = URI(url).scheme?.lowercase().orEmpty()
            scheme == "https" || scheme == "http"
        } catch (_: Exception) {
            false
        }
    }

    fun shouldAllowInApp(url: String?): Boolean {
        if (url.isNullOrBlank() || url == "about:blank") return true
        return try {
            val uri = URI(url)
            val scheme = uri.scheme?.lowercase().orEmpty()
            if (scheme != "https" && scheme != "http") return false
            hostAllowed(uri.host)
        } catch (_: Exception) {
            false
        }
    }

    fun hostOf(url: String?): String {
        if (url.isNullOrBlank()) return ""
        return try {
            URI(url).host?.lowercase().orEmpty()
        } catch (_: Exception) {
            ""
        }
    }
}
