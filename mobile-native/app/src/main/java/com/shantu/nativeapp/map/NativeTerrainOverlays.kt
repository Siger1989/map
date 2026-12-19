package com.shantu.nativeapp.map

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import earth.worldwind.layer.mercator.MercatorTileFactory
import earth.worldwind.layer.mercator.MercatorTiledImageLayer
import earth.worldwind.layer.mercator.MercatorTiledSurfaceImage
import earth.worldwind.render.Renderable
import earth.worldwind.render.image.ImageSource
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.hypot
import kotlin.math.pow
import kotlin.math.roundToInt
import java.util.LinkedHashMap

private val OUTDOOR_BLACK_TILE_SOURCE: ImageSource by lazy {
    val size = NativeTerrainOverlays.TILE_SIZE
    val pixels = NativeTerrainOverlayMath.outdoorBlackPixels(size)
    ImageSource.fromBitmap(Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888).apply {
        setPixels(pixels, 0, size, 0, 0, size, size)
    })
}

internal data class NativeTerrainOverlayOptions(
    val contoursEnabled: Boolean,
    val elevationColorsEnabled: Boolean,
    val contourIntervalMeters: Int = 30,
    val elevationColorsOpacity: Double = 1.0,
    val outdoorContours: Boolean = false,
) {
    init {
        require(contourIntervalMeters in NativeTerrainOverlayMath.INTERVALS) { "等高线间隔仅支持30、50、100或200米" }
        require(elevationColorsOpacity.isFinite() && elevationColorsOpacity in 0.0..1.0) { "海拔着色透明度无效" }
    }
}

internal data class NativeContourSegment(
    val x1: Float,
    val y1: Float,
    val x2: Float,
    val y2: Float,
    val elevationMeters: Int,
)

internal data class NativeContourLabel(
    val x: Float,
    val y: Float,
    val elevationMeters: Int,
    val rotationDegrees: Float = 0f,
    val pathIndex: Int = -1,
    val distanceAlongPath: Double = Double.NaN,
)
internal data class NativeContourPath(val elevationMeters: Int, val points: List<Pair<Float, Float>>)

/** CPU-side DEM overlay renderer. Missing DEM values remain transparent and break contour cells. */
internal object NativeTerrainOverlayMath {
    val INTERVALS = setOf(30, 50, 100, 200)
    const val ELEVATION_FILL_STEP_METERS = 25
    private const val MAX_LEVEL_CANDIDATES = 2_000_000
    private val anchors = listOf(
        -500 to rgb(0x07, 0x50, 0x43),
        0 to rgb(0x13, 0x7b, 0x63),
        500 to rgb(0x47, 0xba, 0x42),
        1_000 to rgb(0xb5, 0xdd, 0x2a),
        1_500 to rgb(0xff, 0xe0, 0x2e),
        2_000 to rgb(0xff, 0xa3, 0x26),
        2_500 to rgb(0xec, 0x59, 0x1e),
        3_000 to rgb(0xd5, 0x20, 0x42),
        3_500 to rgb(0xab, 0x28, 0x6e),
        4_000 to rgb(0x7b, 0x45, 0xa1),
        4_500 to rgb(0x4b, 0x57, 0xb1),
        5_000 to rgb(0x87, 0x94, 0xd3),
        6_000 to rgb(0xf4, 0xf6, 0xff),
        9_000 to rgb(0xaf, 0xc5, 0xdb),
    )

    private val naturalAnchors = listOf(
        -500 to rgb(0x1f, 0x3b, 0x40),
        0 to rgb(0x2e, 0x51, 0x4a),
        400 to rgb(0x45, 0x68, 0x52),
        900 to rgb(0x62, 0x7c, 0x5c),
        1_500 to rgb(0x82, 0x8b, 0x67),
        2_200 to rgb(0x9c, 0x92, 0x72),
        3_000 to rgb(0xa6, 0x8d, 0x74),
        3_800 to rgb(0x96, 0x8a, 0x82),
        4_500 to rgb(0xa9, 0xb1, 0xb8),
        5_300 to rgb(0xd8, 0xe0, 0xe8),
        6_200 to rgb(0xee, 0xf3, 0xf8),
        9_000 to rgb(0xff, 0xff, 0xff),
    )

    fun contourMinimumZoom(interval: Int): Int {
        require(interval in INTERVALS)
        return when (interval) { 30 -> 11; 50 -> 10; 100 -> 9; else -> 8 }
    }

    fun elevationColor(heightMeters: Double, interval: Int): Int {
        require(heightMeters.isFinite() && interval in INTERVALS)
        val band = floor(heightMeters / interval) * interval
        return paletteColor(band, anchors)
    }

    /** Fixed absolute-altitude fill bands stay stable when contour spacing changes with zoom. */
    fun elevationFillColor(heightMeters: Double): Int {
        require(heightMeters.isFinite())
        val band = floor(heightMeters / ELEVATION_FILL_STEP_METERS) * ELEVATION_FILL_STEP_METERS
        return paletteColor(band, anchors)
    }

    /** Muted Swiss/alpine natural relief color for continuous elevation fills. */
    fun naturalElevationFillColor(heightMeters: Double): Int {
        require(heightMeters.isFinite())
        return paletteColor(heightMeters, naturalAnchors)
    }

    /** Chooses pure black or white against the fill RGB using WCAG relative luminance. */
    fun contrastContourColor(heightMeters: Double): Int {
        val color = elevationFillColor(heightMeters)
        fun linear(channel: Int): Double {
            val value = channel / 255.0
            return if (value <= 0.04045) value / 12.92 else ((value + 0.055) / 1.055).pow(2.4)
        }
        val luminance = 0.2126 * linear(Color.red(color)) + 0.7152 * linear(Color.green(color)) + 0.0722 * linear(Color.blue(color))
        val blackContrast = (luminance + 0.05) / 0.05
        val whiteContrast = 1.05 / (luminance + 0.05)
        return if (whiteContrast >= blackContrast) Color.WHITE else Color.BLACK
    }

    private fun paletteColor(band: Double, stops: List<Pair<Int, Int>> = anchors): Int {
        val next = stops.indexOfFirst { it.first > band }
        if (next == 0) return stops.first().second
        if (next < 0) return stops.last().second
        val (low, from) = stops[next - 1]
        val (high, to) = stops[next]
        val t = ((band - low) / (high - low)).coerceIn(0.0, 1.0)
        val red = mix(Color.red(from), Color.red(to), t)
        val green = mix(Color.green(from), Color.green(to), t)
        val blue = mix(Color.blue(from), Color.blue(to), t)
        return Color.rgb(red, green, blue)
    }

    /** Marching squares over one bounded tile; cells touching nodata are deliberately omitted. */
    fun contourSegments(
        values: DoubleArray,
        size: Int,
        interval: Int,
        ensureActive: () -> Unit = {},
    ): List<NativeContourSegment> {
        require(size >= 2 && values.size == size * size && interval in INTERVALS)
        val segments = ArrayList<NativeContourSegment>()
        var candidates = 0
        for (y in 0 until size - 1) {
            ensureActive()
            for (x in 0 until size - 1) {
                val v0 = values[y * size + x]
                val v1 = values[y * size + x + 1]
                val v2 = values[(y + 1) * size + x + 1]
                val v3 = values[(y + 1) * size + x]
                if (!v0.isFinite() || !v1.isFinite() || !v2.isFinite() || !v3.isFinite()) continue
                val minimum = minOf(v0, v1, v2, v3)
                val maximum = maxOf(v0, v1, v2, v3)
                var level = ceil(minimum / interval) * interval
                val last = floor(maximum / interval) * interval
                while (level <= last) {
                    if (++candidates > MAX_LEVEL_CANDIDATES) throw IllegalArgumentException("地形等高线瓦片计算超出单瓦片预算")
                    val t0 = edgeIntersectionOrNaN(v0, v1, level)
                    val t1 = edgeIntersectionOrNaN(v1, v2, level)
                    val t2 = edgeIntersectionOrNaN(v3, v2, level)
                    val t3 = edgeIntersectionOrNaN(v0, v3, level)
                    var count = 0
                    var ax = 0f; var ay = 0f; var bx = 0f; var by = 0f
                    if (!t0.isNaN()) {
                        ax = x + t0; ay = y.toFloat()
                        count = 1
                    }
                    if (!t1.isNaN()) {
                        val px = x + 1f; val py = y + t1
                        if (count == 0) { ax = px; ay = py } else { bx = px; by = py }
                        count++
                    }
                    if (!t2.isNaN()) {
                        val px = x + t2; val py = y + 1f
                        if (count == 0) { ax = px; ay = py } else if (count == 1) { bx = px; by = py }
                        count++
                    }
                    if (!t3.isNaN()) {
                        val px = x.toFloat(); val py = y + t3
                        if (count == 1) { bx = px; by = py }
                        count++
                    }
                    if (count == 2) {
                        if (ax != bx || ay != by) {
                            NativeContourGeometryBudget.ensureSegmentCapacity(segments.size)
                            segments += NativeContourSegment(ax, ay, bx, by, level.toInt())
                        }
                    } else if (count == 4) {
                        // Bilinear asymptotic decider. The arithmetic center average is not enough for
                        // asymmetric saddles; Q selects which diagonal phase reaches the saddle.
                        val e0x = x + t0; val e0y = y.toFloat()
                        val e1x = x + 1f; val e1y = y + t1
                        val e2x = x + t2; val e2y = y + 1f
                        val e3x = x.toFloat(); val e3y = y + t3
                        val cornerZeroHigh = v0 >= level
                        val f0 = v0 - level
                        val f1 = v1 - level
                        val f2 = v2 - level
                        val f3 = v3 - level
                        val determinant = f0 * f2 - f1 * f3
                        val centerHigh = when {
                            determinant == 0.0 -> true // deterministic tie, matching the legacy high-center rule
                            cornerZeroHigh -> determinant > 0.0
                            else -> determinant < 0.0
                        }
                        val sameDiag = centerHigh == cornerZeroHigh
                        val p0ToX = if (sameDiag) e1x else e3x
                        val p0ToY = if (sameDiag) e1y else e3y
                        val p1FromX = if (sameDiag) e2x else e1x
                        val p1FromY = if (sameDiag) e2y else e1y
                        val p1ToX = if (sameDiag) e3x else e2x
                        val p1ToY = if (sameDiag) e3y else e2y
                        val add0 = e0x != p0ToX || e0y != p0ToY
                        val add1 = p1FromX != p1ToX || p1FromY != p1ToY
                        val additionCount = (if (add0) 1 else 0) + (if (add1) 1 else 0)
                        NativeContourGeometryBudget.ensureSegmentCapacity(segments.size, additionCount)
                        val levelInt = level.toInt()
                        if (add0) segments += NativeContourSegment(e0x, e0y, p0ToX, p0ToY, levelInt)
                        if (add1) segments += NativeContourSegment(p1FromX, p1FromY, p1ToX, p1ToY, levelInt)
                    }
                    level += interval
                }
            }
        }
        return segments
    }

    /** Joins adjacent cell fragments and places sparse labels along actual major contour paths. */
    fun contourLabels(
        segments: List<NativeContourSegment>,
        interval: Int,
        spacingPixels: Float = 210f,
        ensureActive: () -> Unit = {},
    ): List<NativeContourLabel> {
        require(interval in INTERVALS && spacingPixels.isFinite() && spacingPixels > 0f)
        return contourLabelsForPaths(contourPaths(segments, ensureActive), interval, spacingPixels, ensureActive)
    }

    fun contourLabelsForPaths(
        paths: List<NativeContourPath>,
        interval: Int,
        spacingPixels: Float,
        ensureActive: () -> Unit = {},
    ): List<NativeContourLabel> {
        require(interval in INTERVALS && spacingPixels.isFinite() && spacingPixels > 0f)
        val labels = mutableListOf<NativeContourLabel>()
        for (contour in paths) {
            ensureActive()
            if (!isMajor(contour.elevationMeters, interval)) continue
            val path = contour.points
            val cumulative = DoubleArray(path.size)
            for (index in 1 until path.size) {
                if ((index and 255) == 0) ensureActive()
                cumulative[index] = cumulative[index - 1] + kotlin.math.hypot(
                    (path[index].first - path[index - 1].first).toDouble(),
                    (path[index].second - path[index - 1].second).toDouble(),
                )
            }
            val length = cumulative.lastOrNull() ?: 0.0
            var distance = spacingPixels * 0.5
            while (distance < length - 18.0) {
                ensureActive()
                val index = cumulative.indexOfFirst { it >= distance }.coerceAtLeast(1)
                val fraction = ((distance - cumulative[index - 1]) / (cumulative[index] - cumulative[index - 1]).coerceAtLeast(1e-9)).toFloat()
                val dx = path[index].first - path[index - 1].first
                val dy = path[index].second - path[index - 1].second
                var rotation = 90f - Math.toDegrees(kotlin.math.atan2(dx.toDouble(), -dy.toDouble())).toFloat()
                if (rotation > 90f) rotation -= 180f else if (rotation < -90f) rotation += 180f
                labels += NativeContourLabel(
                    path[index - 1].first + dx * fraction,
                    path[index - 1].second + dy * fraction,
                    contour.elevationMeters,
                    rotation,
                )
                distance += spacingPixels
            }
        }
        return labels
    }

    /** One label per sufficiently long major path; its curve is projected by the SDK each frame. */
    fun contourMidpointLabels(
        paths: List<NativeContourPath>,
        interval: Int,
        ensureActive: () -> Unit = {},
    ): List<NativeContourLabel> {
        require(interval in INTERVALS)
        val labels = ArrayList<NativeContourLabel>()
        paths.forEachIndexed { pathIndex, contour ->
            ensureActive()
            if (!isMajor(contour.elevationMeters, interval) || contour.points.size < 2) return@forEachIndexed
            val cumulative = DoubleArray(contour.points.size)
            for (i in 1 until contour.points.size) {
                if ((i and 255) == 0) ensureActive()
                cumulative[i] = cumulative[i - 1] + hypot(
                    (contour.points[i].first - contour.points[i - 1].first).toDouble(),
                    (contour.points[i].second - contour.points[i - 1].second).toDouble(),
                )
            }
            val length = cumulative.last()
            if (length < 84.0) return@forEachIndexed
            val distance = length * 0.5
            val index = cumulative.indexOfFirst { it >= distance }.coerceAtLeast(1)
            val a = contour.points[index - 1]
            val b = contour.points[index]
            val fraction = ((distance - cumulative[index - 1]) / (cumulative[index] - cumulative[index - 1]).coerceAtLeast(1e-9)).toFloat()
            labels += NativeContourLabel(
                a.first + (b.first - a.first) * fraction,
                a.second + (b.second - a.second) * fraction,
                contour.elevationMeters,
                pathIndex = pathIndex,
                distanceAlongPath = distance,
            )
        }
        return labels
    }

    /** Stitches marching-squares fragments once per contour elevation before path construction. */
    fun contourPaths(
        segments: List<NativeContourSegment>,
        ensureActive: () -> Unit = {},
    ): List<NativeContourPath> {
        val grouped = LinkedHashMap<Int, MutableList<NativeContourSegment>>()
        segments.forEachIndexed { index, segment ->
            if ((index and 255) == 0) ensureActive()
            grouped.getOrPut(segment.elevationMeters) { mutableListOf() } += segment
        }
        val paths = ArrayList<NativeContourPath>()
        grouped.forEach { (elevation, lines) ->
            ensureActive()
            stitchLevel(lines, ensureActive).forEach { points ->
                ensureActive()
                paths += NativeContourPath(elevation, points)
            }
        }
        return paths
    }

    fun renderElevationColors(values: DoubleArray, size: Int, opacity: Double = 1.0): Bitmap {
        require(size > 0 && values.size == size * size && opacity.isFinite() && opacity in 0.0..1.0)
        val pixels = IntArray(values.size) { index ->
            val elevation = values[index]
            if (!elevation.isFinite() || opacity <= 0.0) Color.TRANSPARENT
            else {
                val color = elevationFillColor(elevation)
                Color.argb((255.0 * opacity).toInt(), Color.red(color), Color.green(color), Color.blue(color))
            }
        }
        return Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888).apply { setPixels(pixels, 0, size, 0, 0, size, size) }
    }

    fun outdoorBlackPixels(size: Int): IntArray {
        require(size > 0)
        return IntArray(size * size) { Color.BLACK }
    }

    fun renderContours(values: DoubleArray, size: Int, interval: Int): Bitmap {
        val segments = contourSegments(values, size, interval)
        val bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        val line = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeCap = Paint.Cap.ROUND
            strokeJoin = Paint.Join.ROUND
        }
        segments.forEach { segment ->
            val contourColor = elevationColor(segment.elevationMeters.toDouble(), interval)
            line.color = Color.argb(204, Color.red(contourColor), Color.green(contourColor), Color.blue(contourColor))
            line.strokeWidth = if (isMajor(segment.elevationMeters, interval)) 2f else 1f
            canvas.drawLine(segment.x1, segment.y1, segment.x2, segment.y2, line)
        }
        val halo = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeJoin = Paint.Join.ROUND
            textSize = 11f
            strokeWidth = 2.8f
            color = Color.rgb(0x1a, 0x30, 0x34)
        }
        val text = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.FILL
            textSize = 11f
            color = Color.rgb(0xff, 0xf1, 0xc9)
        }
        contourLabels(segments, interval).forEach { labelPoint ->
            val label = "${labelPoint.elevationMeters} m"
            val left = labelPoint.x - text.measureText(label) * 0.5f
            canvas.drawText(label, left, labelPoint.y, halo)
            canvas.drawText(label, left, labelPoint.y, text)
        }
        return bitmap
    }

    private fun stitchLevel(
        lines: List<NativeContourSegment>,
        ensureActive: () -> Unit = {},
    ): List<List<Pair<Float, Float>>> {
        fun coordinateBits(value: Float) = java.lang.Float.floatToRawIntBits(if (value == 0f) 0f else value)
        fun key(x: Float, y: Float): Long =
            (coordinateBits(x).toLong() shl 32) or (coordinateBits(y).toLong() and 0xffffffffL)
        val capacity = (lines.size * 2).coerceAtLeast(16)
        val edgeFirst = HashMap<Long, Int>(capacity)
        val edgeSecond = HashMap<Long, Int>(capacity)
        val edgeOverflow = HashMap<Long, MutableList<Int>>()
        fun addEdge(point: Long, index: Int) {
            if (edgeFirst.putIfAbsent(point, index) == null) return
            if (edgeSecond.putIfAbsent(point, index) == null) return
            edgeOverflow.getOrPut(point) { mutableListOf() }.add(index)
        }
        lines.forEachIndexed { index, line ->
            if ((index and 255) == 0) ensureActive()
            addEdge(key(line.x1, line.y1), index)
            addEdge(key(line.x2, line.y2), index)
        }
        val used = BooleanArray(lines.size)
        val paths = mutableListOf<List<Pair<Float, Float>>>()
        fun nextUnusedEdge(point: Long): Int {
            val first = edgeFirst[point] ?: return -1
            if (!used[first]) return first
            val second = edgeSecond[point] ?: return -1
            if (!used[second]) return second
            val extra = edgeOverflow[point] ?: return -1
            for (i in 0 until extra.size) {
                val candidate = extra[i]
                if (!used[candidate]) return candidate
            }
            return -1
        }
        fun trace(start: Long, initial: Int) {
            val points = mutableListOf<Pair<Float, Float>>()
            var point = start
            var edge = initial
            var traversed = 0
            while (edge >= 0 && !used[edge]) {
                if ((traversed++ and 255) == 0) ensureActive()
                used[edge] = true
                val line = lines[edge]
                val a = key(line.x1, line.y1)
                if (points.isEmpty()) points += if (point == a) line.x1 to line.y1 else line.x2 to line.y2
                val nextX: Float
                val nextY: Float
                if (point == a) {
                    nextX = line.x2; nextY = line.y2
                } else {
                    nextX = line.x1; nextY = line.y1
                }
                points += nextX to nextY
                point = key(nextX, nextY)
                edge = nextUnusedEdge(point)
            }
            if (points.size > 1) paths += points
        }
        for ((point, firstEdge) in edgeFirst) {
            val secondEdge = edgeSecond[point]
            if (secondEdge == null) {
                if (!used[firstEdge]) trace(point, firstEdge)
            } else if (edgeOverflow.isNotEmpty()) {
                val extra = edgeOverflow[point]
                if (extra != null) {
                    if (!used[firstEdge]) trace(point, firstEdge)
                    if (!used[secondEdge]) trace(point, secondEdge)
                    for (i in 0 until extra.size) {
                        val candidate = extra[i]
                        if (!used[candidate]) trace(point, candidate)
                    }
                }
            }
        }
        for (index in lines.indices) {
            if (!used[index]) trace(key(lines[index].x1, lines[index].y1), index)
        }
        return paths
    }

    private fun isMajor(elevation: Int, interval: Int) = Math.floorMod(elevation / interval, 5) == 0

    private fun edgeIntersectionOrNaN(a: Double, b: Double, level: Double): Float {
        val crosses = (a < level && b >= level) || (b < level && a >= level)
        if (!crosses || a == b) return Float.NaN
        return ((level - a) / (b - a)).toFloat().coerceIn(0f, 1f)
    }

    private fun mix(a: Int, b: Int, t: Double) = (a * (1.0 - t) + b * t).roundToInt().coerceIn(0, 255)
    private fun rgb(red: Int, green: Int, blue: Int) = Color.rgb(red, green, blue)
}

/** Resolve explicit contour spacing or the zoom-adaptive native auto mode. */
internal object NativeContourIntervalPolicy {
    fun resolve(value: Any?, zoom: Double): Int {
        val text = value?.toString()?.lowercase()
        val explicit = (value as? Number)?.toInt()?.takeIf { it in NativeTerrainOverlayMath.INTERVALS } ?: when (text) {
            "30" -> 30
            "50" -> 50
            "100" -> 100
            "200" -> 200
            else -> null
        }
        if (explicit != null) return explicit
        if (text != "auto") return 30
        return when {
            !zoom.isFinite() -> 200
            zoom >= 11.0 -> 30
            zoom >= 10.0 -> 50
            zoom >= 9.0 -> 100
            else -> 200
        }
    }
}

/**
 * Produces true overlays from the same DEM source as the WorldWind terrain coverage. The terrain
 * source owns all networking, fallbacks and disk caching; this class only renders bounded 256px
 * surface tiles from its sampled elevations.
 */
internal class NativeTerrainOverlays(private val coverage: NativeTerrariumCoverage) {
    private data class TileKey(val z: Int, val x: Int, val y: Int)
    private val sampledTiles = object : LinkedHashMap<TileKey, DoubleArray>(64, 0.75f, true) {
        override fun removeEldestEntry(eldest: MutableMap.MutableEntry<TileKey, DoubleArray>?): Boolean = size > 40
    }
    private val contourLayers = mutableListOf<NativeContourLayerRenderable>()
    private var uiZoom = Double.NaN
    private var cssScale = 1f
    private var priorityFocus: TileScreenPoint? = null
    @Volatile private var closed = false
    private val stableSampleFunction: suspend (z: Int, x: Int, y: Int) -> DoubleArray? = ::sampleTile

    fun setViewportStyle(zoom: Double, scale: Float, focus: TileScreenPoint?): Boolean {
        if (!zoom.isFinite() || !scale.isFinite() || scale <= 0f) return false
        uiZoom = zoom
        cssScale = scale
        priorityFocus = focus
        var changed = false
        contourLayers.forEach {
            changed = it.setViewportStyle(zoom, scale) || changed
            changed = it.setPriorityFocus(focus) || changed
        }
        return changed
    }

    private suspend fun sampleTile(z: Int, x: Int, y: Int): DoubleArray? {
        if (closed) return null
        val key = TileKey(z, x, y)
        synchronized(sampledTiles) { sampledTiles[key]?.let { return it } }
        val values = coverage.sampleMercatorTile(z, x, y, TILE_SIZE) ?: return null
        if (closed) return null
        synchronized(sampledTiles) { sampledTiles[key] = values }
        return values
    }

    fun close() {
        closed = true
        contourLayers.forEach { it.close() }
        contourLayers.clear()
        synchronized(sampledTiles) { sampledTiles.clear() }
    }

    fun renderables(options: NativeTerrainOverlayOptions): List<Renderable> = buildList {
        if (options.outdoorContours) {
            add(createOutdoorBlackSurface())
            val layer = NativeContourLayer(
                intervalMeters = options.contourIntervalMeters,
                minimumZoom = NativeTerrainOverlayMath.contourMinimumZoom(options.contourIntervalMeters),
                elevationFillEnabled = false,
                loadSamples = stableSampleFunction,
                outdoorContoursEnabled = true,
            )
            NativeContourLayerRenderable(layer).also {
                it.setViewportStyle(uiZoom, cssScale)
                it.setPriorityFocus(priorityFocus)
                contourLayers += it
                add(it)
            }
            return@buildList
        }
        if (options.elevationColorsEnabled && options.elevationColorsOpacity > 0.0) {
            add(createSurfaceImage(options.elevationColorsOpacity))
        }
        if (options.contoursEnabled) {
            val layer = NativeContourLayer(
                options.contourIntervalMeters,
                NativeTerrainOverlayMath.contourMinimumZoom(options.contourIntervalMeters),
                options.elevationColorsEnabled && options.elevationColorsOpacity > 0.0,
                loadSamples = stableSampleFunction,
            )
            NativeContourLayerRenderable(layer).also {
                it.setViewportStyle(uiZoom, cssScale)
                it.setPriorityFocus(priorityFocus)
                contourLayers += it
                add(it)
            }
        }
    }

    private fun createSurfaceImage(opacity: Double): MercatorTiledSurfaceImage {
        val factory = object : MercatorTileFactory {
            override val contentType = "Shantu terrain elevation colors ${NativeTerrainOverlayMath.ELEVATION_FILL_STEP_METERS}m $opacity"
            override fun getImageSource(x: Int, y: Int, z: Int): ImageSource = ImageSource.fromImageFactory(
                TerrainOverlayImageFactory(stableSampleFunction, "elevation-colors", opacity, x, y, z),
            )
        }
        return MercatorTiledImageLayer.buildTiledSurfaceImage(
            factory, true, tileSize = TILE_SIZE, maxZoom = 13, minZoom = 0,
        ).apply { detailControl = 1.0 }
    }

    private fun createOutdoorBlackSurface(): MercatorTiledSurfaceImage {
        val factory = object : MercatorTileFactory {
            override val contentType = "Shantu outdoor opaque black terrain surface"
            override fun getImageSource(x: Int, y: Int, z: Int): ImageSource = OUTDOOR_BLACK_TILE_SOURCE
        }
        return MercatorTiledImageLayer.buildTiledSurfaceImage(
            factory, false, maxZoom = 13, minZoom = 0, tileSize = TILE_SIZE,
        ).apply { detailControl = 1.0 }
    }

    companion object {
        const val TILE_SIZE = 256
        const val ATTRIBUTION = "成都局部 FABDEM V1-2（Hawker / Neal，CC BY-NC-SA 4.0）；其余区域使用 Mapzen / SRTM Terrarium 回退。FABDEM 仅覆盖其真实范围。"
    }
}

internal data class TerrainOverlayImageFactory(
    private val sample: suspend (z: Int, x: Int, y: Int) -> DoubleArray?,
    private val style: String,
    private val opacity: Double,
    private val x: Int,
    private val y: Int,
    private val z: Int,
) : ImageSource.NetworkBoundImageFactory {
    override suspend fun createCachedBitmap(): Bitmap? = null

    override suspend fun createBitmap(): Bitmap? {
        if (style != "elevation-colors") return null
        val samples = sample(z, x, y) ?: return null
        return NativeTerrainOverlayMath.renderElevationColors(samples, NativeTerrainOverlays.TILE_SIZE, opacity)
    }
}
