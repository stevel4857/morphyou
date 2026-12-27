package com.steveknowsweb.morphyou

import org.junit.Assert.assertEquals
import org.junit.Test

class BackPolicyTest {
    @Test
    fun fullscreenWinsOverHistory() {
        val step = BackPolicy.step(true, BackPolicy.PageOverlay(libraryOpen = true), true)
        assertEquals(BackPolicy.Step.CLOSE_FULLSCREEN, step)
    }

    @Test
    fun overlayClosesBeforeLeavingThePage() {
        val step = BackPolicy.step(false, BackPolicy.PageOverlay(chaptersOpen = true), true)
        assertEquals(BackPolicy.Step.PRESS_ESCAPE, step)
    }

    @Test
    fun historyThenExit() {
        assertEquals(BackPolicy.Step.WEBVIEW_BACK, BackPolicy.step(false, BackPolicy.PageOverlay(), true))
        assertEquals(BackPolicy.Step.EXIT, BackPolicy.step(false, BackPolicy.PageOverlay(), false))
    }
}
