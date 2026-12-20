package com.shantu.nativeapp.vulkan

import android.util.Log
import android.view.Surface

/** JNI bindings to the C++17 Vulkan 1.1 3D terrain engine (`libshantu_vulkan.so`). */
internal object ShantuVulkanNative {
    private const val TAG = "ShantuVulkanNative"

    val libraryLoaded: Boolean = try {
        System.loadLibrary("shantu_vulkan")
        true
    } catch (t: Throwable) {
        Log.w(TAG, "libshantu_vulkan could not be loaded: ${t.message}")
        false
    }

    @JvmStatic external fun nativeCreate(): Long
    @JvmStatic external fun nativeDestroy(handle: Long)
    @JvmStatic external fun nativeSetSurface(handle: Long, surface: Surface?, width: Int, height: Int, density: Double)
    @JvmStatic external fun nativeResize(handle: Long, width: Int, height: Int, density: Double)
    @JvmStatic external fun nativePause(handle: Long)
    @JvmStatic external fun nativeResume(handle: Long)
    @JvmStatic external fun nativeRequestRender(handle: Long)

    @JvmStatic external fun nativeSetFlightTarget(
        handle: Long, lat: Double, lon: Double, range: Double, heading: Double, pitch: Double, roll: Double,
    )

    @JvmStatic external fun nativeSetCamera(
        handle: Long,
        lat: Double,
        lon: Double,
        rangeMeters: Double,
        headingDeg: Double,
        pitchDeg: Double,
        rollDeg: Double,
    )
    @JvmStatic external fun nativeGetCamera(handle: Long): DoubleArray?
    @JvmStatic external fun nativeZoomBy(handle: Long, deltaZoom: Double)
    @JvmStatic external fun nativeResetNorth(handle: Long)

    @JvmStatic external fun nativeTouchDown(handle: Long, count: Int, x0: Float, y0: Float, x1: Float, y1: Float)
    @JvmStatic external fun nativeTouchMove(handle: Long, count: Int, x0: Float, y0: Float, x1: Float, y1: Float)
    @JvmStatic external fun nativeTouchUp(handle: Long, remaining: Int)
    @JvmStatic external fun nativeCancelGestures(handle: Long)

    @JvmStatic external fun nativeProject(handle: Long, lat: Double, lon: Double, alt: Double): DoubleArray?
    @JvmStatic external fun nativeUnproject(handle: Long, x: Double, y: Double): DoubleArray?
    @JvmStatic external fun nativeGetElevation(handle: Long, lat: Double, lon: Double): Double
    @JvmStatic external fun nativeGetMvp(handle: Long): DoubleArray?

    @JvmStatic external fun nativeSetRenderSettings(
        handle: Long,
        terrainEnabled: Boolean,
        outdoorContours: Boolean,
        contoursEnabled: Boolean,
        contourInterval: Float,
        elevColorsEnabled: Boolean,
        elevColorsOpacity: Float,
        naturalPalette: Boolean,
        reliefStrength: Float,
        fogStrength: Float,
        sharpenStrength: Float,
        labelOpacity: Float,
        qualityScale: Float,
        maxImageryZoom: Int,
        maxDemZoom: Int,
        imageryEnabled: Boolean,
        labelsEnabled: Boolean,
        tiandituImagery: Boolean,
    )

    @JvmStatic external fun nativeSetCelestial(
        handle: Long,
        sunX: Float, sunY: Float, sunZ: Float,
        moonX: Float, moonY: Float, moonZ: Float,
    )

    @JvmStatic external fun nativeUploadRgbaTile(
        handle: Long,
        kind: Int,
        z: Int, x: Int, y: Int,
        width: Int, height: Int,
        rgba: ByteArray,
    )

    @JvmStatic external fun nativeUploadDemTile(
        handle: Long,
        z: Int, x: Int, y: Int,
        size: Int,
        heights: FloatArray,
    )

    @JvmStatic external fun nativeClearImageryAndLabels(handle: Long)
    @JvmStatic external fun nativePollTileRequests(handle: Long, maxCount: Int): IntArray

    @JvmStatic external fun nativeSetRoutes(
        handle: Long,
        colors: IntArray,
        widths: FloatArray,
        counts: IntArray,
        coords: DoubleArray,
        ids: Array<String>,
    )

    @JvmStatic external fun nativeUploadSprite(
        handle: Long,
        texKey: Long,
        width: Int, height: Int,
        rgba: ByteArray,
    )

    @JvmStatic external fun nativeUploadNightLights(
        handle: Long,
        width: Int, height: Int,
        rgba: ByteArray,
    )

    @JvmStatic external fun nativeSetMarkers(
        handle: Long,
        ids: Array<String>,
        latLonAlt: DoubleArray,
        geometry: FloatArray,
        tints: IntArray,
        texKeys: LongArray,
    )

    @JvmStatic external fun nativePickMarkers(handle: Long, x: Float, y: Float, radiusPx: Float): Array<String>
    @JvmStatic external fun nativePickRect(handle: Long, left: Float, top: Float, right: Float, bottom: Float): Array<String>
    @JvmStatic external fun nativeGetStats(handle: Long): DoubleArray
}
