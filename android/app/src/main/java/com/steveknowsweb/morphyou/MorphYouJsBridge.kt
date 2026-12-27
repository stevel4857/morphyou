package com.steveknowsweb.morphyou

import android.webkit.JavascriptInterface

class MorphYouJsBridge(
    private val store: MorphYouStore,
    private val onSignIn: () -> Unit
) {
    @JavascriptInterface
    fun storageGet(keysJson: String?): String = store.get(keysJson)

    @JavascriptInterface
    fun storageSet(itemsJson: String) {
        store.set(itemsJson)
    }

    @JavascriptInterface
    fun signIn() {
        onSignIn()
    }
}
