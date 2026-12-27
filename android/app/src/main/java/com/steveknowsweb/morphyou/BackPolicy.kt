package com.steveknowsweb.morphyou

import org.json.JSONObject
import org.json.JSONTokener

object BackPolicy {
    enum class Step {
        CLOSE_FULLSCREEN,
        PRESS_ESCAPE,
        WEBVIEW_BACK,
        EXIT
    }

    data class PageOverlay(
        val libraryOpen: Boolean = false,
        val channelsOpen: Boolean = false,
        val chaptersOpen: Boolean = false
    ) {
        val open: Boolean get() = libraryOpen || channelsOpen || chaptersOpen
    }

    fun step(fullscreenVideo: Boolean, page: PageOverlay, canGoBack: Boolean): Step {
        if (fullscreenVideo) return Step.CLOSE_FULLSCREEN
        if (page.open) return Step.PRESS_ESCAPE
        if (canGoBack) return Step.WEBVIEW_BACK
        return Step.EXIT
    }

    const val PROBE: String = """
        (function(){
          try {
            var library = document.querySelector('#morphyou-root .my-library h1');
            var title = library ? (library.textContent || '') : '';
            var drawer = document.querySelector('#morphyou-root .my-drawer');
            return {
              library: title === 'Saved',
              channels: title === 'My Channels',
              chapters: !!drawer
            };
          } catch (e) {
            return { library: false, channels: false, chapters: false };
          }
        })()
    """

    const val ESCAPE: String = """
        (function(){
          try {
            var active = document.activeElement;
            if (active && active.blur) active.blur();
          } catch (e) {}
          window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
        })()
    """

    fun parseProbeResult(callbackValue: String?): PageOverlay {
        if (callbackValue.isNullOrBlank() || callbackValue == "null") return PageOverlay()
        return try {
            val value = JSONTokener(callbackValue).nextValue()
            val obj = when (value) {
                is JSONObject -> value
                is String -> JSONObject(value)
                else -> return PageOverlay()
            }
            PageOverlay(
                libraryOpen = obj.optBoolean("library", false),
                channelsOpen = obj.optBoolean("channels", false),
                chaptersOpen = obj.optBoolean("chapters", false)
            )
        } catch (_: Exception) {
            PageOverlay()
        }
    }
}
