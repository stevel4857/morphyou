package com.steveknowsweb.morphyou

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class NavigationPolicyTest {
    @Test
    fun youtubeAndGoogleStayInApp() {
        assertTrue(NavigationPolicy.shouldAllowInApp("https://www.youtube.com/"))
        assertTrue(NavigationPolicy.shouldAllowInApp(NavigationPolicy.SIGN_IN_URL))
        assertTrue(NavigationPolicy.shouldInject("https://www.youtube.com/watch?v=f8FHas1dmt8"))
        assertFalse(NavigationPolicy.shouldInject("https://accounts.google.com/ServiceLogin"))
        assertTrue(NavigationPolicy.isYouTubeOrigin("https://www.youtube.com"))
        assertFalse(NavigationPolicy.isYouTubeOrigin("https://accounts.google.com"))
        assertFalse(NavigationPolicy.isYouTubeOrigin("http://www.youtube.com"))
    }

    @Test
    fun unrelatedHostsLeaveTheApp() {
        assertFalse(NavigationPolicy.shouldAllowInApp("https://example.com/"))
        assertFalse(NavigationPolicy.shouldAllowInApp("intent://scan/#Intent;end"))
        assertFalse(NavigationPolicy.isSafeExternalUrl("intent://scan/#Intent;end"))
        assertFalse(NavigationPolicy.isSafeExternalUrl("javascript:alert(1)"))
        assertTrue(NavigationPolicy.isSafeExternalUrl("https://example.com/"))
    }

    @Test
    fun desktopUserAgentHasNoWebViewMarker() {
        assertFalse(UserAgent.containsWebViewMarker(UserAgent.desktopChrome()))
    }
}
