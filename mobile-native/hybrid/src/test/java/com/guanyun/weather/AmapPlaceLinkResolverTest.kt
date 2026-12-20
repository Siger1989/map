package com.guanyun.weather

import org.junit.Assert.*
import org.junit.Test

class AmapPlaceLinkResolverTest {
    @Test fun acceptsOnlyCoordinatePlaceLinks() {
        assertTrue(AmapPlaceLinkResolver.isAmapUrl("https://uri.amap.com/marker?position=116.39,39.9&name=park"))
        assertFalse(AmapPlaceLinkResolver.isAmapUrl("https://uri.amap.com/marker?name=park"))
        assertFalse(AmapPlaceLinkResolver.isAmapUrl("https://uri.amap.com/route?position=116,39"))
        assertFalse(AmapPlaceLinkResolver.isAmapUrl("https://user@uri.amap.com/marker?position=116,39"))
        assertFalse(AmapPlaceLinkResolver.isAmapUrl("https://uri.amap.com:444/marker?position=116,39"))
    }

    @Test fun followsOnlyBoundedAmapRedirectsAndStopsAtOtherHosts() {
        var calls = 0
        var requested = ""
        val resolver = AmapPlaceLinkResolver { url, _, _ ->
            requested = url
            calls++
            AmapPlaceLinkResolver.Response(302, "https://uri.amap.com/marker?position=116.39,39.9")
        }
        val result = resolver.resolve("http://surl.amap.com/abc")
        assertTrue(result.success)
        assertEquals("https://surl.amap.com/abc", requested)
        assertEquals(1, calls)
        val escaping = AmapPlaceLinkResolver { _, _, _ -> AmapPlaceLinkResolver.Response(302, "https://example.com/location") }
        assertFalse(escaping.resolve("https://s.amap.com/abc").success)
    }

    @Test fun acceptsOnlySinglePoiAndNeverFollowsDowngrades() {
        val finalUrl = "https://m.amap.com/poi/detail?__p=BSAMPLE01,25.04,102.7,Sample,Address"
        val resolver = AmapPlaceLinkResolver { _, _, _ -> AmapPlaceLinkResolver.Response(302, finalUrl) }
        assertEquals(finalUrl, resolver.resolve("https://surl.amap.com/a").url)
        for (invalid in listOf("http://s.amap.com/x", "https://s.amap.com:443/x", "https://me@s.amap.com/x",
            "https://s.amap.com/", finalUrl + "&location=1,2", finalUrl + "&poiid=BAD",
            "https://uri.amap.com/marker?position=1,2&position=3,4")) {
            var calls = 0
            val bad = AmapPlaceLinkResolver { _, _, _ ->
                calls++
                AmapPlaceLinkResolver.Response(302, invalid)
            }
            assertFalse(bad.resolve("https://surl.amap.com/test").success)
            assertEquals(1, calls)
        }
    }
}
