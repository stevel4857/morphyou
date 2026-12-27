package com.steveknowsweb.morphyou

import android.content.res.AssetManager
import org.json.JSONObject

object Injector {
    val scripts = listOf(
        "src/lib/chrome-shim.js",
        "src/content/early.js",
        "src/lib/url.js",
        "src/lib/parse.js",
        "src/lib/library.js",
        "src/lib/settings.js",
        "src/lib/pins.js",
        "src/lib/filters.js",
        "src/lib/playback.js",
        "src/lib/channels.js",
        "src/lib/captions.js",
        "src/lib/clickbait.js",
        "src/lib/backup.js",
        "src/lib/html.js",
        "src/content/content.js"
    )

    val styles = listOf(
        "src/content/early.css",
        "src/content/morphyou.css"
    )

    fun readAsset(assets: AssetManager, name: String): String {
        return assets.open(name).bufferedReader().use { it.readText() }
    }

    fun styleInstaller(elementId: String, css: String): String {
        val id = JSONObject.quote(elementId)
        val body = JSONObject.quote(css)
        return "(function(){var id=$id;if(document.getElementById(id))return;var node=document.createElement('style');node.id=id;node.appendChild(document.createTextNode($body));(document.head||document.documentElement).appendChild(node);})();"
    }

    fun bootstrap(): String {
        return """
            (function(){
              window.morphyouApp = { platform: 'android' };
              if (window.MorphYouChromeShim && window.MorphYouChromeShim.install) window.MorphYouChromeShim.install();
            })();
        """.trimIndent()
    }

    fun alreadyLoaded(): String = "Boolean(window.__morphyouContentLoaded)"
}
