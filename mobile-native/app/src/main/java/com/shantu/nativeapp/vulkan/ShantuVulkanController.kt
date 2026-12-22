package com.shantu.nativeapp.vulkan

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.View
import com.shantu.nativeapp.map.BoundedTileNetwork
import com.shantu.nativeapp.map.ClearDaySkyPalette
import com.shantu.nativeapp.map.NativeCameraSnapshot
import com.shantu.nativeapp.map.NativeCartographySettings
import com.shantu.nativeapp.map.NativeMarkerPresentation
import com.shantu.nativeapp.map.NativeModelRenderer
import com.shantu.nativeapp.map.PhotoImageFactory
import com.shantu.nativeapp.map.NativeMapQuality
import com.shantu.nativeapp.map.NativeMapSource
import com.shantu.nativeapp.map.NativePositionState
import com.shantu.nativeapp.map.NativeRasterDatum
import com.shantu.nativeapp.map.NativeRasterProjection
import com.shantu.nativeapp.map.NativeRasterSourceTileKey
import com.shantu.nativeapp.map.NativeTerrariumMath
import com.shantu.nativeapp.map.NativeTileNetworkPool
import com.shantu.nativeapp.map.TileRequestIdentity
import com.shantu.nativeapp.map.tiandituTileUrl
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.cancel
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import android.os.SystemClock
import org.json.JSONArray
import org.json.JSONObject
import java.nio.ByteBuffer
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicLong
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

/**
 * Pure C++17 + Vulkan 1.1 3D terrain map controller.
 * Reuses 100% of Shantu's existing tile network, disk LRU cache, 39 private sources,
 * Tianditu keys, GCJ02/BD09 datum warping, bundled FABDEM + repair DEM tiles, and React UI.
 */
internal class ShantuVulkanController private constructor(
    context: Context,
    private val tiandituKey: String,
    private val onStatus: (String) -> Unit,
    private var nativeHandle: Long,
) {
    private val appContext = context.applicationContext
    private val mainHandler = Handler(Looper.getMainLooper())
    private val networkLease = NativeTileNetworkPool.acquire(appContext, onStatus)
    private val network: BoundedTileNetwork = networkLease.network
    private val fastHttp = VulkanFastTileHttp(appContext, network, onStatus)
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val repairDemIndex: Set<String> by lazy { loadRepairDemIndex() }
    private val fabdemBounds: Map<Int, IntArray> by lazy { loadFabdemBounds() }
    private val activeKeys = ConcurrentHashMap.newKeySet<String>()
    private val recentlyUploadedAtMs = ConcurrentHashMap<String, Long>()
    private val overviewAttempted = ConcurrentHashMap.newKeySet<Int>()
    private val failedBackoff = ConcurrentHashMap<String, Long>()
    private val queueLock = Any()
    private data class QueuedTile(val kind: Int, val z: Int, val x: Int, val y: Int, val gen: Long, val key: String)
    private var pendingImgQueue: List<QueuedTile> = emptyList()
    private var pendingDemQueue: List<QueuedTile> = emptyList()
    private var pendingLblQueue: List<QueuedTile> = emptyList()
    private val imgWake = Channel<Unit>(Channel.CONFLATED)
    private val demWake = Channel<Unit>(Channel.CONFLATED)
    private val lblWake = Channel<Unit>(Channel.CONFLATED)
    private val sourceGeneration = AtomicLong(1L)
    private val wantedTileSnapshot = VulkanWantedTileSnapshot()
    private val lastMissingNotice = AtomicLong(0L)
    private val uploadedImageryCount = AtomicLong(0L)
    private val uploadedDemCount = AtomicLong(0L)

    @Volatile private var disposed = false
    @Volatile private var terrainEnabled = true
    @Volatile private var outdoorContours = false
    @Volatile private var contoursEnabled = false
    @Volatile private var contourIntervalMeters = 30f
    @Volatile private var elevationColorsEnabled = false
    @Volatile private var elevationColorsOpacity = 0.72f
    @Volatile private var elevationNaturalPalette = true
    @Volatile private var labelOpacity = 1.0f
    @Volatile private var labelsEnabled = true
    @Volatile private var imageryEnabled = true
    @Volatile private var quality: NativeMapQuality = NativeMapQuality.HIGH
    @Volatile private var fixedRasterZoom: Int? = null
    @Volatile private var builtinSourceId: String = "tianditu-imagery"
    @Volatile private var builtinDatum: NativeRasterDatum = NativeRasterDatum.WGS84
    @Volatile private var customSource: NativeMapSource? = null
    @Volatile private var cartographySettings: NativeCartographySettings? = null
    @Volatile private var cssScale: Double = appContext.resources.displayMetrics.density.toDouble().coerceIn(0.5, 8.0)

    private var frameActivityListener: (() -> Unit)? = null
    private var cameraInteractionListener: (() -> Unit)? = null

    private val routeMap = linkedMapOf<String, RouteRecord>()
    private val areaMap = linkedMapOf<String, RouteRecord>()
    private val markerMap = linkedMapOf<String, MarkerRecord>()
    private val distanceMarkers = mutableListOf<MarkerRecord>()
    private val photoMarkers = mutableListOf<MarkerRecord>()
    private var positionState: NativePositionState? = null
    private var selectedMarkerId: String? = null
    private var uploadedSprites = HashSet<Long>()

    private data class RouteRecord(val color: Int, val width: Float, val coords: List<Pair<Double, Double>>)
    private data class MarkerRecord(
        val id: String,
        val lat: Double,
        val lon: Double,
        val title: String,
        val icon: String,
        val color: Int,
        val widthPx: Float,
        val heightPx: Float,
        val anchorX: Float,
        val anchorY: Float,
        val rotationRad: Float,
        val texKey: Long,
        val selectionId: String? = null,
        val pendingKey: Long? = null,
        val tint: Int = Color.WHITE,
    )

    val surfaceView: ShantuVulkanSurfaceView = ShantuVulkanSurfaceView(
        appContext,
        handleProvider = { if (disposed) 0L else nativeHandle },
        onCameraInteraction = {
            // Do NOT invoke frameActivityListener/publishRenderFrame at 120Hz during active touch drag!
            // That previously caused 67.8% High Input Latency & PixelCopy stalls on QHD+ 120Hz phones.
            mainHandler.post {
                if (!disposed) {
                    cameraInteractionListener?.invoke()
                }
            }
        },
    )

    val view: View get() = surfaceView

    private val framePollRunnable = object : Runnable {
        private var lastFrameCount = -1L
        override fun run() {
            if (disposed || nativeHandle == 0L) return
            // Pause WebView/PixelCopy glass readbacks while finger is actively sliding at 120Hz!
            if (!surfaceView.isInteracting) {
                val stats = ShantuVulkanNative.nativeGetStats(nativeHandle)
                val fc = stats.getOrNull(0)?.toLong() ?: 0L
                if (fc != lastFrameCount) {
                    lastFrameCount = fc
                    frameActivityListener?.invoke()
                }
            }
            mainHandler.postDelayed(this, 160L)
        }
    }

    init {
        syncCelestialVectors()
        syncRenderSettings()
        seedBundledOverviewTiles()
        uploadBundledNightLights()
        startTileStreamer()
        startCelestialUpdater()
        mainHandler.postDelayed(framePollRunnable, 33L)
        onStatus("Vulkan 3D 地形引擎已启动")
    }

    /** Loads WorldWind's bundled NASA Black Marble 2016 night city lights texture (~15ms, 0 extra APK size). */
    private fun uploadBundledNightLights() {
        scope.launch {
            runCatching {
                val resId = earth.worldwind.assets.MR.images.black_marble_2016.drawableResId
                val opts = BitmapFactory.Options().apply { inScaled = false }
                val bmp = BitmapFactory.decodeResource(appContext.resources, resId, opts) ?: return@launch
                try {
                    if (!disposed && nativeHandle != 0L) {
                        // Cap to max 2048x1024 (8 MB RGBA, well inside 12 MB staging buffer)
                        val uploadBmp = if (bmp.width > 2048 || bmp.height > 1024) {
                            Bitmap.createScaledBitmap(bmp, 2048, 1024, true)
                        } else bmp
                        try {
                            ShantuVulkanNative.nativeUploadNightLights(
                                nativeHandle,
                                uploadBmp.width,
                                uploadBmp.height,
                                bitmapToRgbaBytes(uploadBmp),
                            )
                        } finally {
                            if (uploadBmp !== bmp) uploadBmp.recycle()
                        }
                    }
                } finally {
                    bmp.recycle()
                }
            }.onFailure { t ->
                Log.w(TAG, "Night lights load skipped: ${t.message}")
            }
        }
    }

    /** Pre-seeds local bundled EOxCloudless z1..z3 tiles (84 tiny JPGs, ~45ms) so Earth & continents are instant. */
    private fun seedBundledOverviewTiles() {
        scope.launch {
            for (z in 1..3) {
                val side = 1 shl z
                for (y in 0 until side) {
                    for (x in 0 until side) {
                        if (disposed || nativeHandle == 0L) return@launch
                        loadBundledOverviewBitmap(z, x, y)?.let { bmp ->
                            try {
                                ShantuVulkanNative.nativeUploadRgbaTile(nativeHandle, OVERVIEW, z, x, y, bmp.width, bmp.height, bitmapToRgbaBytes(bmp))
                            } finally {
                                bmp.recycle()
                            }
                        }
                    }
                }
            }
        }
    }

    fun setFrameActivityListener(listener: (() -> Unit)?) { frameActivityListener = listener }
    fun setCameraInteractionListener(listener: (() -> Unit)?) { cameraInteractionListener = listener }
    fun tileNetwork(): BoundedTileNetwork = network
    fun isTerrainEnabled(): Boolean = terrainEnabled || outdoorContours
    fun currentQuality(): NativeMapQuality = quality
    fun currentCustomSource(): NativeMapSource? = customSource
    fun currentSourceId(): String = customSource?.id ?: builtinSourceId

    fun onResume() {
        val enabled = android.animation.ValueAnimator.areAnimatorsEnabled()
        if (animationsEnabled != enabled) {
            animationsEnabled = enabled
            pushMarkersToNative()
        }
        if (!disposed && nativeHandle != 0L) ShantuVulkanNative.nativeResume(nativeHandle)
    }

    fun onPause() {
        if (!disposed && nativeHandle != 0L) ShantuVulkanNative.nativePause(nativeHandle)
    }

    fun requestRedraw() {
        if (!disposed && nativeHandle != 0L) ShantuVulkanNative.nativeRequestRender(nativeHandle)
    }

    fun setCssScale(scale: Double) {
        if (scale.isFinite() && scale in 0.5..8.0 && scale != cssScale) {
            cssScale = scale
            rebuildBadges()
        }
    }

    fun setFlightTarget(target: NativeCameraSnapshot?) {
        if (disposed || nativeHandle == 0L) return
        ShantuVulkanNative.nativeSetFlightTarget(
            nativeHandle, target?.latitude ?: 0.0, target?.longitude ?: 0.0, target?.rangeMeters ?: 0.0,
            target?.headingDegrees ?: 0.0, target?.pitchDegrees ?: 0.0, target?.rollDegrees ?: 0.0,
        )
    }

    fun setCamera(snapshot: NativeCameraSnapshot) {
        if (disposed || nativeHandle == 0L) return
        ShantuVulkanNative.nativeSetCamera(
            nativeHandle,
            snapshot.latitude,
            snapshot.longitude,
            snapshot.rangeMeters,
            snapshot.headingDegrees,
            snapshot.pitchDegrees,
            snapshot.rollDegrees,
        )
    }

    fun cameraSnapshot(): NativeCameraSnapshot {
        if (disposed || nativeHandle == 0L) return NativeCameraSnapshot(30.67, 104.06, 120_000.0, 0.0, 35.0, 0.0)
        val arr = ShantuVulkanNative.nativeGetCamera(nativeHandle) ?: return NativeCameraSnapshot(30.67, 104.06, 120_000.0, 0.0, 35.0, 0.0)
        return NativeCameraSnapshot(arr[0], arr[1], arr[2], arr[3], arr[4], arr[5])
    }

    fun zoomBy(delta: Double) {
        if (!disposed && nativeHandle != 0L) ShantuVulkanNative.nativeZoomBy(nativeHandle, delta)
    }

    fun resetNorth() {
        if (!disposed && nativeHandle != 0L) ShantuVulkanNative.nativeResetNorth(nativeHandle)
    }

    fun projectCoordinate(lat: Double, lon: Double, alt: Double = Double.NaN): Pair<Double, Double>? {
        if (disposed || nativeHandle == 0L) return null
        // The renderer is built with -ffast-math. Resolve the terrain sentinel
        // here so std::isfinite(NaN) cannot be optimized to true in native code.
        val height = if (alt.isFinite()) alt else if (isTerrainEnabled()) getElevation(lat, lon) ?: 0.0 else 0.0
        val res = ShantuVulkanNative.nativeProject(nativeHandle, lat, lon, height) ?: return null
        return if (res.size >= 2 && res[0].isFinite() && res[1].isFinite()) res[0] to res[1] else null
    }

    fun unprojectCoordinate(x: Float, y: Float): Pair<Double, Double>? {
        if (disposed || nativeHandle == 0L) return null
        val res = ShantuVulkanNative.nativeUnproject(nativeHandle, x.toDouble(), y.toDouble()) ?: return null
        return if (res.size >= 2 && res[0].isFinite() && res[1].isFinite()) res[0] to res[1] else null
    }

    fun getElevation(lat: Double, lon: Double): Double? {
        if (disposed || nativeHandle == 0L) return null
        val v = ShantuVulkanNative.nativeGetElevation(nativeHandle, lat, lon)
        return v.takeIf { it.isFinite() }
    }

    fun getWorldWindMvp(): Triple<DoubleArray, Int, Int>? {
        if (disposed || nativeHandle == 0L) return null
        val raw = ShantuVulkanNative.nativeGetMvp(nativeHandle) ?: return null
        if (raw.size < 18) return null
        return Triple(raw.copyOfRange(0, 16), raw[16].toInt(), raw[17].toInt())
    }

    fun statsSnapshot(): DoubleArray =
        if (!disposed && nativeHandle != 0L) ShantuVulkanNative.nativeGetStats(nativeHandle) else DoubleArray(7)

    // ===== Source & Render Settings =====

    fun setBuiltinSource(id: String) {
        val changed = builtinSourceId != id || customSource != null
        customSource = null
        builtinSourceId = id
        if (changed) invalidateImageryTiles()
        syncRenderSettings()
    }

    fun setBuiltinRasterDatum(datum: NativeRasterDatum) {
        if (builtinDatum != datum) {
            builtinDatum = datum
            if (customSource == null) invalidateImageryTiles()
        }
    }

    fun setCustomSource(source: NativeMapSource) {
        val changed = customSource?.id != source.id || customSource?.datum != source.datum
        customSource = source
        if (changed) invalidateImageryTiles()
        syncRenderSettings()
    }

    fun clearCustomSource() {
        if (customSource != null) {
            customSource = null
            invalidateImageryTiles()
            syncRenderSettings()
        }
    }

    fun setTerrain(enabled: Boolean) {
        if (terrainEnabled != enabled) {
            terrainEnabled = enabled
            syncRenderSettings()
        }
    }

    fun setOutdoorContours(enabled: Boolean) {
        if (outdoorContours != enabled) {
            outdoorContours = enabled
            syncRenderSettings()
        }
    }

    fun setTerrainOverlay(contours: Boolean, elevColors: Boolean, interval: Int, opacity: Double, naturalPalette: Boolean = true) {
        contoursEnabled = contours
        elevationColorsEnabled = elevColors
        contourIntervalMeters = interval.coerceIn(10, 500).toFloat()
        elevationColorsOpacity = opacity.coerceIn(0.0, 1.0).toFloat()
        elevationNaturalPalette = naturalPalette
        syncRenderSettings()
    }

    fun setQuality(q: NativeMapQuality) {
        quality = q
        syncRenderSettings()
    }

    fun setFixedRasterZoom(z: Int?) {
        fixedRasterZoom = z
        syncRenderSettings()
    }

    fun configureCartography(settings: NativeCartographySettings) {
        val prev = cartographySettings
        cartographySettings = settings
        labelsEnabled = settings.labels && !settings.offlineBasemap
        labelOpacity = settings.rasterLabelOpacity.coerceIn(0f, 1f)
        imageryEnabled = !(settings.offlineBasemap && customSource == null && settings.sourceId in setOf("terrain", "offline"))
        if (prev?.tiandituBase != settings.tiandituBase || prev?.sourceId != settings.sourceId) {
            invalidateImageryTiles()
        }
        syncRenderSettings()
    }

    private fun invalidateImageryTiles() {
        sourceGeneration.incrementAndGet()
        synchronized(queueLock) {
            pendingImgQueue = emptyList()
            pendingLblQueue = emptyList()
        }
        recentlyUploadedAtMs.keys.removeIf { !it.startsWith("2:") }
        failedBackoff.keys.removeIf { !it.startsWith("2:") }
        if (!disposed && nativeHandle != 0L) {
            ShantuVulkanNative.nativeClearImageryAndLabels(nativeHandle)
        }
    }

    private fun syncRenderSettings() {
        if (disposed || nativeHandle == 0L) return
        val maxZ = fixedRasterZoom ?: customSource?.maxZoom ?: when (builtinSourceId) {
            "sentinel-detail" -> 14
            "sentinel-latest" -> 9
            "terrain", "offline" -> 12
            else -> 18
        }
        val qScale = if (quality == NativeMapQuality.HIGH) 1.08f else 0.90f
        ShantuVulkanNative.nativeSetRenderSettings(
            nativeHandle,
            terrainEnabled || outdoorContours,
            outdoorContours,
            contoursEnabled,
            contourIntervalMeters,
            elevationColorsEnabled,
            elevationColorsOpacity,
            elevationNaturalPalette,
            1.0f,  // reliefStrength (sculptural GPU hillshade + AO)
            0.88f, // fogStrength (physical aerial perspective)
            0.58f, // sharpenStrength (AMD CAS)
            if (labelsEnabled) labelOpacity else 0f,
            qScale,
            maxZ.coerceIn(1, 19),
            12,
            imageryEnabled,
            labelsEnabled && hasLabelLayer(),
            customSource == null && builtinSourceId == "tianditu-imagery",
        )
    }

    private fun hasLabelLayer(): Boolean {
        val custom = customSource
        if (custom != null && custom.layers.size > 1) return true
        return tiandituKey.isNotBlank()
    }

    // ===== Overlays: Routes, Areas, Markers, Photos, GPS Position =====

    fun replaceRoute(id: String, coords: List<Pair<Double, Double>>, color: Int, width: Float) {
        if (coords.size < 2) routeMap.remove(id) else routeMap[id] = RouteRecord(color, width, coords)
        pushRoutesToNative()
    }

    fun removeRoute(id: String) {
        if (routeMap.remove(id) != null) pushRoutesToNative()
    }

    fun clearRoutes() {
        if (routeMap.isNotEmpty()) { routeMap.clear(); pushRoutesToNative() }
    }

    // Replace both representations in one native snapshot, never an intermediate empty frame.
    fun syncSceneRoutes(next: Map<String, Triple<List<Pair<Double, Double>>, Int, Float>>) {
        var changed = false
        val iter = routeMap.keys.iterator()
        while (iter.hasNext()) {
            val k = iter.next()
            if ((k.startsWith("rg:") || k.startsWith("ro:") || k.startsWith("tr:")) && !next.containsKey(k)) {
                iter.remove()
                changed = true
            }
        }
        for ((k, v) in next) {
            val (coords, color, width) = v
            if (coords.size >= 2) {
                val replacement = RouteRecord(color, width, coords)
                if (routeMap[k] != replacement) {
                    routeMap[k] = replacement
                    changed = true
                }
            } else if (routeMap.remove(k) != null) changed = true
        }
        if (changed) pushRoutesToNative()
    }

    fun replaceArea(id: String, coords: List<Pair<Double, Double>>, color: Int, width: Float) {
        if (coords.size < 2) areaMap.remove(id) else areaMap[id] = RouteRecord(color, width, coords + coords.first())
        pushRoutesToNative()
    }

    fun removeArea(id: String) {
        if (areaMap.remove(id) != null) pushRoutesToNative()
    }

    private fun pushRoutesToNative() {
        if (disposed || nativeHandle == 0L) return
        val all = routeMap.values + areaMap.values
        val ids = (routeMap.keys.toList() + areaMap.keys.toList()).toTypedArray()
        val n = all.size
        val colors = IntArray(n)
        val widths = FloatArray(n)
        val counts = IntArray(n)
        var totalPts = 0
        all.forEachIndexed { i, r ->
            colors[i] = r.color
            widths[i] = r.width
            counts[i] = r.coords.size
            totalPts += r.coords.size
        }
        val coords = DoubleArray(totalPts * 2)
        var off = 0
        for (r in all) {
            for ((lat, lon) in r.coords) {
                coords[off++] = lat
                coords[off++] = lon
            }
        }
        ShantuVulkanNative.nativeSetRoutes(nativeHandle, colors, widths, counts, coords, ids)
    }

    private var markerMode = "label"
    private var animationsEnabled = android.animation.ValueAnimator.areAnimatorsEnabled()
    private val photoJobs = mutableMapOf<Long, kotlinx.coroutines.Job>()
    private val badgeSizes = mutableMapOf<Long, Pair<Int, Int>>()

    fun setMarkerZoom(zoom: Double) {
        val mode = NativeMarkerPresentation.stableMode(zoom, markerMode)
        if (mode == markerMode) return
        markerMode = mode
        rebuildBadges()
    }

    private fun rebuildBadges() {
        markerMap.replaceAll { _, marker -> badge(marker) }
        if (markerMap.isNotEmpty() || photoMarkers.isNotEmpty() || distanceMarkers.isNotEmpty()) pushMarkersToNative()
    }

    fun setSelectedMarker(id: String?) {
        val oldId = selectedMarkerId
        if (oldId == id) return
        selectedMarkerId = id
        animationsEnabled = android.animation.ValueAnimator.areAnimatorsEnabled()
        for (changed in listOfNotNull(oldId, id)) {
            markerMap[changed]?.let { markerMap[changed] = badge(it) }
        }
        pushMarkersToNative()
    }

    // One snapshot for the whole list. Re-sending a partial list for every pin
    // previously made importing a folder quadratic and reset selection mid-frame.
    fun replaceMarkers(items: JSONArray) {
        markerMap.clear()
        for (i in 0 until items.length()) {
            val item = items.optJSONObject(i) ?: continue
            if (!item.optBoolean("visible", true)) continue
            val id = item.optString("id").takeIf(String::isNotBlank) ?: continue
            val coords = item.optJSONArray("coordinates") ?: continue
            val lon = coords.optDouble(0, Double.NaN)
            val lat = coords.optDouble(1, Double.NaN)
            if (lat !in -90.0..90.0 || lon !in -180.0..180.0) continue
            val title = item.optString("name").ifBlank { item.optString("title").ifBlank { item.optString("note").ifBlank { "未命名" } } }.take(120)
            val color = markerColor(item.optString("color"))
            markerMap[id] = badge(MarkerRecord(
                id, lat, lon, title, item.optString("icon", "pin"), color,
                0f, 0f, .5f, 1f, 0f, 0L,
                selectionId = id.takeUnless { item.has("teamAvatar") && !item.isNull("teamAvatar") },
            ))
        }
        pushMarkersToNative()
    }

    private fun markerColor(value: String) =
        runCatching { Color.parseColor(value) }.getOrDefault(0xFFD0F76B.toInt())

    private fun badge(m: MarkerRecord): MarkerRecord {
        val density = NativeMarkerPresentation.densityBucket(cssScale)
        val selected = markerMode != "dot" && m.selectionId != null && m.selectionId == selectedMarkerId
        val key = spriteKey("pin:$density:$markerMode:$selected:${m.color}:${m.icon}:${m.title}")
        val size = badgeSizes.getOrPut(key) {
            val bitmap = when (markerMode) {
                "label" -> NativeModelRenderer.markerBadgeBitmap(m.icon, m.color, m.title, density, selected, wrap = true)
                "icon" -> NativeModelRenderer.markerIconBitmap(m.icon, m.color, density, selected)
                else -> Bitmap.createBitmap(9 * density, 9 * density, Bitmap.Config.ARGB_8888).also { b ->
                    Canvas(b).apply {
                        scale(density.toFloat(), density.toFloat())
                        drawCircle(4.5f, 4.5f, 4.5f, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.WHITE })
                        drawCircle(4.5f, 4.5f, 2.5f, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = m.color })
                    }
                }
            }
            try {
                ensureSpriteUploaded(key, bitmap)
                bitmap.width to bitmap.height
            } finally { bitmap.recycle() }
        }
        val factor = NativeMarkerPresentation.imageScale(0.0, cssScale, density, markerMode).toFloat()
        return m.copy(widthPx = size.first * factor, heightPx = size.second * factor,
            anchorY = if (markerMode == "dot") .5f else 1f - 2f * density / size.second, texKey = key)
    }

    // Include image content, grouping and style. Equal-length replacements must
    // never keep another photo's thumbnail or an obsolete group count.
    private fun spriteKey(value: String): Long {
        var h = 1125899906842597L
        for (ch in value) h = h * 31 + ch.code
        return h or Long.MIN_VALUE
    }

    fun replacePhotos(photos: JSONArray) {
        val fallbackKey = 0x50484F54L
        if (photos.length() > 0 && !uploadedSprites.contains(fallbackKey)) {
            val bmp = buildPhotoPinBitmap()
            ensureSpriteUploaded(fallbackKey, bmp)
            bmp.recycle()
        }
        photoMarkers.clear()
        val wanted = mutableSetOf<Long>()
        val density = NativeMarkerPresentation.densityBucket(cssScale)
        for (i in 0 until photos.length()) {
            val p = photos.optJSONObject(i) ?: continue
            if (!p.optBoolean("visible", true) || p.optBoolean("hidden", false)) continue
            val id = p.optString("id").takeIf(String::isNotBlank) ?: continue
            val c = p.optJSONArray("coordinates") ?: continue
            val lon = c.optDouble(0, Double.NaN)
            val lat = c.optDouble(1, Double.NaN)
            if (lat !in -90.0..90.0 || lon !in -180.0..180.0) continue
            val linked = p.optString("kind") == "annotation"
            val selection = if (linked) p.optString("annotationId").takeIf { it.isNotBlank() && it != "null" } else null
            val icon = if (linked) p.optString("mapIcon", "pin") else null
            val color = p.optString("mapColor", "#176b68")
            val count = p.optJSONArray("groupIds")?.length()?.coerceAtLeast(1) ?: 1
            val encoded = p.optString("previewBase64")
            val key = if (encoded.length in 1..1_400_000)
                spriteKey("photo:$density:$id:$icon:$color:$count:$encoded") else fallbackKey
            wanted.add(key)
            photoMarkers += MarkerRecord(
                "shantu-photo:$id", lat, lon, "", "photo", markerColor(color),
                0f, 0f, .5f, 1f, 0f, if (key in uploadedSprites) key else fallbackKey,
                selectionId = selection, pendingKey = key,
            )
            if (key !in uploadedSprites && key !in photoJobs) {
                val factory = PhotoImageFactory(encoded, count, icon, color, density)
                photoJobs[key] = scope.launch(Dispatchers.Default) {
                    val image = factory.createBitmap()
                    val job = coroutineContext[kotlinx.coroutines.Job]
                    mainHandler.post {
                        try {
                            if (photoJobs[key] !== job) return@post
                            photoJobs.remove(key)
                            if (disposed || image == null || photoMarkers.none { it.pendingKey == key }) return@post
                            ensureSpriteUploaded(key, image)
                            photoMarkers.replaceAll { if (it.pendingKey == key) it.copy(texKey = key) else it }
                            schedulePhotoRefresh()
                        } finally { image?.recycle() }
                    }
                }
            }
        }
        for (key in photoJobs.keys - wanted) photoJobs.remove(key)?.cancel()
        pushMarkersToNative()
    }

    private var photoRefreshScheduled = false
    private fun schedulePhotoRefresh() {
        if (photoRefreshScheduled) return
        photoRefreshScheduled = true
        surfaceView.postOnAnimation {
            photoRefreshScheduled = false
            pushMarkersToNative()
        }
    }

    fun setPosition(state: NativePositionState) {
        positionState = state
        pushMarkersToNative()
    }

    // Route labels are display-only sprites anchored to the native terrain. An
    // empty ID excludes them from tap, drag and rectangle selection.
    fun replaceGuideDistances(labels: JSONArray) {
        distanceMarkers.clear()
        val density = NativeMarkerPresentation.densityBucket(cssScale)
        val seen = mutableMapOf<Pair<Double, Double>, Int>()
        for (index in 0 until labels.length()) {
            val label = labels.optJSONObject(index) ?: continue
            val coordinates = label.optJSONArray("coordinates") ?: continue
            val lon = coordinates.optDouble(0, Double.NaN)
            val lat = coordinates.optDouble(1, Double.NaN)
            if (lat !in -90.0..90.0 || lon !in -180.0..180.0) continue
            val text = label.optString("text").trim().take(30)
            if (text.isEmpty()) continue
            val key = spriteKey("guide-distance:$density:$text")
            val size = badgeSizes.getOrPut(key) {
                val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                    textSize = 12f * density
                    isFakeBoldText = true
                    textAlign = Paint.Align.CENTER
                }
                val w = kotlin.math.ceil(paint.measureText(text)).toInt() + 14 * density
                val h = 21 * density
                val image = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
                val canvas = Canvas(image)
                val r = 7f * density
                paint.color = 0xff6ce9cd.toInt()
                canvas.drawRoundRect(0f, 0f, w.toFloat(), h.toFloat(), r, r, paint)
                val inset = density.toFloat()
                paint.color = 0xf21a302e.toInt()
                canvas.drawRoundRect(inset, inset, w - inset, h - inset, r-inset, r-inset, paint)
                paint.color = Color.WHITE
                canvas.drawText(text, w * .5f, (h - paint.ascent() - paint.descent()) * .5f, paint)
                try { ensureSpriteUploaded(key, image) } finally { image.recycle() }
                w to h
            }
            val location = kotlin.math.round(lat * 1e5) to kotlin.math.round(lon * 1e5)
            val row = seen.getOrDefault(location, 0)
            seen[location] = row + 1
            distanceMarkers += MarkerRecord("", lat, lon, text, "", Color.WHITE,
                size.first.toFloat() / density, size.second.toFloat() / density,
                .5f, -.12f - row * 1.1f, 0f, key)
        }
        pushMarkersToNative()
    }

    private fun pushMarkersToNative() {
        if (disposed || nativeHandle == 0L) return
        val combined = ArrayList<MarkerRecord>(markerMap.size + photoMarkers.size + 3)
        val photoSize = (when (markerMode) { "label" -> 40f; "icon" -> 28f; else -> 22f } * cssScale).toFloat()
        val scale = cssScale.toFloat()
        for (leg in distanceMarkers) {
            combined += leg.copy(widthPx = leg.widthPx * scale, heightPx = leg.heightPx * scale)
        }
        combined.addAll(markerMap.values)
        photoMarkers.forEach { combined.add(it.copy(widthPx = photoSize, heightPx = photoSize)) }
        val selected = selectedMarkerId?.takeIf { markerMode != "dot" }?.let { id ->
            combined.lastOrNull { it.selectionId == id }
        }
        if (selected != null) {
            combined.remove(selected)
            // Separate ground sprites keep the true location fixed as the badge floats.
            val d = cssScale.toFloat()
            fun ground(key: Long, width: Float, height: Float, y: Float, ring: Boolean) {
                if (key !in uploadedSprites) {
                    val image = selectionGroundBitmap(ring)
                    ensureSpriteUploaded(key, image)
                    image.recycle()
                }
                combined += selected.copy(id = "", widthPx = width * d, heightPx = height * d,
                    anchorY = y, texKey = key, tint = selected.color)
            }
            ground(0x534F4E52L, 30f, 15f, .5f, true)
            ground(0x414E4348L, 20f, 40f, 62f / 64f, false)
            combined += selected
        }

        val pos = positionState?.fix
        if (pos != null && pos.latitude.isFinite() && pos.longitude.isFinite()) {
            val heading = (positionState?.headingDegrees ?: pos.courseDegrees)
                ?.takeIf { it.isFinite() && it in 0.0..<360.0 }
            // GPSA carries a geographic bearing; GPSD is the directionless dot.
            val key = if (heading != null) 0x47505341L else 0x47505344L
            if (key !in uploadedSprites) {
                val bmp = buildGpsPositionBitmap(heading != null)
                ensureSpriteUploaded(key, bmp)
                bmp.recycle()
            }
            val sizePx = (36.0 * cssScale).toFloat()
            val headingRad = ((heading ?: 0.0) * PI / 180.0).toFloat()
            combined += MarkerRecord(
                id = "", lat = pos.latitude, lon = pos.longitude, title = "", icon = "gps",
                color = Color.WHITE, widthPx = sizePx, heightPx = sizePx,
                anchorX = 0.5f, anchorY = 0.5f, rotationRad = headingRad, texKey = key,
            )
        }

        val n = combined.size
        val ids = Array(n) { combined[it].id }
        val lla = DoubleArray(n * 3)
        val geo = FloatArray(n * 6)
        val tints = IntArray(n)
        val keys = LongArray(n)
        for (i in 0 until n) {
            val m = combined[i]
            lla[i * 3] = m.lat; lla[i * 3 + 1] = m.lon; lla[i * 3 + 2] = 4.0
            geo[i * 6] = m.widthPx; geo[i * 6 + 1] = m.heightPx
            geo[i * 6 + 2] = m.anchorX; geo[i * 6 + 3] = m.anchorY; geo[i * 6 + 4] = m.rotationRad
            // Sixth component is zero for ordinary sprites, negative for reduced motion.
            if (selected != null && m.selectionId == selected.selectionId) {
                geo[i * 6 + 5] = if (animationsEnabled) cssScale.toFloat() else -cssScale.toFloat()
            }
            tints[i] = m.tint
            keys[i] = m.texKey
        }
        ShantuVulkanNative.nativeSetMarkers(nativeHandle, ids, lla, geo, tints, keys)
    }

    fun pickObjectIds(x: Float, y: Float, radiusPx: Float): List<String> {
        if (disposed || nativeHandle == 0L) return emptyList()
        return ShantuVulkanNative.nativePickMarkers(nativeHandle, x, y, radiusPx).toList()
    }

    /** Returns selectable marker, photo and line IDs intersecting a screen-space rectangle. */
    fun pickObjectIds(bounds: RectF): List<String> {
        if (disposed || nativeHandle == 0L) return emptyList()
        return ShantuVulkanNative.nativePickRect(
            nativeHandle,
            minOf(bounds.left, bounds.right), minOf(bounds.top, bounds.bottom),
            maxOf(bounds.left, bounds.right), maxOf(bounds.top, bounds.bottom),
        ).toList()
    }

    /** Re-queues failed satellite requests without clearing either memory or disk caches. */
    fun retrySatellite() {
        if (disposed || network.cacheOnly || com.shantu.nativeapp.map.NativeOfflineDisplayPolicy.snapshot().enabled) return
        val prefix = "0:${sourceGeneration.get()}:"
        failedBackoff.keys.removeIf { it.startsWith(prefix) }
        repeat(IMAGE_WORKERS) { imgWake.trySend(Unit) }
    }

    // ===== Dynamic Viewport-Priority Tile & Float32 DEM Pipeline (v0.2.257: strict 1.0x upload, zero FIFO starvation!) =====

    private fun startTileStreamer() {
        // Launch fixed worker pools that ALWAYS pull the highest-priority tile from the CURRENT viewport!
        // Active HTTP transfers are NEVER cancelled mid-flight on pan/zoom (they land cleanly in disk cache).
        repeat(IMAGE_WORKERS) { launchTileWorker(kind = 0, wake = imgWake) }
        repeat(DEM_WORKERS)  { launchTileWorker(kind = 2, wake = demWake) }
        repeat(LABEL_WORKERS)  { launchTileWorker(kind = 1, wake = lblWake) }

        scope.launch {
            while (isActive && !disposed) {
                if (nativeHandle != 0L) {
                    val flat = ShantuVulkanNative.nativePollTileRequests(nativeHandle, 256)
                    val gen = sourceGeneration.get()
                    val demand = VulkanWantedTileSnapshot.Batch(flat.size / 4, maxCount = 256)
                    val nowSys = System.currentTimeMillis()
                    val nowMono = SystemClock.elapsedRealtime()
                    val imgs = ArrayList<QueuedTile>(64)
                    val dems = ArrayList<QueuedTile>(24)
                    val lbls = ArrayList<QueuedTile>(16)

                    var i = 0
                    while (i + 3 < flat.size) {
                        val kind = flat[i]
                        val z = flat[i + 1]
                        val x = flat[i + 2]
                        val y = flat[i + 3]
                        i += 4
                        val key = if (kind == 2) "2:$z/$x/$y" else "$kind:$gen:$z/$x/$y"
                        if (kind == 0 || kind == 1) demand.add(key)
                        if (activeKeys.contains(key)) continue
                        val recentAt = recentlyUploadedAtMs[key]
                        if (recentAt != null && nowMono - recentAt < 1_800L) continue
                        val retryAfter = failedBackoff[key]
                        if (retryAfter != null && nowSys < retryAfter) continue

                        val item = QueuedTile(kind, z, x, y, gen, key)
                        when (kind) {
                            0 -> imgs.add(item)
                            2 -> dems.add(item)
                            1 -> lbls.add(item)
                        }
                    }
                    wantedTileSnapshot.publish(demand)
                    synchronized(queueLock) {
                        pendingImgQueue = imgs
                        pendingDemQueue = dems
                        pendingLblQueue = lbls
                    }
                    // One send resumes one suspended receiver. Wake the ready batch
                    // immediately; conflation keeps at most one unused notification.
                    repeat(minOf(imgs.size, 3)) { imgWake.trySend(Unit) }
                    repeat(minOf(lbls.size, LABEL_WORKERS)) { lblWake.trySend(Unit) }
                    repeat(minOf(dems.size, DEM_WORKERS)) { demWake.trySend(Unit) }
                    repeat((minOf(imgs.size, IMAGE_WORKERS) - 3).coerceAtLeast(0)) { imgWake.trySend(Unit) }

                    // Periodic cleanup of expired dedup entries
                    if (recentlyUploadedAtMs.size > 512) {
                        recentlyUploadedAtMs.entries.removeIf { nowMono - it.value > 3_000L }
                    }
                    if (failedBackoff.size > 512) {
                        failedBackoff.entries.removeIf { it.value <= nowSys }
                    }
                    delay(if (flat.isNotEmpty()) 16L else 40L)
                } else {
                    delay(40L)
                }
            }
        }
    }

    private fun takeNextQueuedTile(kind: Int): QueuedTile? {
        val nowMono = SystemClock.elapsedRealtime()
        val nowSys = System.currentTimeMillis()
        synchronized(queueLock) {
            val list = when (kind) {
                0 -> pendingImgQueue
                2 -> pendingDemQueue
                else -> pendingLblQueue
            }
            for (idx in list.indices) {
                val item = list[idx]
                if (activeKeys.contains(item.key)) continue
                val recentAt = recentlyUploadedAtMs[item.key]
                if (recentAt != null && nowMono - recentAt < 1_800L) continue
                val retryAfter = failedBackoff[item.key]
                if (retryAfter != null && nowSys < retryAfter) continue
                if (!activeKeys.add(item.key)) continue
                // Drop consumed prefix so O(1) amortized scanning stays instant
                val rest = if (idx + 1 < list.size) list.subList(idx + 1, list.size) else emptyList()
                when (kind) {
                    0 -> pendingImgQueue = rest
                    2 -> pendingDemQueue = rest
                    else -> pendingLblQueue = rest
                }
                return item
            }
            when (kind) {
                0 -> pendingImgQueue = emptyList()
                2 -> pendingDemQueue = emptyList()
                else -> pendingLblQueue = emptyList()
            }
            return null
        }
    }

    private fun launchTileWorker(kind: Int, wake: Channel<Unit>) {
        scope.launch {
            while (isActive && !disposed) {
                val item = takeNextQueuedTile(kind)
                if (item == null) {
                    wake.receiveCatching()
                    continue
                }
                try {
                    if (disposed || nativeHandle == 0L) continue
                    if (item.kind != 2 && sourceGeneration.get() != item.gen) continue
                    when (item.kind) {
                        0 -> fetchAndUploadImagery(item.z, item.x, item.y, item.gen, item.key)
                        1 -> fetchAndUploadLabel(item.z, item.x, item.y, item.gen, item.key)
                        2 -> fetchAndUploadDem(item.z, item.x, item.y, item.key)
                    }
                } catch (c: CancellationException) {
                    throw c
                } catch (t: Throwable) {
                    Log.w(TAG, "Tile fetch error kind=${item.kind} z=${item.z} x=${item.x} y=${item.y}: ${t.message}")
                    failedBackoff[item.key] = System.currentTimeMillis() + 1_500L
                } finally {
                    activeKeys.remove(item.key)
                }
            }
        }
    }

    private suspend fun fetchAndUploadImagery(z: Int, x: Int, y: Int, gen: Long, tileKey: String) {
        // Packaged previews and the selected map have different ocean and land
        // colors. Never let a preview satisfy a provider tile request. The native
        // overview cache survives layer changes and cannot overwrite real imagery.
        if (z in 4..5 && customSource == null && builtinSourceId != "tianditu-vector" &&
            overviewAttempted.add((z shl 16) or (x shl 8) or y)) {
            loadBundledOverviewBitmap(z, x, y)?.let { seed ->
                try {
                    if (!disposed && nativeHandle != 0L) {
                        ShantuVulkanNative.nativeUploadRgbaTile(nativeHandle, OVERVIEW, z, x, y, seed.width, seed.height, bitmapToRgbaBytes(seed))
                    }
                } finally {
                    seed.recycle()
                }
            }
        }
        val fetched = fetchRasterBitmap(isLabel = false, z = z, x = x, y = y, shouldFetch = { wantedTileSnapshot.wants(tileKey) })
        if (fetched == null && !wantedTileSnapshot.wants(tileKey)) return
        val bmp = fetched
        if (bmp == null) {
            if (!wantedTileSnapshot.wants(tileKey)) return
            // One cooldown can reject an entire view. Throttle diagnostic writes.
            val now = SystemClock.elapsedRealtime()
            val last = lastMissingNotice.get()
            if (now - last >= 5000L && lastMissingNotice.compareAndSet(last, now)) {
                Log.w(TAG, "Imagery unavailable z=$z")
            }
            failedBackoff[tileKey] = System.currentTimeMillis() + 1_200L
            return
        }
        try {
            if (disposed || sourceGeneration.get() != gen || nativeHandle == 0L) return
            val rgba = bitmapToRgbaBytes(bmp)
            recentlyUploadedAtMs[tileKey] = SystemClock.elapsedRealtime()
            ShantuVulkanNative.nativeUploadRgbaTile(nativeHandle, 0, z, x, y, bmp.width, bmp.height, rgba)
            if (uploadedImageryCount.incrementAndGet() <= 3L) {
                Log.i(TAG, "Uploaded imagery z=$z")
            }
        } finally {
            bmp.recycle()
        }
    }

    private suspend fun fetchAndUploadLabel(z: Int, x: Int, y: Int, gen: Long, tileKey: String) {
        val bmp = fetchRasterBitmap(isLabel = true, z = z, x = x, y = y,
            shouldFetch = { wantedTileSnapshot.wants(tileKey) })
        if (bmp == null) {
            if (!wantedTileSnapshot.wants(tileKey)) return
            failedBackoff[tileKey] = System.currentTimeMillis() + 1_200L
            return
        }
        try {
            if (disposed || sourceGeneration.get() != gen || nativeHandle == 0L) return
            val rgba = bitmapToRgbaBytes(bmp)
            recentlyUploadedAtMs[tileKey] = SystemClock.elapsedRealtime()
            ShantuVulkanNative.nativeUploadRgbaTile(nativeHandle, 1, z, x, y, bmp.width, bmp.height, rgba)
        } finally {
            bmp.recycle()
        }
    }

    private suspend fun fetchAndUploadDem(z: Int, x: Int, y: Int, tileKey: String) {
        // Ultra-fast zero-boxing Float32 Terrarium/FABDEM decoder (4mm precision):
        // Priority: local repair PNG -> local FABDEM PNG -> Keep-Alive public Terrarium PNG.
        val sz = z.coerceIn(0, 12)
        val repairBmp = if ("$sz/$x/$y" in repairDemIndex) loadAssetDemBitmap("terrain/repairs-v1/$sz/$x/$y.png") else null
        val fabdemBmp = if (NativeTerrariumMath.tileInsideCoverage(sz, x, y, fabdemBounds[sz])) {
            loadAssetDemBitmap("terrain/fabdem-v1-2/$sz/$x/$y.png")
        } else null

        var fallbackBmp: Bitmap? = null
        try {
            val size = 256
            val count = size * size
            val repairPx = repairBmp?.let { b -> IntArray(count).also { b.getPixels(it, 0, size, 0, 0, size, size) } }
            val fabdemPx = fabdemBmp?.let { b -> IntArray(count).also { b.getPixels(it, 0, size, 0, 0, size, size) } }

            var needsFallback = (repairPx == null && fabdemPx == null)
            if (!needsFallback) {
                for (i in 0 until count) {
                    val hasR = repairPx != null && (repairPx[i] ushr 24) != 0
                    val hasF = fabdemPx != null && (fabdemPx[i] ushr 24) != 0
                    if (!hasR && !hasF) {
                        needsFallback = true
                        break
                    }
                }
            }

            var fallbackPx: IntArray? = null
            if (needsFallback) {
                val url = NativeTerrariumMath.publicTileUrl(sz, x, y)
                val id = TileRequestIdentity("terrarium-dem", "dem", sz, x, y, "vk", "terrarium")
                val bytes = fastHttp.fetchBytes(url, identity = id, isDem = true)
                if (bytes != null) {
                    val decoded = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
                    if (decoded != null && decoded.width == size && decoded.height == size) {
                        fallbackBmp = decoded
                        fallbackPx = IntArray(count).also { decoded.getPixels(it, 0, size, 0, 0, size, size) }
                    } else {
                        decoded?.recycle()
                    }
                }
                // Only abort if we have literally zero elevation data at all; partial local FABDEM still uploads!
                if (fallbackPx == null && repairPx == null && fabdemPx == null) {
                    failedBackoff["2:$z/$x/$y"] = System.currentTimeMillis() + 2_000L
                    return
                }
            }

            if (disposed || nativeHandle == 0L) return
            val floats = FloatArray(count)
            for (i in 0 until count) {
                val c = when {
                    repairPx != null && (repairPx[i] ushr 24) != 0 -> repairPx[i]
                    fabdemPx != null && (fabdemPx[i] ushr 24) != 0 -> fabdemPx[i]
                    fallbackPx != null && (fallbackPx[i] ushr 24) != 0 -> fallbackPx[i]
                    else -> 0
                }
                floats[i] = if (c == 0) {
                    0f
                } else {
                    val r = (c ushr 16) and 0xff
                    val g = (c ushr 8) and 0xff
                    val b = c and 0xff
                    (r * 256.0f + g + b / 256.0f - 32768.0f)
                }
            }
            recentlyUploadedAtMs[tileKey] = SystemClock.elapsedRealtime()
            ShantuVulkanNative.nativeUploadDemTile(nativeHandle, z, x, y, size, floats)
            if (uploadedDemCount.incrementAndGet() <= 5L) {
                Log.i(TAG, "Uploaded Float32 DEM tile z=$z x=$x y=$y (local=${fabdemPx != null || repairPx != null})")
            }
        } finally {
            repairBmp?.recycle()
            fabdemBmp?.recycle()
            fallbackBmp?.recycle()
        }
    }

    private fun loadAssetDemBitmap(path: String): Bitmap? = runCatching {
        appContext.assets.open(path).use { BitmapFactory.decodeStream(it) }
    }.getOrNull()?.let { bmp ->
        if (bmp.width == 256 && bmp.height == 256) bmp else { bmp.recycle(); null }
    }

    private fun loadRepairDemIndex(): Set<String> = runCatching {
        val json = appContext.assets.open("terrain/repairs-v1/coverage.json").bufferedReader().use { it.readText() }
        val root = JSONObject(json)
        buildSet {
            val zooms = root.keys()
            while (zooms.hasNext()) {
                val zoom = zooms.next()
                val rows = root.getJSONArray(zoom)
                for (i in 0 until rows.length()) add("$zoom/${rows.getString(i)}")
            }
        }
    }.getOrDefault(emptySet())

    private fun loadFabdemBounds(): Map<Int, IntArray> = runCatching {
        val json = appContext.assets.open("native/ground-coverage.json").bufferedReader().use { it.readText() }
        val root = JSONObject(json)
        buildMap {
            val keys = root.keys()
            while (keys.hasNext()) {
                val key = keys.next()
                val arr = root.getJSONArray(key)
                if (arr.length() == 4) put(key.toInt(), IntArray(4) { arr.getInt(it) })
            }
        }
    }.getOrDefault(emptyMap())

    private suspend fun fetchRasterBitmap(
        isLabel: Boolean, z: Int, x: Int, y: Int, shouldFetch: (() -> Boolean)? = null,
    ): Bitmap? {
        val custom = customSource
        if (custom != null) {
            val layerIdx = if (isLabel) 1 else 0
            val layer = custom.layers.getOrNull(layerIdx)
            if (layer != null) {
                if (z !in layer.outputMinZoom..layer.outputMaxZoom) return null
                val datum = custom.datum
                if (datum == NativeRasterDatum.WGS84 && !layer.subdivide) {
                    val url = runCatching { custom.tileUrl(layerIdx, x, y, z) }.getOrNull() ?: return null
                    val identity = TileRequestIdentity(custom.id, "l$layerIdx", z, x, y, "vk", custom.tileRequestSemanticRevision(layerIdx).orEmpty())
                    val bytes = fastHttp.fetchBytes(url, identity = identity, shouldFetch = shouldFetch) ?: return null
                    return decodeArgbBitmap(bytes)
                }
                return fetchWarpedOrSubdividedBitmap(custom, layerIdx, datum, z, x, y)
            } else if (!isLabel) {
                return null
            }
            // For 1-layer custom sources (e.g. user's "增强" source), fall through to Tianditu cia place-name labels!
        }

        if (!isLabel && builtinSourceId == "sentinel-detail") {
            if (z > 14) return null
            val url = "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2025_3857/default/GoogleMapsCompatible/$z/$y/$x.jpg"
            val bytes = fastHttp.fetchBytes(
                url,
                identity = TileRequestIdentity("sentinel-eox", "base", z, x, y, "s2", ""),
                shouldFetch = shouldFetch,
            ) ?: return null
            return decodeArgbBitmap(bytes)
        }

        if (tiandituKey.isBlank()) return null
        val tdtLayer = if (isLabel) {
            when (builtinSourceId) {
                "tianditu-vector" -> "cva"
                "tianditu-terrain" -> "cta"
                else -> "cia"
            }
        } else {
            when (builtinSourceId) {
                "tianditu-vector" -> "vec"
                "tianditu-terrain" -> "ter"
                else -> "img"
            }
        }
        if (z !in 1..18) return null
        if (builtinDatum == NativeRasterDatum.WGS84) {
            val url = tiandituTileUrl(tdtLayer, x, y, z, tiandituKey)
            val bytes = fastHttp.fetchBytes(
                url,
                identity = TileRequestIdentity("tianditu", tdtLayer, z, x, y, "wgs84", "tdt"),
                shouldFetch = shouldFetch,
            ) ?: return null
            return decodeArgbBitmap(bytes)
        }
        // Warp Tianditu if user explicitly overrode datum (parallel 2x2 fetch)
        val plan = NativeRasterProjection.plan(z, x, y, 256, builtinDatum)
        val worldTiles = 1 shl z
        val gridTiles = coroutineScope {
            val jobs = ArrayList<kotlinx.coroutines.Deferred<Triple<Int, Int, Bitmap?>>>(plan.width * plan.height)
            for (r in 0 until plan.height) for (c in 0 until plan.width) {
                val tx = Math.floorMod(plan.left + c, worldTiles)
                val ty = (plan.top + r).coerceIn(0, worldTiles - 1)
                jobs.add(async {
                    val url = tiandituTileUrl(tdtLayer, tx, ty, z, tiandituKey)
                    val bytes = fastHttp.fetchBytes(url, identity = TileRequestIdentity("tianditu", tdtLayer, z, tx, ty, "wgs84", "tdt"))
                    Triple(c, r, bytes?.let { BitmapFactory.decodeByteArray(it, 0, it.size) })
                })
            }
            jobs.awaitAll()
        }
        if (gridTiles.any { it.third == null }) {
            for (t in gridTiles) t.third?.recycle()
            return null
        }
        val mosaic = Bitmap.createBitmap(plan.width * 256, plan.height * 256, Bitmap.Config.ARGB_8888)
        try {
            val canvas = Canvas(mosaic)
            for ((c, r, tileBmp) in gridTiles) {
                val bmp = tileBmp ?: continue
                try { canvas.drawBitmap(bmp, (c * 256).toFloat(), (r * 256).toFloat(), null) }
                finally { bmp.recycle() }
            }
            return NativeRasterProjection.resample(plan, mosaic)
        } finally {
            mosaic.recycle()
        }
    }

    private suspend fun fetchWarpedOrSubdividedBitmap(
        source: NativeMapSource,
        layerIdx: Int,
        datum: NativeRasterDatum,
        z: Int, x: Int, y: Int,
    ): Bitmap? {
        val layer = source.layers[layerIdx]
        val outSize = layer.outputTileSize
        suspend fun fetchSingle(lx: Int, ly: Int): Bitmap? {
            val req = NativeRasterSourceTileKey.requestKey(layer, z, lx, ly) ?: return null
            val url = runCatching { source.tileUrl(layerIdx, req.x, req.y, req.z) }.getOrNull() ?: return null
            val identity = TileRequestIdentity(source.id, "l$layerIdx", req.z, req.x, req.y, "vk", source.tileRequestSemanticRevision(layerIdx).orEmpty())
            val bytes = fastHttp.fetchBytes(url, identity = identity) ?: return null
            val raw = decodeArgbBitmap(bytes) ?: return null
            return if (layer.subdivide) {
                try { NativeRasterProjection.cropSubdivided(raw, lx, ly, outSize) } finally { raw.recycle() }
            } else raw
        }

        if (datum == NativeRasterDatum.WGS84) return fetchSingle(x, y)

        val plan = NativeRasterProjection.plan(z, x, y, outSize, datum)
        val worldTiles = 1 shl z
        // Parallelize 2x2 GCJ02/BD09 mosaic sub-tile fetches (3-4x faster than sequential loop!)
        val gridTiles = coroutineScope {
            val jobs = ArrayList<kotlinx.coroutines.Deferred<Triple<Int, Int, Bitmap?>>>(plan.width * plan.height)
            for (r in 0 until plan.height) {
                for (c in 0 until plan.width) {
                    val lx = Math.floorMod(plan.left + c, worldTiles)
                    val ly = (plan.top + r).coerceIn(0, worldTiles - 1)
                    jobs.add(async { Triple(c, r, fetchSingle(lx, ly)) })
                }
            }
            jobs.awaitAll()
        }
        if (gridTiles.any { it.third == null }) {
            for (t in gridTiles) t.third?.recycle()
            return null
        }
        val mosaic = Bitmap.createBitmap(plan.width * outSize, plan.height * outSize, Bitmap.Config.ARGB_8888)
        try {
            val canvas = Canvas(mosaic)
            for ((c, r, fetched) in gridTiles) {
                val bmp = fetched ?: continue
                try {
                    val norm = if (bmp.width != outSize || bmp.height != outSize) {
                        Bitmap.createScaledBitmap(bmp, outSize, outSize, true)
                    } else bmp
                    try { canvas.drawBitmap(norm, (c * outSize).toFloat(), (r * outSize).toFloat(), null) }
                    finally { if (norm !== bmp) norm.recycle() }
                } finally { bmp.recycle() }
            }
            return NativeRasterProjection.resample(plan, mosaic)
        } finally {
            mosaic.recycle()
        }
    }

    private fun loadBundledOverviewBitmap(z: Int, x: Int, y: Int): Bitmap? = runCatching {
        val opts = BitmapFactory.Options().apply { inScaled = false; inPreferredConfig = Bitmap.Config.ARGB_8888 }
        appContext.assets.open("basemaps/satellite-overview-v1/$z/$x/$y.jpg").use { BitmapFactory.decodeStream(it, null, opts) }
    }.getOrNull()

    private fun startCelestialUpdater() {
        scope.launch {
            while (isActive && !disposed) {
                syncCelestialVectors()
                delay(30_000L)
            }
        }
    }

    private fun syncCelestialVectors() {
        if (disposed || nativeHandle == 0L) return
        val now = System.currentTimeMillis()
        val (sunLat, sunLon) = ClearDaySkyPalette.subsolarLatLon(now)
        val (moonLat, moonLon) = ClearDaySkyPalette.sublunarLatLon(now)
        val sLat = Math.toRadians(sunLat); val sLon = Math.toRadians(sunLon)
        val mLat = Math.toRadians(moonLat); val mLon = Math.toRadians(moonLon)
        ShantuVulkanNative.nativeSetCelestial(
            nativeHandle,
            (cos(sLat) * cos(sLon)).toFloat(), (cos(sLat) * sin(sLon)).toFloat(), sin(sLat).toFloat(),
            (cos(mLat) * cos(mLon)).toFloat(), (cos(mLat) * sin(mLon)).toFloat(), sin(mLat).toFloat(),
        )
    }

    // ===== Neo Obsidian Marker & GPS Sprite Bitmaps =====

    private fun ensureSpriteUploaded(texKey: Long, bmp: Bitmap) {
        if (uploadedSprites.add(texKey) && nativeHandle != 0L) {
            ShantuVulkanNative.nativeUploadSprite(nativeHandle, texKey, bmp.width, bmp.height, bitmapToRgbaBytes(bmp))
        }
    }

    private fun selectionGroundBitmap(ring: Boolean): Bitmap {
        val image = Bitmap.createBitmap(if (ring) 192 else 96, if (ring) 96 else 192, Bitmap.Config.ARGB_8888)
        Canvas(image).apply {
            scale(3f, 3f)
            val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.WHITE }
            if (ring) {
                val oval = RectF(6f, 5f, 58f, 27f)
                paint.alpha = 68
                drawOval(oval, paint)
                paint.style = Paint.Style.STROKE
                paint.strokeWidth = 2.6f
                paint.alpha = 235
                drawOval(oval, paint)
            } else {
                paint.strokeWidth = 2.8f
                drawLine(16f, 29f, 16f, 61f, paint)
                drawCircle(16f, 59f, 4.5f, paint)
            }
        }
        return image
    }

    private fun buildPhotoPinBitmap(): Bitmap {
        val d = cssScale.toFloat()
        val s = (34f * d).toInt().coerceAtLeast(32)
        val bmp = Bitmap.createBitmap(s, s, Bitmap.Config.ARGB_8888)
        val c = Canvas(bmp)
        val r = s * 0.36f
        val cx = s * 0.5f; val cy = s * 0.42f
        c.drawCircle(cx, cy, r, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.argb(235, 22, 28, 36) })
        c.drawCircle(cx, cy, r, Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeWidth = 2f * d; color = Color.rgb(248, 200, 96) })
        c.drawCircle(cx, cy, r * 0.42f, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.rgb(248, 200, 96) })
        return bmp
    }

    private fun buildGpsPositionBitmap(directional: Boolean): Bitmap {
        val d = cssScale.toFloat()
        val s = (38f * d).toInt().coerceAtLeast(36)
        val bmp = Bitmap.createBitmap(s, s, Bitmap.Config.ARGB_8888)
        val c = Canvas(bmp)
        val cx = s * 0.5f; val cy = s * 0.5f
        c.drawCircle(cx, cy, s * 0.44f, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.argb(64, 56, 178, 255) })
        val fill = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.rgb(42, 168, 255) }
        val outline = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeWidth = 2f * d; color = Color.WHITE }
        if (!directional) {
            c.drawCircle(cx, cy, s * 0.22f, fill)
            c.drawCircle(cx, cy, s * 0.22f, outline)
            return bmp
        }
        val path = Path().apply {
            moveTo(cx, s * 0.14f)
            lineTo(s * 0.78f, s * 0.80f)
            lineTo(cx, s * 0.64f)
            lineTo(s * 0.22f, s * 0.80f)
            close()
        }
        c.drawPath(path, fill)
        c.drawPath(path, outline)
        return bmp
    }

    private fun decodeArgbBitmap(bytes: ByteArray): Bitmap? {
        val opts = BitmapFactory.Options().apply {
            inScaled = false
            inPreferredConfig = Bitmap.Config.ARGB_8888
        }
        return BitmapFactory.decodeByteArray(bytes, 0, bytes.size, opts)
    }

    private fun bitmapToRgbaBytes(bitmap: Bitmap): ByteArray {
        val argb = if (bitmap.config == Bitmap.Config.ARGB_8888) bitmap else bitmap.copy(Bitmap.Config.ARGB_8888, false)
        return try {
            val buf = ByteBuffer.allocate(argb.width * argb.height * 4)
            argb.copyPixelsToBuffer(buf)
            buf.array()
        } finally {
            if (argb !== bitmap) argb.recycle()
        }
    }

    fun dispose() {
        if (disposed) return
        disposed = true
        mainHandler.removeCallbacks(framePollRunnable)
        scope.cancel()
        val h = nativeHandle
        nativeHandle = 0L
        if (h != 0L) ShantuVulkanNative.nativeDestroy(h)
        fastHttp.clearMemory()
        networkLease.close()
    }

    companion object {
        // Share the same 22 raster workers and the existing HTTP semaphore.
        // Roads and names are both on the transparent label layer.
        private const val OVERVIEW = 3
        private const val IMAGE_WORKERS = 16
        private const val DEM_WORKERS = 4
        private const val LABEL_WORKERS = 6
        private const val TAG = "ShantuVulkanController"

        fun tryCreate(context: Context, tiandituKey: String, onStatus: (String) -> Unit): ShantuVulkanController? {
            if (!ShantuVulkanNative.libraryLoaded) return null
            val handle = runCatching { ShantuVulkanNative.nativeCreate() }.getOrElse {
                Log.w(TAG, "Vulkan init threw exception, falling back to WorldWind: ${it.message}")
                0L
            }
            if (handle == 0L) {
                Log.w(TAG, "Vulkan unavailable on this device, falling back to WorldWind")
                return null
            }
            return ShantuVulkanController(context, tiandituKey, onStatus, handle)
        }
    }
}

/** A poll may be capped. Reject stale work only when the entire queue was visible. */
internal class VulkanWantedTileSnapshot {
    class Batch(size: Int, maxCount: Int) {
        private val keys = if (size < maxCount) HashSet<String>(size) else null
        fun add(key: String) { keys?.add(key) }
        fun wants(key: String) = keys?.contains(key) ?: true
    }

    @Volatile private var latest: Batch? = null
    // Publish only after collecting the complete poll, including active requests.
    fun publish(batch: Batch) { latest = batch }
    fun wants(key: String) = latest?.wants(key) ?: true
}
