package com.steveknowsweb.morphyou

import android.webkit.JavascriptInterface
import androidx.webkit.JavaScriptReplyProxy
import org.json.JSONObject

class MorphYouJsBridge(
    private val store: MorphYouStore,
    private val currentUrl: () -> String?,
    private val onSignIn: () -> Unit
) {
    private fun allowed(): Boolean = NavigationPolicy.isYouTube(currentUrl())

    @JavascriptInterface
    fun storageGet(keysJson: String?): String {
        if (!allowed()) return "{}"
        return store.get(keysJson)
    }

    @JavascriptInterface
    fun storageSet(itemsJson: String) {
        if (!allowed()) return
        store.set(itemsJson)
    }

    @JavascriptInterface
    fun signIn() {
        if (!allowed()) return
        onSignIn()
    }

    fun handleMessage(
        raw: String?,
        sourceOrigin: String?,
        isMainFrame: Boolean,
        reply: JavaScriptReplyProxy
    ) {
        val payload = try {
            JSONObject(raw ?: "")
        } catch (_: Exception) {
            return
        }
        val id = payload.optString("id")
        if (id.isBlank()) return
        if (!isMainFrame || !NavigationPolicy.isYouTubeOrigin(sourceOrigin) || !allowed()) {
            reply.postMessage(JSONObject().put("id", id).put("error", "blocked").toString())
            return
        }
        val result = try {
            when (payload.optString("method")) {
                "storageGet" -> store.get(payload.optString("payload").ifBlank { null })
                "storageSet" -> {
                    store.set(payload.optString("payload"))
                    true
                }
                "signIn" -> {
                    onSignIn()
                    true
                }
                else -> {
                    reply.postMessage(JSONObject().put("id", id).put("error", "unknown").toString())
                    return
                }
            }
        } catch (err: Exception) {
            reply.postMessage(JSONObject().put("id", id).put("error", err.message ?: "failed").toString())
            return
        }
        val response = JSONObject().put("id", id)
        if (result is String) response.put("result", result) else response.put("result", result)
        reply.postMessage(response.toString())
    }
}
