package com.steveknowsweb.morphyou

import android.annotation.SuppressLint
import android.content.Intent
import android.graphics.Bitmap
import android.net.Uri
import android.os.Bundle
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import java.io.File

class MainActivity : ComponentActivity() {
    private lateinit var webView: WebView
    private lateinit var fullscreen: FrameLayout
    private var customView: View? = null
    private var customCallback: WebChromeClient.CustomViewCallback? = null
    private var fileCallback: ValueCallback<Array<Uri>>? = null
    private val store by lazy { MorphYouStore(File(filesDir, "morphyou-storage.json")) }
    private var shellReady = false
    @Volatile private var currentUrl: String = NavigationPolicy.HOME_URL

    private val pickFile = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        val callback = fileCallback
        fileCallback = null
        callback?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result.resultCode, result.data))
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        try {
            setContentView(R.layout.activity_main)
        } catch (_: Exception) {
            setContentView(TextView(this).apply {
                text = getString(R.string.webview_missing)
                setTextColor(0xFFF1F3F4.toInt())
                setBackgroundColor(0xFF0F0F0F.toInt())
            })
            return
        }
        webView = findViewById(R.id.webview)
        fullscreen = findViewById(R.id.fullscreen)
        wireWebView(webView)
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() = handleBack()
        })
        shellReady = true
        val restored = savedInstanceState?.let { webView.restoreState(it) } != null
        if (!restored) webView.loadUrl(NavigationPolicy.HOME_URL)
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        if (shellReady) webView.saveState(outState)
    }

    override fun onPause() {
        if (shellReady) {
            CookieManager.getInstance().flush()
            webView.onPause()
        }
        super.onPause()
    }

    override fun onResume() {
        super.onResume()
        if (shellReady) webView.onResume()
    }

    override fun onDestroy() {
        if (shellReady) {
            hideFullscreen()
            webView.destroy()
        }
        super.onDestroy()
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun wireWebView(view: WebView) {
        CookieManager.getInstance().setAcceptCookie(true)
        CookieManager.getInstance().setAcceptThirdPartyCookies(view, true)
        view.settings.javaScriptEnabled = true
        view.settings.domStorageEnabled = true
        view.settings.mediaPlaybackRequiresUserGesture = false
        view.settings.mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
        view.settings.userAgentString = UserAgent.desktopChrome()
        view.settings.useWideViewPort = true
        view.settings.loadWithOverviewMode = true
        view.settings.setSupportMultipleWindows(false)
        view.settings.javaScriptCanOpenWindowsAutomatically = true
        val bridge = MorphYouJsBridge(store, { currentUrl }) {
            runOnUiThread { webView.loadUrl(NavigationPolicy.SIGN_IN_URL) }
        }
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(
                view,
                "MorphYouNativeHost",
                NavigationPolicy.youtubeMessageOrigins
            ) { _, message, sourceOrigin, isMainFrame, replyProxy ->
                bridge.handleMessage(message.data, sourceOrigin?.toString(), isMainFrame, replyProxy)
            }
        } else {
            view.addJavascriptInterface(bridge, "MorphYouNative")
        }
        view.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val target = request.url?.toString().orEmpty()
                if (NavigationPolicy.shouldAllowInApp(target)) return false
                if (NavigationPolicy.isSafeExternalUrl(target)) openExternal(target)
                return true
            }

            override fun onPageStarted(view: WebView, url: String?, favicon: Bitmap?) {
                currentUrl = url.orEmpty()
                inject(view, url)
            }

            override fun onPageFinished(view: WebView, url: String?) {
                currentUrl = url.orEmpty()
                inject(view, url)
            }
        }
        view.webChromeClient = object : WebChromeClient() {
            override fun onShowCustomView(view: View?, callback: CustomViewCallback?) {
                showCustomView(view, callback)
            }

            override fun onShowCustomView(view: View?, requestedOrientation: Int, callback: CustomViewCallback?) {
                showCustomView(view, callback)
            }

            override fun onHideCustomView() {
                hideFullscreen()
            }

            override fun onPermissionRequest(request: PermissionRequest) {
                val grant = request.resources.filter { it == PermissionRequest.RESOURCE_PROTECTED_MEDIA_ID }.toTypedArray()
                if (grant.isNotEmpty()) request.grant(grant) else request.deny()
            }

            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                fileCallback?.onReceiveValue(null)
                fileCallback = filePathCallback
                val intent = try {
                    fileChooserParams?.createIntent()
                } catch (_: Exception) {
                    null
                } ?: Intent(Intent.ACTION_GET_CONTENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = "application/json"
                }
                return try {
                    pickFile.launch(intent)
                    true
                } catch (_: Exception) {
                    fileCallback = null
                    filePathCallback?.onReceiveValue(null)
                    false
                }
            }
        }
    }

    private fun inject(view: WebView, url: String?) {
        if (!NavigationPolicy.shouldInject(url)) return
        view.evaluateJavascript(Injector.alreadyLoaded()) { loaded ->
            if (loaded == "true") return@evaluateJavascript
            Injector.styles.forEach { name ->
                val css = Injector.readAsset(assets, name)
                view.evaluateJavascript(Injector.styleInstaller("morphyou-css-$name", css), null)
            }
            Injector.scripts.forEach { name ->
                val source = Injector.readAsset(assets, name)
                view.evaluateJavascript(source, null)
                if (name == "src/lib/chrome-shim.js") {
                    view.evaluateJavascript(Injector.bootstrap(), null)
                }
            }
            view.evaluateJavascript(Injector.bootstrap(), null)
        }
    }

    private fun handleBack() {
        if (!shellReady) {
            finish()
            return
        }
        if (customView != null) {
            hideFullscreen()
            return
        }
        webView.evaluateJavascript(BackPolicy.PROBE) { raw ->
            val overlay = BackPolicy.parseProbeResult(raw)
            when (BackPolicy.step(false, overlay, webView.canGoBack())) {
                BackPolicy.Step.CLOSE_FULLSCREEN -> hideFullscreen()
                BackPolicy.Step.PRESS_ESCAPE -> webView.evaluateJavascript(BackPolicy.ESCAPE, null)
                BackPolicy.Step.WEBVIEW_BACK -> webView.goBack()
                BackPolicy.Step.EXIT -> finish()
            }
        }
    }

    private fun showCustomView(view: View?, callback: WebChromeClient.CustomViewCallback?) {
        if (view == null) {
            callback?.onCustomViewHidden()
            return
        }
        if (customView != null) {
            callback?.onCustomViewHidden()
            return
        }
        customView = view
        customCallback = callback
        fullscreen.addView(view, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        fullscreen.visibility = View.VISIBLE
        fullscreen.bringToFront()
        val controller = WindowCompat.getInsetsController(window, fullscreen)
        controller.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        controller.hide(WindowInsetsCompat.Type.systemBars())
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    }

    private fun hideFullscreen() {
        val view = customView ?: return
        customView = null
        val callback = customCallback
        customCallback = null
        fullscreen.removeView(view)
        fullscreen.visibility = View.GONE
        WindowCompat.getInsetsController(window, window.decorView).show(WindowInsetsCompat.Type.systemBars())
        window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        callback?.onCustomViewHidden()
    }

    private fun openExternal(url: String) {
        if (!NavigationPolicy.isSafeExternalUrl(url)) return
        try {
            startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
        } catch (_: Exception) {
            // Ignore missing browsers; MorphYou stays on the current page.
        }
    }
}
