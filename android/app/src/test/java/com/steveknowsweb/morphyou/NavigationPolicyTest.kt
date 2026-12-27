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
    }

    @Test
    fun unrelatedHostsLeaveTheApp() {
        assertFalse(NavigationPolicy.shouldAllowInApp("https://example.com/"))
    }

    @Test
    fun desktopUserAgentHasNoWebViewMarker() {
        assertFalse(UserAgent.containsWebViewMarker(UserAgent.desktopChrome()))
    }
}
