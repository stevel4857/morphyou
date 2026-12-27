package com.steveknowsweb.morphyou

import android.webkit.JavascriptInterface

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
}
