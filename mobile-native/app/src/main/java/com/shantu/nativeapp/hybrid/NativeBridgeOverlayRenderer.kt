package com.shantu.nativeapp.hybrid

import android.graphics.Bitmap
import android.graphics.BlurMaskFilter
import android.graphics.Canvas
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Shader
import earth.worldwind.WorldWindow
import earth.worldwind.geom.AltitudeMode
import earth.worldwind.geom.Angle.Companion.degrees
import earth.worldwind.geom.Position
import earth.worldwind.geom.Offset
import earth.worldwind.layer.RenderableLayer
import earth.worldwind.render.Color
import earth.worldwind.render.Renderable
import earth.worldwind.render.Font
import earth.worldwind.render.image.ImageSource
import earth.worldwind.shape.Path
import earth.worldwind.shape.PathType
import earth.worldwind.shape.Polygon
import earth.worldwind.shape.Placemark
import earth.worldwind.shape.PlacemarkAttributes
import earth.worldwind.shape.OrientationMode
import earth.worldwind.shape.ShapeAttributes
import org.json.JSONArray
import org.json.JSONObject

/** Draws geometry from the original React feature factories, without reimplementing route semantics. */
class NativeBridgeOverlayRenderer(
    private val window: WorldWindow,
    private val suppressShareTrackPaths: Boolean = false,
) : AutoCloseable {
    private data class RouteStroke(
        val path: Path,
        val baseWidthPixels: Float,
        val baseWidthCss: Double,
        val baseColor: String,
        val baseOpacity: Double,
        val role: String,
        val dash: JSONArray?,
        var dashFactor: Int? = null,
    )

    @Volatile private var cssScale = window.context.resources.displayMetrics.density.toDouble()
    private var currentZoom = 0.0
    private var routeWidthScale = 1.0
    private var routeOpacityScale = 1.0
    val layer = RenderableLayer("React track and navigation geometry")
    private val groups = linkedMapOf<String, List<Renderable>>()
    private val routeStrokes = linkedMapOf<String, List<RouteStroke>>()
    private val fingerprints = linkedMapOf<String, String>()
    private val minZooms = linkedMapOf<String, Double>()
    private val routePointImages = mutableMapOf<String, ImageSource>()
    private val routePointImageSize = 32
    private val trackNodeImages = linkedMapOf<String, ImageSource>()
    private val trackNodeImageSize = 64
    private val selectionRing = ImageSource.fromBitmap(NativeTrackNodeBitmap.collectionRing())
    private val arrow = ImageSource.fromBitmap(buildChevronBitmap(stacked = false))
    private val leadArrow = ImageSource.fromBitmap(buildChevronBitmap(stacked = true))

    private data class LineStyle(
        val widthCss: Double,
        val color: String,
        val opacity: Double,
        val dash: JSONArray?,
        val useGlow: Boolean,
    )

    private fun resolveLineStyle(role: String, properties: JSONObject): LineStyle {
        val cssWidth = properties.optDouble("width", 2.0)
        val rawColor = properties.optString("color", "#d0f76b")
        val rawOpacity = properties.optDouble("opacity", 1.0).takeIf { it.isFinite() }?.coerceIn(0.0, 1.0) ?: 1.0
        val traveled = properties.optString("navigationState") == "traveled"
        return when {
            role == "ribbon" -> LineStyle(
                widthCss = maxOf(cssWidth * 4.8, 22.0),
                color = "#f5b83d",
                opacity = minOf(rawOpacity, 0.98),
                dash = null,
                useGlow = true,
            )
            role == "routePath" && !traveled -> LineStyle(
                widthCss = maxOf(cssWidth * 3.8, 16.0),
                color = rawColor,
                opacity = minOf(rawOpacity, 0.98),
                dash = null,
                useGlow = true,
            )
            role == "routeAccess" -> LineStyle(
                widthCss = maxOf(cssWidth * 2.5, 11.0),
                color = if (traveled) rawColor else "#ffcb65",
                opacity = if (traveled) minOf(rawOpacity, 0.78) else rawOpacity * 0.78,
                dash = null,
                useGlow = true,
            )
            else -> LineStyle(
                widthCss = cssWidth,
                color = rawColor,
                opacity = rawOpacity,
                dash = properties.optJSONArray("dash")?.let { JSONArray(it.toString()) },
                useGlow = false,
            )
        }
    }

    fun sync(geometry: JSONObject) {
        val next = linkedSetOf<String>()
        for (group in listOf("routes", "tracks", "guidance", "cad", "transient")) {
            val features = geometry.optJSONObject(group)?.optJSONArray("features") ?: JSONArray()
            require(features.length() <= 150_000) { "地图要素超过原生渲染容量" }
            for (index in 0 until features.length()) {
                val feature = features.optJSONObject(index) ?: continue
                val id = "$group:$index"
                next += id
                val fingerprint = "${feature}|cssScale=$cssScale"
                if (fingerprints[id] == fingerprint) continue
                groups.remove(id)?.forEach(layer::removeRenderable)
                routeStrokes.remove(id)
                val role = feature.optJSONObject("properties")?.optString("role")
                val rendered = if (suppressShareTrackPaths && role in setOf("track", "shareTrackHalo")) emptyList() else build(feature)
                groups[id] = rendered
                fingerprints[id] = fingerprint
                val minZoom = feature.optJSONObject("properties")?.optDouble("minZoom", 0.0) ?: 0.0
                minZooms[id] = minZoom
                rendered.forEach { it.isEnabled = currentZoom >= minZoom }
                if (NativeOverlayStyle.scalesRouteAppearance(role.orEmpty())) {
                    val properties = feature.optJSONObject("properties") ?: JSONObject()
                    val style = resolveLineStyle(role.orEmpty(), properties)
                    routeStrokes[id] = rendered.filterIsInstance<Path>().map { path ->
                        RouteStroke(path, path.attributes.outlineWidth, style.widthCss, style.color, style.opacity, role.orEmpty(), style.dash)
                    }
                    applyRouteAppearance(routeWidthScale, routeOpacityScale, routeStrokes[id].orEmpty())
                }
                rendered.forEach(layer::addRenderable)
            }
        }
        (groups.keys - next).forEach { id ->
            groups.remove(id)?.forEach(layer::removeRenderable); fingerprints.remove(id); minZooms.remove(id); routeStrokes.remove(id)
        }
        window.requestRedraw()
    }

    fun setZoom(zoom: Double) {
        currentZoom = zoom
        groups.forEach { (id, renderables) -> renderables.forEach { it.isEnabled = zoom >= (minZooms[id] ?: 0.0) } }
        val nextWidthScale = NativeOverlayStyle.routeWidthScale(zoom)
        val nextOpacityScale = NativeOverlayStyle.routeOpacityScale(zoom)
        if (kotlin.math.abs(nextWidthScale - routeWidthScale) > 0.0001 ||
            kotlin.math.abs(nextOpacityScale - routeOpacityScale) > 0.0001) {
            routeWidthScale = nextWidthScale
            routeOpacityScale = nextOpacityScale
            routeStrokes.values.forEach { applyRouteAppearance(nextWidthScale, nextOpacityScale, it) }
        }
    }

    private fun applyRouteAppearance(widthScale: Double, opacityScale: Double, strokes: List<RouteStroke>) {
        strokes.forEach { stroke ->
            stroke.path.attributes.outlineWidth = stroke.baseWidthPixels * widthScale.toFloat()
            stroke.path.attributes.outlineColor = NativeOverlayStyle.color(stroke.baseColor,
                NativeOverlayStyle.routeStrokeOpacity(stroke.baseOpacity, opacityScale, stroke.role))
            stroke.dash?.let { dash ->
                NativeOverlayStyle.dashStyle(dash, stroke.baseWidthCss * widthScale, cssScale)?.let {
                    if (stroke.dashFactor != it.factor) {
                        stroke.path.attributes.outlineImageSource = ImageSource.fromLineStipple(it.factor, it.pattern)
                        stroke.dashFactor = it.factor
                    }
                }
            }
        }
    }

    /** Physical native pixels per React CSS pixel; call before sync after viewport scaling changes. */
    fun setCssScale(scale: Double) {
        if (!scale.isFinite() || scale <= 0.0 || kotlin.math.abs(scale - cssScale) < 0.0001) return
        cssScale = scale.coerceIn(0.1, 10.0)
    }

    private fun build(feature: JSONObject): List<Renderable> {
        val geometry = feature.optJSONObject("geometry") ?: return emptyList()
        val properties = feature.optJSONObject("properties") ?: JSONObject()
        val coordinates = geometry.optJSONArray("coordinates") ?: return emptyList()
        val role = properties.optString("role")
        val traveled = properties.optString("navigationState") == "traveled"
        if (role in skippedGlowSubRoles) return emptyList()
        if (role == "routeOutline" && !traveled) return emptyList()
        val color = NativeOverlayStyle.color(properties.optString("color", "#d0f76b"), properties.optDouble("opacity", 1.0))
        val delegate = properties.optJSONObject("nativePick")?.let { "shantu-bridge:$it" }
        val label = properties.optString("label").takeIf { it.isNotBlank() && it != "null" }
        val result = mutableListOf<Renderable>()
        fun point(value: JSONArray, text: String? = label) {
            val position = position(value) ?: return
            val isTrackNode = role == "trackNode"
            val selected = isTrackNode && properties.optBoolean("selected")
            val boxSelected = isTrackNode && properties.optBoolean("boxSelected")
            val active = isTrackNode && properties.optBoolean("active")
            val nodeCssSize = NativeOverlayStyle.emphasizedPointCssSize(
                properties.optDouble("pointSize", 8.0), selected, active,
            )
            val routePointPresentation = NativeOverlayStyle.routePointPresentation(cssScale, routePointImageSize)
            val placemark = Placemark(position, PlacemarkAttributes().apply {
                imageScale = when {
                    role == "collectionHighlight" -> NativeOverlayStyle.imageScaleForCssSize(34.0, cssScale, 64)
                    role == "routePoint" -> routePointPresentation.imageScale
                    isTrackNode -> NativeOverlayStyle.imageScaleForCssSize(nodeCssSize, cssScale, trackNodeImageSize)
                    properties.optBoolean("arrow") -> NativeOverlayStyle.imageScaleForCssSize(
                        properties.optDouble("pointSize", 16.0), cssScale, CHEVRON_BITMAP_SIZE,
                    )
                    else -> properties.optDouble("pointSize", 8.0)
                }
                if (role == "routePoint") {
                    imageSource = routePointImage(properties.optString("color", "#e34f4f"))
                    imageColor = Color(1f, 1f, 1f, 1f)
                    labelAttributes.font = Font(routePointPresentation.labelSizePixels)
                    labelAttributes.scale = 1.0
                    labelAttributes.textColor = NativeOverlayStyle.color(properties.optString("labelColor", "#ffffff"), 1.0)
                    labelAttributes.outlineColor = NativeOverlayStyle.color(properties.optString("labelHaloColor", "#14392e"), 1.0)
                    labelAttributes.outlineWidth = routePointPresentation.haloWidthPixels
                    labelAttributes.textOffset = Offset.topCenter()
                } else if (role == "collectionHighlight") {
                    imageSource = selectionRing; imageColor = Color(1f, 1f, 1f, 1f)
                    imageOffset = Offset.center()
                } else if (isTrackNode) {
                    imageSource = trackNodeImage(properties.optString("color", "#d0f76b"), selected, active, boxSelected)
                    imageColor = Color(1f, 1f, 1f, 1f)
                } else {
                    if (properties.optBoolean("arrow")) imageSource = if (role == "lead") leadArrow else arrow
                    imageColor = color
                }
                if (isTrackNode) imageOffset = Offset.center()
                isDrawLeader = false
                // Editing handles are controls attached to terrain. Do not let the terrain
                // depth buffer erase them when the clamped placemark and DEM surface differ
                // by a fraction of a rendered depth step.
                isDepthTest = !isTrackNode && role != "collectionHighlight"
            }, text ?: "").apply {
                altitudeMode = AltitudeMode.CLAMP_TO_GROUND; isAlwaysOnTop = false
                if (role == "routePoint") isEyeDistanceScaling = false
                pickDelegate = delegate
                if (properties.optBoolean("arrow")) { imageRotation = properties.optDouble("rotation", 0.0).degrees; imageRotationReference = OrientationMode.RELATIVE_TO_GLOBE }
            }
            result += placemark
        }
        fun line(values: JSONArray) {
            val positions = (0 until values.length()).mapNotNull { position(values.optJSONArray(it) ?: return@mapNotNull null) }
            if (positions.size < 2) return
            val smooth = role in smoothCornerRoles
            val pathPositions = if (smooth) smoothCornerPositions(positions) else positions
            if (role != "note") {
                val style = resolveLineStyle(role, properties)
                val attrs = ShapeAttributes().apply {
                    isDrawInterior = false; isDrawOutline = true; isDepthTest = true
                    outlineColor = NativeOverlayStyle.color(style.color, style.opacity)
                    outlineWidth = NativeOverlayStyle.widthInPixels(style.widthCss, cssScale)
                    style.dash?.let { NativeOverlayStyle.dashStyle(it, style.widthCss, cssScale) }?.let { dash ->
                        outlineImageSource = ImageSource.fromLineStipple(dash.factor, dash.pattern)
                    }
                }
                val path = if (style.useGlow) NativeGlowPath(pathPositions, attrs) else Path(pathPositions, attrs)
                result += path.apply {
                    altitudeMode = AltitudeMode.CLAMP_TO_GROUND
                    pickDelegate = delegate
                    isFollowTerrain = true
                    if (smooth) pathType = PathType.LINEAR
                }
            }
            if (label != null) point(values.getJSONArray(values.length() / 2))
        }
        when (geometry.optString("type")) {
            "LineString" -> line(coordinates)
            "MultiLineString" -> for (i in 0 until coordinates.length()) coordinates.optJSONArray(i)?.let(::line)
            "Point" -> point(coordinates)
            "MultiPoint" -> for (i in 0 until coordinates.length()) coordinates.optJSONArray(i)?.let { point(it) }
            "Polygon" -> {
                val ring = coordinates.optJSONArray(0) ?: JSONArray()
                val positions = (0 until ring.length()).mapNotNull { position(ring.optJSONArray(it) ?: return@mapNotNull null) }
                if (positions.size >= 3) result += Polygon(positions, ShapeAttributes().apply {
                    isDrawInterior = true; isDrawOutline = true; isDepthTest = true; outlineColor = color
                    interiorColor = NativeOverlayStyle.color(properties.optString("color", "#e3bd54"), properties.optDouble("fillOpacity", 0.12))
                    outlineWidth = NativeOverlayStyle.widthInPixels(properties.optDouble("width", 1.5), cssScale)
                }).apply {
                    for (ringIndex in 1 until coordinates.length()) {
                        val hole=coordinates.optJSONArray(ringIndex) ?: continue
                        val holePoints=(0 until hole.length()).mapNotNull { position(hole.optJSONArray(it) ?: return@mapNotNull null) }
                        if(holePoints.size>=3)addBoundary(holePoints)
                    }
                    altitudeMode = AltitudeMode.CLAMP_TO_GROUND; pickDelegate = delegate
                }
            }
        }
        return result
    }

    private fun routePointImage(color: String): ImageSource = routePointImages.getOrPut(color) {
        ImageSource.fromBitmap(Bitmap.createBitmap(routePointImageSize, routePointImageSize, Bitmap.Config.ARGB_8888).also { bitmap ->
            val canvas = Canvas(bitmap)
            val paint = Paint(Paint.ANTI_ALIAS_FLAG)
            paint.color = runCatching { android.graphics.Color.parseColor(color) }.getOrDefault(android.graphics.Color.RED)
            canvas.drawCircle(routePointImageSize / 2f, routePointImageSize / 2f, 10f, paint)
            paint.color = android.graphics.Color.WHITE; paint.style = Paint.Style.STROKE; paint.strokeWidth = 2f
            canvas.drawCircle(routePointImageSize / 2f, routePointImageSize / 2f, 10f, paint)
        })
    }

    private fun trackNodeImage(color: String, selected: Boolean, active: Boolean, boxSelected: Boolean): ImageSource {
        val key = "$color|selected=$selected|active=$active|boxSelected=$boxSelected"
        trackNodeImages[key]?.let { return it }
        val source = ImageSource.fromBitmap(NativeTrackNodeBitmap.create(color, selected, active, boxSelected))
        trackNodeImages[key] = source
        while (trackNodeImages.size > 128) trackNodeImages.remove(trackNodeImages.keys.first())
        return source
    }

    fun clear() { layer.clearRenderables(); groups.clear(); routeStrokes.clear(); fingerprints.clear(); minZooms.clear(); routePointImages.clear(); trackNodeImages.clear(); window.requestRedraw() }
    override fun close() { clear() }
    private fun position(value: JSONArray): Position? {
        val lon = value.optDouble(0, Double.NaN); val lat = value.optDouble(1, Double.NaN)
        if (!lon.isFinite() || !lat.isFinite() || lat !in -90.0..90.0) return null
        return Position(lat.degrees, lon.degrees, 0.0)
    }

    companion object {
        private const val CHEVRON_BITMAP_SIZE = 96

        private val skippedGlowSubRoles = setOf(
            "ribbonGlow", "ribbonOutline", "ribbonCore", "routeGlow",
        )

        private val smoothCornerRoles = setOf(
            "routePath", "routeOutline", "routeGlow", "routeAccess",
            "ribbon", "ribbonGlow", "ribbonOutline", "ribbonCore",
            "track", "trackHalo", "selectedEdge", "guidance",
            "shareTrack", "shareTrackHalo", "previewRoute", "cacheRoute",
        )

        /** Rounds polyline corners with quadratic Bezier fillets in local metric coordinates. */
        internal fun smoothCornerPositions(
            positions: List<Position>,
            maxTrimMeters: Double = 12.0,
            arcSteps: Int = 5,
        ): List<Position> {
            if (positions.size < 3 || maxTrimMeters <= 0.0 || arcSteps < 1) return positions
            val result = ArrayList<Position>(positions.size + (positions.size - 2) * arcSteps)
            result += positions.first()
            val metersPerDegLat = 111_320.0
            for (index in 1 until positions.lastIndex) {
                val p0 = positions[index - 1]
                val p1 = positions[index]
                val p2 = positions[index + 1]
                val lat1 = p1.latitude.inDegrees
                val lon1 = p1.longitude.inDegrees
                val cosLat = kotlin.math.cos(Math.toRadians(lat1)).coerceAtLeast(1e-4)
                val metersPerDegLon = metersPerDegLat * cosLat
                val ax = (((p0.longitude.inDegrees - lon1 + 540.0) % 360.0) - 180.0) * metersPerDegLon
                val ay = (p0.latitude.inDegrees - lat1) * metersPerDegLat
                val bx = (((p2.longitude.inDegrees - lon1 + 540.0) % 360.0) - 180.0) * metersPerDegLon
                val by = (p2.latitude.inDegrees - lat1) * metersPerDegLat
                val lenA = kotlin.math.hypot(ax, ay)
                val lenB = kotlin.math.hypot(bx, by)
                if (lenA < 1.0 || lenB < 1.0) {
                    result += p1
                    continue
                }
                val uAx = ax / lenA
                val uAy = ay / lenA
                val uBx = bx / lenB
                val uBy = by / lenB
                val cosTheta = uAx * uBx + uAy * uBy
                if (!cosTheta.isFinite() || cosTheta < -0.992) {
                    result += p1
                    continue
                }
                val trim = minOf(lenA * 0.28, lenB * 0.28, maxTrimMeters)
                val q0x = uAx * trim
                val q0y = uAy * trim
                val q2x = uBx * trim
                val q2y = uBy * trim
                for (step in 0..arcSteps) {
                    val t = step.toDouble() / arcSteps
                    val omt = 1.0 - t
                    val mx = omt * omt * q0x + t * t * q2x
                    val my = omt * omt * q0y + t * t * q2y
                    val lat = (lat1 + my / metersPerDegLat).coerceIn(-90.0, 90.0)
                    val lon = lon1 + mx / metersPerDegLon
                    result += Position(lat.degrees, lon.degrees, p1.altitude)
                }
            }
            result += positions.last()
            return result
        }

        private fun buildChevronBitmap(stacked: Boolean): Bitmap {
            val bitmap = Bitmap.createBitmap(CHEVRON_BITMAP_SIZE, CHEVRON_BITMAP_SIZE, Bitmap.Config.ARGB_8888)
            val canvas = Canvas(bitmap)
            val waves = if (stacked) {
                listOf(
                    Triple(
                        curvedChevronPath(apexY = 40f, tipY = 73f, innerApexY = 60f, wingHalfWidth = 28f),
                        40f to 76.5f,
                        0.72f,
                    ),
                    Triple(
                        curvedChevronPath(apexY = 13f, tipY = 46f, innerApexY = 33f, wingHalfWidth = 28f),
                        13f to 49.5f,
                        1.0f,
                    ),
                )
            } else {
                listOf(
                    Triple(
                        curvedChevronPath(apexY = 16.5f, tipY = 65f, innerApexY = 44f, wingHalfWidth = 29f),
                        16.5f to 68.5f,
                        1.0f,
                    ),
                )
            }
            val outerAura = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.FILL
                maskFilter = BlurMaskFilter(11f, BlurMaskFilter.Blur.NORMAL)
            }
            val innerBloom = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.FILL
                maskFilter = BlurMaskFilter(4.5f, BlurMaskFilter.Blur.NORMAL)
            }
            val coreFill = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.FILL
            }
            for ((path, verticalRange, alphaScale) in waves) {
                outerAura.color = android.graphics.Color.argb((125 * alphaScale).toInt(), 0xf5, 0xb8, 0x3d)
                innerBloom.color = android.graphics.Color.argb((195 * alphaScale).toInt(), 0xff, 0xe4, 0x8c)
                coreFill.shader = LinearGradient(
                    0f,
                    verticalRange.first,
                    0f,
                    verticalRange.second,
                    android.graphics.Color.argb((0xf2 * alphaScale).toInt(), 0xff, 0xfd, 0xf5),
                    android.graphics.Color.argb((0x88 * alphaScale).toInt(), 0xff, 0xe7, 0xa8),
                    Shader.TileMode.CLAMP,
                )
                canvas.drawPath(path, outerAura)
                canvas.drawPath(path, innerBloom)
                canvas.drawPath(path, coreFill)
            }
            return bitmap
        }

        private fun curvedChevronPath(
            apexY: Float,
            tipY: Float,
            innerApexY: Float,
            wingHalfWidth: Float,
        ) = android.graphics.Path().apply {
            val cx = CHEVRON_BITMAP_SIZE / 2f
            val noseY = apexY + 3.5f
            val tipSpread = wingHalfWidth - 5.5f
            val tipTailY = tipY + 3.5f
            val wingCtrlX = wingHalfWidth * 0.62f
            val wingCtrlY = apexY + (tipY - apexY) * 0.44f
            val innerCtrlX = wingHalfWidth * 0.45f
            val innerCtrlY = innerApexY + (tipTailY - innerApexY) * 0.34f
            moveTo(cx - 2.6f, noseY)
            quadTo(cx, apexY - 1.0f, cx + 2.6f, noseY)
            quadTo(cx + wingCtrlX, wingCtrlY, cx + wingHalfWidth, tipY)
            quadTo(cx + wingHalfWidth + 1.5f, tipTailY + 0.5f, cx + tipSpread, tipTailY)
            quadTo(cx + innerCtrlX, innerCtrlY, cx + 2.4f, innerApexY + 1.5f)
            quadTo(cx, innerApexY - 0.5f, cx - 2.4f, innerApexY + 1.5f)
            quadTo(cx - innerCtrlX, innerCtrlY, cx - tipSpread, tipTailY)
            quadTo(cx - wingHalfWidth - 1.5f, tipTailY + 0.5f, cx - wingHalfWidth, tipY)
            quadTo(cx - wingCtrlX, wingCtrlY, cx - 2.6f, noseY)
            close()
        }
    }
}
