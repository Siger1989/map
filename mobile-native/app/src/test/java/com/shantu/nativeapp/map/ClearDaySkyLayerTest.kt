package com.shantu.nativeapp.map

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.abs

class ClearDaySkyLayerTest {
    @Test
    fun paletteMatchesSkyViewerClearDaySky() {
        assertEquals(0x266eb8, ClearDaySkyPalette.SKY_HEX)
        assertEquals(0xb8d6eb, ClearDaySkyPalette.HORIZON_HEX)
        assertEquals(0xd7e5f2, ClearDaySkyPalette.FOG_HEX)
    }

    @Test
    fun subsolarAndSublunarCoordinatesTrackAstronomicalPositions() {
        // 2026-12-14T04:00:00Z (12:00 CST in Chengdu): subsolar point near Tropic of Capricorn (~-23.2° lat, ~119° lon)
        val winterNoonUtcMs = 1797220800000L
        val (sunLat, sunLon) = ClearDaySkyPalette.subsolarLatLon(winterNoonUtcMs)
        assertTrue("expected winter southern declination near -23°, got $sunLat", sunLat in -23.6..-22.8)
        assertTrue("expected noon subsolar longitude near 119°E, got $sunLon", sunLon in 115.0..123.0)

        val (moonLat, moonLon) = ClearDaySkyPalette.sublunarLatLon(winterNoonUtcMs)
        assertTrue("sublunar latitude must stay within lunar inclination bounds (±29°), got $moonLat", abs(moonLat) <= 29.0)
        assertTrue("sublunar longitude must be normalized [-180, 180], got $moonLon", moonLon in -180.0..180.0)
    }

    @Test
    fun globeTerminatorAndSpaceBlendStayZeroNearGroundAndReachOneInOrbit() {
        assertEquals(0f, ClearDaySkyPalette.globeIlluminationStrength(15_000.0), 1e-5f)
        assertEquals(0f, ClearDaySkyPalette.globeIlluminationStrength(290_000.0), 1e-5f)
        val mid = ClearDaySkyPalette.globeIlluminationStrength(1_050_000.0)
        assertTrue("expected smooth mid-altitude terminator ramp, got $mid", mid in 0.25f..0.75f)
        assertEquals(1f, ClearDaySkyPalette.globeIlluminationStrength(2_500_000.0), 1e-5f)

        assertEquals(0f, ClearDaySkyPalette.spaceSkyBlend(100_000.0), 1e-5f)
        assertEquals(1f, ClearDaySkyPalette.spaceSkyBlend(2_000_000.0), 1e-5f)
    }
}
