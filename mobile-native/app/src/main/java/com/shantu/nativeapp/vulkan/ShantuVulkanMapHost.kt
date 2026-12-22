package com.shantu.nativeapp.vulkan

import android.animation.Animator
import android.animation.AnimatorListenerAdapter
import android.animation.ValueAnimator
import android.content.Context
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.Rect
import android.graphics.RectF
import com.shantu.nativeapp.hybrid.NativeMapHandoff
import com.shantu.nativeapp.hybrid.NativeReactMapHost
import com.shantu.nativeapp.hybrid.NativeCollectionViewport
import com.shantu.nativeapp.hybrid.NativeCameraOffsetPolicy
import com.shantu.nativeapp.hybrid.NativeBridgeCameraOrigin
import com.shantu.nativeapp.map.NativeBrowserCacheFallback
import com.shantu.nativeapp.map.NativeTileNetworkPool
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.util.Base64
import android.view.MotionEvent
import android.view.PixelCopy
import android.view.SurfaceView
import android.view.View
import android.view.ViewConfiguration
import android.view.animation.LinearInterpolator
import android.widget.FrameLayout
import com.shantu.nativeapp.hybrid.NativeBridgeFollowCamera
import com.shantu.nativeapp.hybrid.NativeMapHostBridge
import com.shantu.nativeapp.hybrid.NativeReactAssetStore
import com.shantu.nativeapp.map.NativeCameraSnapshot
import com.shantu.nativeapp.map.NativeCartographySelection
import com.shantu.nativeapp.map.NativeCartographySettings
import com.shantu.nativeapp.map.NativeHeadingSource
import com.shantu.nativeapp.map.NativeMapQuality
import com.shantu.nativeapp.map.NativeMapSource
import com.shantu.nativeapp.map.NativeMapSourceCatalog
import com.shantu.nativeapp.map.NativeOfflineDisplayPolicy
import com.shantu.nativeapp.map.NativeOfflineDisplayPolicyState
import com.shantu.nativeapp.map.NativePositionFix
import com.shantu.nativeapp.map.NativePositionState
import com.shantu.nativeapp.map.NativeRasterDatum
import com.shantu.nativeapp.map.NativeRasterDatumOverride
import com.shantu.nativeapp.map.NativeRasterZoomPolicy
import com.shantu.nativeapp.map.probeNativeMapSource
import com.shantu.nativeapp.map.tiandituTileUrl
import com.shantu.nativeapp.navigation.NativeCoordinate
import com.shantu.nativeapp.navigation.NativeRouteViewport
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.util.UUID
import java.util.concurrent.atomic.AtomicLong
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.ln
import kotlin.math.pow
import kotlin.math.tan

/**
 * Drop-in Vulkan host for Shantu's unchanged React/TypeScript Hybrid UI.
 * Implements the exact ShantuNativeMap JSON protocol so the entire React UI, frosted glass backdrop,
 * 39 private sources, Tianditu, routes, markers, search, favorites, and dual-map comparison work
 * with zero UI edits.
 */
class ShantuVulkanMapHost(
    context: Context,
    private val root: FrameLayout,
    private val emit: (String) -> Unit,
    private val trustedForeground: () -> Boolean,
    private val globalCommand: (String, JSONObject) -> Boolean = { _, _ -> false },
) : NativeMapHostBridge {

    private val appContext = context.applicationContext
    private val main = Handler(Looper.getMainLooper())
    private val maps = linkedMapOf<String, MapEntry>()
    private val assets = NativeReactAssetStore(appContext)
    private val privateConfig: JSONObject by lazy { readPrivateConfig() }
    private val hostScope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)

    @Volatile private var sessionId: String? = null
    @Volatile private var hostResumed = false
    private var closed = false
    private var specialtyHost: NativeReactMapHost? = null
    private var browserCache: NativeBrowserCacheFallback? = null
    @Volatile private var cacheMapId: String? = null

    private fun neo(): NativeReactMapHost = specialtyHost ?: NativeReactMapHost(
        appContext, root, emit, trustedForeground,
    ).also {
        it.joinSession(checkNotNull(sessionId), assets)
        if (hostResumed) it.onHostResume()
        specialtyHost = it
    }

    private data class MapEntry(
        val id: String,
        val controller: ShantuVulkanController,
        val container: FrameLayout,
        val ownerToken: String?,
        val ownerGeneration: Long,
        var viewport: JSONObject? = null,
        var pendingCamera: JSONObject? = null,
        var renderRevision: Long = Long.MIN_VALUE,
        var renderState: JSONObject = JSONObject(),
        var cameraRevision: Long = 0L,
        var cameraOrigin: NativeBridgeCameraOrigin = NativeBridgeCameraOrigin(),
        var renderFrameSequence: Long = 0L,
        val frameSequence: AtomicLong = AtomicLong(0L),
        var cameraAnimator: ValueAnimator? = null,
        var lastCameraEmitAt: Long = 0L,
        var lastTouchEmitAt: Long = 0L,
        var lastInteractionAt: Long = 0L,
        var settledFrameTask: Runnable? = null,
        var touchDown: Pair<Float, Float>? = null,
        var touchDownTime: Long = 0L,
        var gestureSequence: Long = 0L,
        var capturedGestureId: Long? = null,
        var drawingTwoFingerNav: Boolean = false,
        val geometryPicks: MutableMap<String, String> = hashMapOf(),
        val areaIds: MutableSet<String> = linkedSetOf(),
        var disposed: Boolean = false,
    )

    override fun handleMessage(rawJson: String) {
        if (rawJson.length > MAX_MESSAGE_CHARS) {
            postError(null, null, "message_too_large", "地图请求超出大小限制")
            return
        }
        val request = runCatching { JSONObject(rawJson) }.getOrElse {
            postError(null, null, "invalid_json", "地图请求格式无效")
            return
        }
        if (Looper.myLooper() == Looper.getMainLooper()) dispatch(request) else main.post { dispatch(request) }
    }

    override fun onHostResume() = onMain {
        if (!closed) {
            hostResumed = true
            specialtyHost?.onHostResume()
            maps.values.forEach { it.controller.onResume() }
        }
    }

    override fun onHostPause() = onMain {
        hostResumed = false
        specialtyHost?.onHostPause()
        maps.values.forEach { it.controller.onPause() }
    }

    override fun invalidateSession() = onMain {
        clearAllMaps()
        sessionId = null
    }

    override fun mapTarget(mapId: String): View? =
        if (Looper.myLooper() == Looper.getMainLooper()) maps[mapId]?.controller?.view ?: specialtyHost?.mapTarget(mapId) else null

    override fun mapFrameSequence(mapId: String): Long? =
        if (Looper.myLooper() == Looper.getMainLooper()) maps[mapId]?.frameSequence?.get() ?: specialtyHost?.mapFrameSequence(mapId) else null

    override fun inspectMapDiagnostics(): JSONObject {
        val arr = JSONArray()
        maps.values.forEach { e ->
            val st = e.controller.statsSnapshot()
            arr.put(JSONObject()
                .put("mapId", e.id)
                .put("engine", "ShantuVulkan-1.1")
                .put("frames", st.getOrNull(0)?.toLong() ?: 0L)
                .put("lastFrameMs", st.getOrNull(1) ?: 0.0)
                .put("avgFps", st.getOrNull(2) ?: 0.0)
                .put("visibleTiles", st.getOrNull(3)?.toInt() ?: 0)
                .put("imageryCache", st.getOrNull(4)?.toInt() ?: 0)
                .put("demCache", st.getOrNull(5)?.toInt() ?: 0))
        }
        return JSONObject().put("engine", "vulkan").put("maps", arr)
    }

    override fun close() = onMain {
        if (closed) return@onMain
        closed = true
        hostScope.cancel()
        assets.close()
        clearAllMaps()
    }

    // ===== Protocol Dispatch =====

    private fun dispatch(request: JSONObject) {
        if (closed) return
        val command = request.optString("command")
        val requestId = request.optString("requestId").takeIf(String::isNotBlank)
        val mapId = request.optString("mapId").takeIf(String::isNotBlank)

        if (!trusted()) return
        if (request.optInt("version", -1) != VERSION) {
            postError(requestId, mapId, "unsupported_version", "地图协议版本不匹配")
            return
        }
        if (command == "hello") {
            clearAllMaps()
            sessionId = UUID.randomUUID().toString()
            browserCache = NativeBrowserCacheFallback(
                sessionId = { sessionId }, mapId = { cacheMapId },
                sendEvent = { id, name, value -> emitEvent(id, name, value) },
            )
            NativeTileNetworkPool.installBrowserCacheReader { packageId, url -> browserCache?.read(packageId, url) }
            val caps = JSONObject().apply {
                put("worldWindSurface", ready("ShantuVulkan 1.1 native renderer"))
                put("renderState", ready("Vulkan camera, raster/cartography settings, markers, routes, areas, photos"))
                put("camera", ready("Vulkan double-precision RTE camera"))
                put("projection", ready("Vulkan WGS84 ECEF matrices, project and ray-DEM unproject"))
                put("pick", ready("Vulkan ray-DEM unproject and marker picking"))
                put("elevation", ready("Vulkan float32 DEM sampler"))
                put("capture", if (Build.VERSION.SDK_INT >= 24) ready("PixelCopy Vulkan surface") else ready("unsupported"))
                put("routes", ready("Vulkan GPU radial-glow 3D polylines"))
                put("tracks", ready("Vulkan GPU terrain-draped tracks"))
                put("areas", ready("Vulkan GPU terrain-draped areas"))
                put("pinsAndModels", ready("Vulkan billboard markers"))
                put("photos", ready("Vulkan photo pins"))
                put("nativePhotoProjection", ready("Terrain-aware photo grouping"))
                put("satelliteImagery", ready("Vulkan tiled imagery + ancestor cross-fade"))
                put("offlineRegionBounds", ready("Vulkan projection frame bounds"))
                put("magnify", ready("PixelCopy Vulkan capture"))
                put("freeSectionSurface", ready("NativeSectionEngine and WorldWind surface"))
                put("surveySection", ready("NativeSurveySectionEngine"))
                put("roadSnapping", ready("WorldWind visible road geometry while editing"))
                put("riverSnapping", ready("WorldWind visible waterway geometry while editing"))
                put("mapStyleShare", ready("Native share renderer"))
                put("vulkan", ready("ShantuVulkan 1.1 C++17"))
            }
            send("result", mapId, requestId, JSONObject()
                .put("protocolVersion", VERSION)
                .put("capabilities", caps)
                .put("mapIds", JSONArray()))
            return
        }

        val currentSession = sessionId
        if (requestId == null) {
            postError(null, mapId, "request_id_required", "地图请求缺少 requestId")
            return
        }
        if (currentSession == null || request.optString("sessionId") != currentSession) {
            postError(requestId, mapId, "no_session", "地图会话尚未建立")
            return
        }
        val payload = request.optJSONObject("payload") ?: JSONObject()

        try {
            assets.command(command, payload)?.let {
                send("result", mapId, requestId, it)
                return
            }
        } catch (_: Throwable) {
            postError(requestId, mapId, "asset_transfer_failed", "离线地图同步未完成")
            return
        }

        if (runCatching { globalCommand(command, payload) }.getOrDefault(false)) {
            send("result", mapId, requestId, JSONObject().put("applied", true))
            return
        }

        try {
            val delegated = mapId != null && specialtyHost?.ownsMap(mapId) == true
            if (command == "cachedTileResponse") {
                val accepted = mapId != null && (maps.containsKey(mapId) || delegated) &&
                    browserCache?.acceptResponse(currentSession, mapId, payload) == true
                send("result", mapId, requestId, JSONObject().put("accepted", accepted))
                return
            }
            if (mapId != null && (delegated || maps.containsKey(mapId))) cacheMapId = mapId
            if (command == "renderState" || command == "setRenderState") {
                routeState(requireMapId(mapId), payload, requestId)
                return
            }
            if (delegated && command != "batch") {
                neo().acceptDelegated(request)
                if (command == "dispose" && cacheMapId == mapId && !neo().ownsMap(mapId))
                    cacheMapId = maps.keys.lastOrNull() ?: specialtyHost?.sharedMapId()
                return
            }
            when (command) {
                "create" -> createMap(requireMapId(mapId), payload, requestId)
                "dispose" -> disposeMap(requireMapId(mapId), payload, requestId)
                "mapViewport" -> setViewport(requireMapId(mapId), payload, requestId)
                "batch" -> applyBatch(requireMapId(mapId), payload, requestId)
                "camera", "applyCamera", "restoreCamera", "zoom", "north", "reset", "view",
                "fitRoute", "fitCollection", "focusPoint", "stop", "followPosition", "followNavigation",
                "previewNavigation", "focusPosition", "focusCenter", "setTerrainMode", "viewGesture",
                "panZoomGesture", "finishPanZoomGesture", "previewTrackNode", "previewRoute",
                "focusRouteGap", "clearRouteGap", "focusRouteIssue", "clearRouteIssue", "highlightOffline" -> {
                    val res = executeCameraCommand(requireEntry(requireMapId(mapId)), command, payload)
                    send("result", mapId, requestId, res)
                }
                "setMarkerSelection" -> {
                    val entry = requireEntry(requireMapId(mapId))
                    val selectedId = payload.optString("selectedId").takeIf { it.isNotBlank() && it != "null" }
                    entry.controller.setSelectedMarker(selectedId)
                    send("result", mapId, requestId, JSONObject().put("applied", true))
                }
                "probeMapSource" -> probeMapSource(requireEntry(requireMapId(mapId)), payload, requestId)
                "project" -> project(requireEntry(requireMapId(mapId)), payload, requestId)
                "unproject" -> unproject(requireEntry(requireMapId(mapId)), payload, requestId)
                "pick" -> pick(requireEntry(requireMapId(mapId)), payload, requestId)
                "getElevation" -> getElevation(requireEntry(requireMapId(mapId)), payload, requestId)
                "capture" -> capture(requireEntry(requireMapId(mapId)), payload, requestId)
                "gestureCapture" -> {
                    val entry = requireEntry(requireMapId(mapId))
                    val gestureId = payload.optLong("gestureId", -1L)
                    val enabled = payload.optBoolean("enabled")
                    if (enabled && gestureId > 0L && gestureId == entry.gestureSequence) {
                        entry.capturedGestureId = gestureId
                    } else if (!enabled && (entry.capturedGestureId == gestureId || gestureId <= 0L)) {
                        entry.capturedGestureId = null
                    }
                    send("result", mapId, requestId, JSONObject()
                        .put("applied", true)
                        .put("gestureId", gestureId)
                        .put("enabled", entry.capturedGestureId == gestureId))
                }
                "refreshSatellite" -> {
                    requireEntry(requireMapId(mapId)).controller.retrySatellite()
                    send("result", mapId, requestId, JSONObject().put("requested", true))
                }
                "renderShareMap" -> {
                    val entry = requireEntry(requireMapId(mapId))
                    neo().shareForVulkan(entry.id, payload, requestId)
                }
                "refreshGeology", "refreshSection" ->
                    send("result", mapId, requestId, JSONObject().put("requested", false).put("reason", "layer_disabled"))
                "cancel" -> neo().cancelRequest(payload, requestId, mapId)
                else -> send("result", mapId, requestId, JSONObject().put("applied", false))
            }
        } catch (e: IllegalArgumentException) {
            postError(requestId, mapId, "invalid_payload", e.message ?: "地图参数无效")
        } catch (_: Throwable) {
            postError(requestId, mapId, "operation_failed", "地图操作未完成")
        }
    }

    private fun routeState(id: String, state: JSONObject, requestId: String): Boolean {
        val revision = state.optLong("revision", -1)
        require(revision >= 0) { "地图状态版本无效" }
        val existing = maps[id]
        val delegated = specialtyHost?.takeIf { it.ownsMap(id) }
        val previousRevision = existing?.renderRevision ?: delegated?.sharedRevision(id)
            ?: throw IllegalArgumentException("地图尚未创建")
        if (revision <= previousRevision) {
            send("result", id, requestId, JSONObject().put("applied", false)
                .put("reason", "stale_revision").put("revision", previousRevision))
            return false
        }
        val needsNeo = VulkanSectionMode.requiresNeo(state)
        if (needsNeo && existing != null) {
            val handoff = NativeMapHandoff(existing.ownerToken, existing.ownerGeneration, existing.viewport,
                existing.pendingCamera, existing.renderState, existing.cameraRevision,
                existing.frameSequence.get(), existing.renderFrameSequence, existing.cameraOrigin, existing.controller.cameraSnapshot())
            neo().adoptMap(id, handoff, state, requestId)
            removeMapEntry(id, existing)
            android.util.Log.i("ShantuVulkanHost", "Specialty layers active: Neo")
        } else if (!needsNeo && delegated != null) {
            val handoff = delegated.handoff(id)
            try {
                createMap(id, handoff.owner(), requestId, transferring = true)
                val entry = requireEntry(id)
                entry.cameraRevision = handoff.cameraRevision
                entry.frameSequence.set(handoff.frames)
                entry.renderFrameSequence = handoff.sequence
                entry.cameraOrigin = handoff.origin
                entry.renderState = handoff.cameraState()
                entry.controller.setCamera(handoff.pose)
                entry.pendingCamera = handoff.pendingCamera
                handoff.viewport?.let { setViewport(id, it, "$requestId:viewport") }
                applyRenderState(id, state, requestId)
            } catch (error: Throwable) {
                maps[id]?.let { removeMapEntry(id, it) }
                throw error
            }
            delegated.releaseMap(id)
            android.util.Log.i("ShantuVulkanHost", "Specialty layers closed: Vulkan")
        } else if (delegated != null) {
            delegated.applySharedState(id, state, requestId)
        } else applyRenderState(id, state, requestId)
        return true
    }

    private fun createMap(mapId: String, payload: JSONObject, requestId: String?, transferring: Boolean = false) {
        val requestedOwner = payload.optString("ownerToken").takeIf { it.isNotBlank() && it.length <= 160 }
        val requestedGeneration = payload.optLong("ownerGeneration", 0L)
        val existing = maps[mapId]
        if (existing != null) {
            if (requestedOwner != null && existing.ownerToken == requestedOwner && existing.ownerGeneration == requestedGeneration) {
                send("result", mapId, requestId, JSONObject().put("created", true).put("existing", true)
                    .put("ownerToken", requestedOwner).put("ownerGeneration", requestedGeneration))
                return
            }
            require(requestedOwner != null && requestedGeneration > existing.ownerGeneration) { "地图创建者已过期" }
            removeMapEntry(mapId, existing)
        }
        payload.optJSONObject("offlineDisplayPolicy")?.let(::applyOfflineDisplayPolicy)

        val container = FrameLayout(appContext).apply {
            clipChildren = true
            clipToPadding = true
            visibility = View.INVISIBLE
            elevation = appContext.resources.displayMetrics.density * 0.1f
        }
        android.util.Log.i("ShantuVulkanHost", "createMap id=$mapId owner=$requestedOwner")
        val controller = ShantuVulkanController.tryCreate(appContext, privateConfig.optString("tiandituKey").orEmpty()) { msg ->
            emitEvent(mapId, "status", JSONObject().put("message", msg))
        } ?: throw IllegalStateException("Vulkan unavailable")

        val entry = MapEntry(mapId, controller, container, requestedOwner, requestedGeneration)
        maps[mapId] = entry
        cacheMapId = mapId
        container.addView(controller.view, FrameLayout.LayoutParams(-1, -1))
        root.addView(container, FrameLayout.LayoutParams(1, 1))

        controller.setFrameActivityListener {
            if (!entry.disposed) {
                val now = SystemClock.elapsedRealtime()
                // Hold PixelCopy glass readback (frameSequence) quiet during rapid zoom/pan bursts
                // to eliminate QHD+ 90/120Hz GPU P99 spikes; initial frames & settled state update immediately!
                if (entry.renderFrameSequence < 4L || now - entry.lastInteractionAt >= 220L) {
                    entry.frameSequence.incrementAndGet()
                    publishRenderFrame(entry)
                }
            }
        }
        controller.setCameraInteractionListener {
            if (!entry.disposed) {
                cancelCameraAnimation(entry)
                val now = SystemClock.elapsedRealtime()
                entry.lastInteractionAt = now
                scheduleSettledFrame(entry)
                if (now - entry.lastCameraEmitAt >= 120L) {
                    entry.lastCameraEmitAt = now
                    emitCamera(entry)
                }
            }
        }
        installTouchListener(entry)
        if (hostResumed) controller.onResume()

        payload.optJSONObject("initialCamera")?.let { restoreCamera(entry, it) }
        if (transferring) return
        send("result", mapId, requestId, JSONObject().put("created", true)
            .put("ownerToken", requestedOwner).put("ownerGeneration", requestedGeneration))
        emitEvent(mapId, "viewCreated", JSONObject().put("width", controller.view.width).put("height", controller.view.height))
    }

    private fun scheduleSettledFrame(entry: MapEntry) {
        entry.settledFrameTask?.let(main::removeCallbacks)
        val task = Runnable {
            entry.settledFrameTask = null
            if (entry.disposed) return@Runnable
            val elapsed = SystemClock.elapsedRealtime() - entry.lastInteractionAt
            if (elapsed < 210L) {
                scheduleSettledFrame(entry)
            } else {
                entry.frameSequence.incrementAndGet()
                publishRenderFrame(entry)
            }
        }
        entry.settledFrameTask = task
        main.postDelayed(task, 220L)
    }

    private fun installTouchListener(entry: MapEntry) {
        val slopPx = appContext.resources.displayMetrics.density * 12f
        val scaledTouchSlopPx = ViewConfiguration.get(appContext).scaledTouchSlop.toDouble()
        entry.controller.surfaceView.setOnTouchListener { view, event ->
            if (entry.disposed) return@setOnTouchListener false
            val scale = cssScale(entry)
            val now = SystemClock.elapsedRealtime()
            entry.lastInteractionAt = now
            val interaction = entry.renderState.optJSONObject("interaction")
            val drawingActive = interaction?.optBoolean("drawingActive", false) == true
            val readOnly = interaction?.optBoolean("readOnly", false) == true
            val cx = event.x / scale
            val cy = event.y / scale

            fun pointersJson(): JSONArray = JSONArray().also { arr ->
                for (i in 0 until event.pointerCount) {
                    arr.put(JSONObject()
                        .put("id", event.getPointerId(i))
                        .put("x", event.getX(i) / scale)
                        .put("y", event.getY(i) / scale))
                }
            }

            // Determine gestureId BEFORE emitting "touch" so tapGestureGate.observe(gestureId) matches tap/hitTest!
            val activeGestureId = if (event.actionMasked == MotionEvent.ACTION_DOWN) {
                entry.gestureSequence + 1L
            } else {
                entry.gestureSequence
            }
            val shouldEmitTouch = event.actionMasked != MotionEvent.ACTION_MOVE || (now - entry.lastTouchEmitAt >= 32L)
            if (shouldEmitTouch) {
                entry.lastTouchEmitAt = now
                emitEvent(entry.id, "touch", JSONObject()
                    .put("action", event.actionMasked)
                    .put("x", cx).put("y", cy)
                    .put("pointerCount", event.pointerCount)
                    .put("pointers", pointersJson())
                    .put("gestureId", activeGestureId)
                    .put("downTime", event.downTime)
                    .put("eventTime", event.eventTime)
                    .put("touchSlop", scaledTouchSlopPx / scale))
            }

            when (event.actionMasked) {
                MotionEvent.ACTION_DOWN -> {
                    entry.cameraOrigin.beginUserGesture()
                    entry.touchDown = event.x to event.y
                    entry.touchDownTime = event.eventTime
                    entry.gestureSequence = activeGestureId
                    entry.capturedGestureId = if (drawingActive) activeGestureId else null
                    entry.drawingTwoFingerNav = false
                    if (!drawingActive && !readOnly) {
                        val hitCoord = entry.controller.unprojectCoordinate(event.x, event.y)
                        val exactIds = entry.controller.pickObjectIds(event.x, event.y, (6.0 * scale).toFloat())
                        val nearIds = entry.controller.pickObjectIds(event.x, event.y, (18.0 * scale).toFloat())
                        val mergedIds = (exactIds + nearIds).distinct()
                        emitEvent(entry.id, "hitTest", JSONObject()
                            .put("gestureId", activeGestureId)
                            .put("pointerId", event.getPointerId(0))
                            .put("downTime", event.downTime)
                            .put("eventTime", event.eventTime)
                            .put("point", JSONObject().put("x", cx).put("y", cy))
                            .put("coordinate", hitCoord?.let { JSONArray().put(it.second).put(it.first) } ?: JSONObject.NULL)
                            .put("ids", JSONArray(mergedIds))
                            .put("exactIds", JSONArray(exactIds)))
                    } else if (drawingActive && !readOnly) {
                        val cssW = entry.controller.view.width / scale
                        val cssH = entry.controller.view.height / scale
                        val aimX = cx.coerceIn(8.0, (cssW - 8.0).coerceAtLeast(8.0))
                        val aimY = (cy - 44.0).coerceIn(8.0, (cssH - 8.0).coerceAtLeast(8.0))
                        val coord = entry.controller.unprojectCoordinate((aimX * scale).toFloat(), (aimY * scale).toFloat())
                        emitEvent(entry.id, "drawingInput", JSONObject()
                            .put("type", "start")
                            .put("point", JSONObject().put("x", cx).put("y", cy))
                            .put("groundPoint", JSONObject().put("x", aimX).put("y", aimY))
                            .put("pointers", pointersJson())
                            .put("coordinate", coord?.let { JSONArray().put(it.second).put(it.first) } ?: JSONObject.NULL)
                            .put("groundFrameSequence", entry.renderFrameSequence)
                            .put("pointerCount", event.pointerCount)
                            .put("eventTime", event.eventTime)
                            .put("reason", JSONObject.NULL))
                        return@setOnTouchListener true
                    }
                }
                MotionEvent.ACTION_MOVE -> {
                    if (drawingActive && !readOnly && !entry.drawingTwoFingerNav && event.pointerCount == 1) {
                        val cssW = entry.controller.view.width / scale
                        val cssH = entry.controller.view.height / scale
                        val aimX = cx.coerceIn(8.0, (cssW - 8.0).coerceAtLeast(8.0))
                        val aimY = (cy - 44.0).coerceIn(8.0, (cssH - 8.0).coerceAtLeast(8.0))
                        val coord = entry.controller.unprojectCoordinate((aimX * scale).toFloat(), (aimY * scale).toFloat())
                        emitEvent(entry.id, "drawingInput", JSONObject()
                            .put("type", "move")
                            .put("point", JSONObject().put("x", cx).put("y", cy))
                            .put("groundPoint", JSONObject().put("x", aimX).put("y", aimY))
                            .put("pointers", pointersJson())
                            .put("coordinate", coord?.let { JSONArray().put(it.second).put(it.first) } ?: JSONObject.NULL)
                            .put("groundFrameSequence", entry.renderFrameSequence)
                            .put("pointerCount", event.pointerCount)
                            .put("eventTime", event.eventTime)
                            .put("reason", JSONObject.NULL))
                        return@setOnTouchListener true
                    }
                    if (entry.capturedGestureId == entry.gestureSequence && event.pointerCount == 1) {
                        return@setOnTouchListener true
                    }
                }
                MotionEvent.ACTION_POINTER_DOWN, MotionEvent.ACTION_CANCEL -> {
                    val cancelledId = entry.gestureSequence
                    entry.touchDown = null
                    entry.capturedGestureId = null
                    if (event.actionMasked == MotionEvent.ACTION_POINTER_DOWN && drawingActive) {
                        entry.drawingTwoFingerNav = true
                        emitEvent(entry.id, "drawingInput", JSONObject()
                            .put("type", "cancel")
                            .put("point", JSONObject().put("x", cx).put("y", cy))
                            .put("groundPoint", JSONObject.NULL)
                            .put("pointers", pointersJson())
                            .put("coordinate", JSONObject.NULL)
                            .put("pointerCount", event.pointerCount)
                            .put("eventTime", event.eventTime)
                            .put("reason", "pointer-cancel"))
                    }
                    emitEvent(entry.id, "gestureCancel", JSONObject()
                        .put("gestureId", cancelledId)
                        .put("eventTime", event.eventTime)
                        .put("pointerCount", event.pointerCount))
                }
                MotionEvent.ACTION_UP -> {
                    val down = entry.touchDown
                    val wasCaptured = entry.capturedGestureId == entry.gestureSequence
                    val finishedGestureId = entry.gestureSequence
                    entry.touchDown = null
                    entry.capturedGestureId = null
                    if (drawingActive && !readOnly && !entry.drawingTwoFingerNav) {
                        emitEvent(entry.id, "drawingInput", JSONObject()
                            .put("type", "end")
                            .put("point", JSONObject().put("x", cx).put("y", cy))
                            .put("groundPoint", JSONObject.NULL)
                            .put("pointers", pointersJson())
                            .put("coordinate", JSONObject.NULL)
                            .put("pointerCount", event.pointerCount)
                            .put("eventTime", event.eventTime)
                            .put("reason", "release"))
                        return@setOnTouchListener true
                    }
                    entry.drawingTwoFingerNav = false
                    val isTap = !drawingActive && !readOnly && !wasCaptured && down != null &&
                        hypot((event.x - down.first).toDouble(), (event.y - down.second).toDouble()) < slopPx
                    if (isTap) {
                        val coord = entry.controller.unprojectCoordinate(event.x, event.y)
                        if (event.eventTime - event.downTime >= 500L) {
                            if (coord != null) {
                                emitEvent(entry.id, "longPress", JSONObject()
                                    .put("gestureId", finishedGestureId)
                                    .put("pointerId", event.getPointerId(0))
                                    .put("downTime", event.downTime)
                                    .put("eventTime", event.eventTime)
                                    .put("x", cx).put("y", cy)
                                    .put("coordinates", JSONArray().put(coord.second).put(coord.first)))
                            }
                        } else {
                            val exact = entry.controller.pickObjectIds(event.x, event.y, (6.0 * scale).toFloat())
                            val nearIds = entry.controller.pickObjectIds(event.x, event.y, (18.0 * scale).toFloat())
                            // A guide and an ordinary favorite can share the same position.
                            // Resolve only a direct touch of the topmost visible guide badge.
                            val direct = if (exact.size > 1 && exact.any(::isGuideObject))
                                entry.controller.pickObjectIds(event.x, event.y, 0f).lastOrNull() else null
                            val exactIds = if (direct != null) listOf(direct) else exact
                            val guideLines = if (nearIds.isEmpty() &&
                                entry.renderState.optJSONObject("trackOverlay")?.has("guideDistances") == true) {
                                val radius = (9 * scale).toFloat()
                                val bounds = RectF(event.x - radius, event.y - radius, event.x + radius, event.y + radius)
                                entry.controller.pickObjectIds(bounds).mapNotNull { key ->
                                    val pick = entry.geometryPicks[key] ?: entry.geometryPicks[key.substringBeforeLast(':')]
                                    pick?.takeIf { isGuideObject(it) }
                                }
                            } else emptyList()
                            val mergedIds = (exactIds + nearIds + guideLines).distinct()
                            val tap = JSONObject()
                                .put("x", cx).put("y", cy)
                                .put("point", JSONObject().put("x", cx).put("y", cy))
                                .put("ids", JSONArray(mergedIds))
                                .put("exactIds", JSONArray(exactIds))
                                .put("gestureId", finishedGestureId)
                                .put("eventTime", event.eventTime)
                                .put("coordinates", coord?.let { JSONArray().put(it.second).put(it.first) } ?: JSONObject.NULL)
                            emitEvent(entry.id, "tap", tap)
                        }
                    }
                    emitCamera(entry)
                    scheduleSettledFrame(entry)
                }
            }
            view.onTouchEvent(event)
        }
    }

    private fun disposeMap(mapId: String, payload: JSONObject, requestId: String?) {
        val entry = maps[mapId]
        if (entry == null) {
            send("result", mapId, requestId, JSONObject().put("disposed", false).put("missing", true))
            return
        }
        val owner = payload.optString("ownerToken").takeIf { it.isNotBlank() }
        if (owner != null && (owner != entry.ownerToken || payload.optLong("ownerGeneration", 0L) != entry.ownerGeneration)) {
            send("result", mapId, requestId, JSONObject().put("disposed", false).put("ownerMismatch", true))
            return
        }
        removeMapEntry(mapId, entry)
        if (cacheMapId == mapId) cacheMapId = maps.keys.lastOrNull() ?: specialtyHost?.sharedMapId()
        send("result", mapId, requestId, JSONObject().put("disposed", true))
    }

    private fun removeMapEntry(mapId: String, entry: MapEntry) {
        if (maps[mapId] !== entry) return
        entry.disposed = true
        entry.settledFrameTask?.let(main::removeCallbacks)
        entry.settledFrameTask = null
        cancelCameraAnimation(entry)
        maps.remove(mapId)
        entry.controller.dispose()
        root.removeView(entry.container)
    }

    private fun setViewport(mapId: String, payload: JSONObject, requestId: String?) {
        val entry = requireEntry(mapId)
        val viewport = payload.optJSONObject("mapViewport") ?: payload.optJSONObject("viewport") ?: payload
        val rect = viewport.optJSONObject("cssRect") ?: viewport.optJSONObject("rect") ?: viewport
        val clientWidth = viewport.optDouble("clientViewportWidth", Double.NaN)
        val scale = if (clientWidth.isFinite() && clientWidth > 0 && root.width > 0) root.width / clientWidth
        else viewport.optDouble("devicePixelRatio", appContext.resources.displayMetrics.density.toDouble()).coerceIn(0.5, 8.0)
        entry.controller.setCssScale(scale)

        val x = rect.optDouble("x", 0.0)
        val y = rect.optDouble("y", 0.0)
        val width = rect.optDouble("width", 0.0)
        val height = rect.optDouble("height", 0.0)
        entry.viewport = JSONObject(viewport.toString()).put("cssScale", scale)

        val visible = width > 0 && height > 0
        val params = (entry.container.layoutParams as? FrameLayout.LayoutParams) ?: FrameLayout.LayoutParams(1, 1)
        params.width = (width * scale).toInt().coerceAtLeast(if (visible) 1 else 0)
        params.height = (height * scale).toInt().coerceAtLeast(if (visible) 1 else 0)
        params.leftMargin = (x * scale).toInt()
        params.topMargin = (y * scale).toInt()
        entry.container.layoutParams = params
        entry.container.visibility = if (visible) View.VISIBLE else View.INVISIBLE
        entry.controller.view.requestLayout()

        if (visible) {
            entry.pendingCamera?.let {
                entry.pendingCamera = null
                restoreCamera(entry, it)
            }
        }
        send("result", mapId, requestId, JSONObject().put("applied", true).put("cssScale", scale))
        emitEvent(mapId, "mapViewport", JSONObject()
            .put("cssRect", JSONObject().put("x", x).put("y", y).put("width", width).put("height", height))
            .put("cssScale", scale))
    }

    private fun applyRenderState(mapId: String, state: JSONObject, requestId: String?) {
        val entry = requireEntry(mapId)
        val revision = state.optLong("revision", -1L)
        if (revision <= entry.renderRevision) {
            send("result", mapId, requestId, JSONObject().put("applied", false).put("reason", "stale_revision"))
            return
        }
        if (state.has("offlineDisplayPolicy")) applyOfflineDisplayPolicy(state.optJSONObject("offlineDisplayPolicy"))
        state.optJSONObject("mapViewport")?.let { vp ->
            if (vp.toString() != entry.viewport?.toString()) setViewport(mapId, vp, "${requestId}:viewport")
        }

        val previous = entry.renderState
        val settings = state.optJSONObject("settings") ?: JSONObject()
        val prevSettings = previous.optJSONObject("settings") ?: JSONObject()
        val source = state.optJSONObject("mapSource")
        val sourceChanged = source?.toString() != previous.optJSONObject("mapSource")?.toString()
        if (settings.toString() != prevSettings.toString() || sourceChanged) {
            if (sourceChanged && source == null) entry.controller.clearCustomSource()
            applySettings(entry, settings, source.takeIf { sourceChanged })
        }

        val selectedMarker = state.optString("annotationSelected").takeIf { it.isNotBlank() && it != "null" }
        entry.controller.setSelectedMarker(selectedMarker)

        val camera = state.optJSONObject("camera") ?: state.optJSONObject("initialCamera")
        if (camera != null && camera.toString() != previous.optJSONObject("camera")?.toString()) {
            restoreCamera(entry, camera)
        }

        val distances = state.optJSONObject("trackOverlay")?.optJSONArray("guideDistances")
        if (distances?.toString() != previous.optJSONObject("trackOverlay")?.optJSONArray("guideDistances")?.toString()) {
            entry.controller.replaceGuideDistances(distances ?: JSONArray())
        }
        val annotations = state.optJSONArray("annotations")
        if (annotations?.toString() != previous.optJSONArray("annotations")?.toString()) {
            entry.controller.replaceMarkers(annotations ?: JSONArray())
        }
        val geometry = state.optJSONObject("renderGeometry")
        if (geometry?.toString() != previous.optJSONObject("renderGeometry")?.toString() ||
            (geometry?.has("routes") != true && state.optJSONObject("routeOverlay")?.toString() != previous.optJSONObject("routeOverlay")?.toString()) ||
            (geometry?.has("tracks") != true && state.optJSONObject("trackOverlay")?.toString() != previous.optJSONObject("trackOverlay")?.toString())) {
            val lines = linkedMapOf<String, Triple<List<Pair<Double, Double>>, Int, Float>>()
            entry.geometryPicks.clear()
            if (geometry != null) collectRenderGeometry(entry, geometry, lines)
            if (geometry?.has("routes") != true) state.optJSONObject("routeOverlay")?.let { collectRouteOverlay(it, lines) }
            if (geometry?.has("tracks") != true) state.optJSONObject("trackOverlay")?.let { collectTrackOverlay(it, lines) }
            entry.controller.syncSceneRoutes(lines)
        }
        val ao = state.optJSONObject("areaOverlay")
        if (ao?.toString() != previous.optJSONObject("areaOverlay")?.toString()) {
            applyAreaOverlay(entry, ao ?: JSONObject())
        }
        val photos = state.optJSONArray("photos")
        if (photos?.toString() != previous.optJSONArray("photos")?.toString()) {
            entry.controller.replacePhotos(photos ?: JSONArray())
        }
        if (state.optJSONObject("position")?.toString() != previous.optJSONObject("position")?.toString() ||
            state.opt("positionHeading") != previous.opt("positionHeading")) {
            applyPosition(entry, state)
        }

        entry.renderRevision = revision
        entry.renderState = state
        entry.viewport?.optJSONObject("cssRect")?.let { rect ->
            entry.container.visibility = if (rect.optDouble("width") > 0 && rect.optDouble("height") > 0) View.VISIBLE else View.INVISIBLE
        }
        send("result", mapId, requestId, JSONObject().put("applied", true).put("revision", revision))
        publishRenderFrame(entry)
    }

    private fun applySettings(entry: MapEntry, settings: JSONObject, incomingSource: JSONObject?) {
        val map = entry.controller
        val parsedCustom = incomingSource?.let {
            NativeMapSourceCatalog.fromJson(JSONObject().put("maps", JSONArray().put(it))).sources.singleOrNull()
        }
        val activeCustomSource = parsedCustom ?: map.currentCustomSource()
        if (activeCustomSource != null) {
            val key = NativeCartographySelection.rasterDatumKey(
                customSourceId = activeCustomSource.id,
                satellite = settings.optBoolean("satellite", false),
                offlineBasemap = settings.optBoolean("offlineBasemap", false),
                satelliteProvider = settings.optString("satelliteProvider", "sentinel"),
                imageryMode = settings.optString("imageryMode", "detail"),
                tiandituBase = settings.optString("tiandituBase", "img"),
            )
            val datumOverride = settings.optJSONObject("rasterDatums")?.optString(key)?.let {
                NativeRasterDatumOverride.resolve(it)
            }
            val resolved = if (datumOverride != null) activeCustomSource.withDatum(datumOverride) else activeCustomSource
            map.setCustomSource(resolved)
        }

        val selectedBase = settings.optString("tiandituBase", if (settings.optBoolean("satellite", false)) "img" else "vec")
        val hasCustom = map.currentCustomSource() != null
        val sourceId = NativeCartographySelection.sourceId(
            hasCustomSource = hasCustom,
            offlineBasemap = settings.optBoolean("offlineBasemap"),
            satellite = settings.optBoolean("satellite", false),
            satelliteProvider = settings.optString("satelliteProvider", "sentinel"),
            imageryMode = settings.optString("imageryMode", "detail"),
            tiandituBase = selectedBase,
            tiandituConfigured = privateConfig.optString("tiandituKey").isNotBlank(),
        )
        if (!hasCustom) {
            val builtin = when (sourceId) {
                "tianditu-vector" -> "tianditu-vector"
                "tianditu-terrain" -> "tianditu-terrain"
                "sentinel-detail" -> "sentinel-detail"
                "terrain", "offline" -> "terrain"
                else -> "tianditu-imagery"
            }
            map.setBuiltinSource(builtin)
            val datumKey = NativeCartographySelection.rasterDatumKey(
                null, settings.optBoolean("satellite", false), settings.optBoolean("offlineBasemap", false),
                settings.optString("satelliteProvider", "sentinel"), settings.optString("imageryMode", "detail"), selectedBase,
            )
            val datum = NativeRasterDatumOverride.resolve(settings.optJSONObject("rasterDatums")?.optString(datumKey))
            map.setBuiltinRasterDatum(datum)
        }

        map.setTerrain(settings.optBoolean("terrain", true))
        map.setOutdoorContours(settings.optBoolean("outdoorContours", false))
        val contours = settings.optBoolean("contours", false)
        val elevColors = settings.optBoolean("elevationColors", false)
        val interval = settings.optInt("contourInterval", 30)
        val elevOpacity = settings.optDouble("elevationColorsOpacity", 0.72)
        val naturalPalette = settings.optString("elevationColorPalette", "natural") != "classic"
        map.setTerrainOverlay(contours, elevColors, interval, elevOpacity, naturalPalette)

        val level = settings.opt("rasterLevel")?.takeUnless { it == JSONObject.NULL }?.let { (it as? Number)?.toInt() }
        val offlineMax = settings.opt("offlineMaxZoom")?.takeUnless { it == JSONObject.NULL }?.let { (it as? Number)?.toInt() }
        val minZ = map.currentCustomSource()?.minZoom ?: 1
        val maxZ = map.currentCustomSource()?.maxZoom ?: 19
        map.setFixedRasterZoom(NativeRasterZoomPolicy.resolve(level, offlineMax, minZ, maxZ))
        map.setQuality(if (settings.optString("rasterQuality", "high") == "standard") NativeMapQuality.STANDARD else NativeMapQuality.HIGH)

        val labelsVisible = settings.optBoolean("labelsEnabled", settings.optBoolean("labels", true))
        val roadsOpacity = settings.optDouble("roadsOpacity", 1.0).coerceIn(0.0, 1.0).toFloat()
        map.configureCartography(NativeCartographySettings(
            roads = settings.optBoolean("roadsEnabled", settings.optBoolean("roads")),
            labels = labelsVisible,
            roadsOpacity = roadsOpacity,
            rasterLabelOpacity = roadsOpacity,
            satellite = settings.optBoolean("satelliteEnabled", settings.optBoolean("satellite")),
            satelliteProvider = settings.optString("satelliteProvider", "sentinel"),
            imageryMode = settings.optString("imageryMode", "detail"),
            tiandituBase = selectedBase,
            tiandituLabels = settings.optString("tiandituLabels", "vector"),
            tiandituBoundaries = settings.optBoolean("tiandituBoundaries"),
            offlineBasemap = settings.optBoolean("offlineBasemap") || sourceId == "offline",
            sourceId = sourceId,
        ))
    }

    private fun collectRenderGeometry(
        entry: MapEntry, geometry: JSONObject,
        nextMap: MutableMap<String, Triple<List<Pair<Double, Double>>, Int, Float>>,
    ) {
        for (group in listOf("routes", "tracks", "guidance", "transient", "cad")) {
            val features = geometry.optJSONObject(group)?.optJSONArray("features") ?: continue
            for (i in 0 until features.length()) {
                val feat = features.optJSONObject(i) ?: continue
                val geom = feat.optJSONObject("geometry") ?: continue
                val type = geom.optString("type")
                val props = feat.optJSONObject("properties") ?: JSONObject()
                props.optJSONObject("nativePick")?.let { entry.geometryPicks["rg:$group:$i"] = "shantu-bridge:$it" }
                val role = props.optString("role")
                // The Vulkan ribbon shader already draws the halo and core.
                if (role == "routeGlow" || role == "routeOutline" && props.optString("navigationState") != "traveled" ||
                    role == "ribbonGlow" || role == "ribbonOutline" || role == "ribbonCore") continue
                val base = parseColor(props.optString("color", if (role == "ribbon") "#f5b83d" else "#d0f76b"))
                val opacity = props.optDouble("opacity", 1.0).takeIf { it.isFinite() }?.coerceIn(0.0, 1.0) ?: 1.0
                val color = (base and 0xffffff) or ((Color.alpha(base) * opacity + 0.5).toInt() shl 24)
                val width = props.optDouble("width", 4.0).toFloat().coerceIn(2.0f, 14.0f)
                if (type == "LineString") {
                    val coords = readCoordinates(geom.optJSONArray("coordinates") ?: JSONArray())
                    if (coords.size >= 2) nextMap["rg:$group:$i"] = Triple(coords, color, width)
                } else if (type == "MultiLineString") {
                    val lines = geom.optJSONArray("coordinates") ?: continue
                    for (j in 0 until lines.length()) {
                        val coords = readCoordinates(lines.optJSONArray(j) ?: JSONArray())
                        if (coords.size >= 2) nextMap["rg:$group:$i:$j"] = Triple(coords, color, width)
                    }
                } else if (type == "Polygon") {
                    val rings = geom.optJSONArray("coordinates") ?: continue
                    val outer = readCoordinates(rings.optJSONArray(0) ?: JSONArray())
                    if (outer.size >= 3) nextMap["rg:$group:$i:poly"] = Triple(outer, color, width)
                }
            }
        }
    }

    private fun collectRouteOverlay(
        overlay: JSONObject, nextMap: MutableMap<String, Triple<List<Pair<Double, Double>>, Int, Float>>,
    ) {
        val route = overlay.optJSONObject("route")
        val width = overlay.optDouble("width", 4.5).toFloat().coerceIn(2f, 12f)
        val color = overlay.optString("color", "#7bdc72")
        val parts = overlay.optJSONArray("displayParts") ?: JSONArray()
        var hasParts = false
        for (i in 0 until parts.length()) {
            val part = parts.optJSONObject(i) ?: continue
            val coords = readCoordinates(part.optJSONArray("coordinates") ?: continue)
            if (coords.size < 2) continue
            hasParts = true
            nextMap["ro:__route-display-$i"] = Triple(coords, parseColor(part.optString("color", color)),
                part.optDouble("width", width.toDouble()).toFloat().coerceIn(2f, 12f))
        }
        if (!hasParts) {
            val coords = readCoordinates(route?.optJSONArray("coordinates") ?: overlay.optJSONArray("coordinates") ?: JSONArray())
            if (coords.size >= 2) nextMap["ro:__planned-route"] = Triple(coords, parseColor(color), width)
        } else {
            val segments = route?.optJSONArray("segments") ?: return
            for (i in 0 until segments.length()) {
                val part = segments.optJSONObject(i) ?: continue
                if (part.optString("kind") != "access") continue
                val coords = readCoordinates(part.optJSONArray("coordinates") ?: continue)
                if (coords.size >= 2) nextMap["ro:__route-access-$i"] = Triple(coords, parseColor("#ffcb65"), 4f)
            }
        }
    }

    private fun collectTrackOverlay(
        overlay: JSONObject, nextMap: MutableMap<String, Triple<List<Pair<Double, Double>>, Int, Float>>,
    ) {
        if (overlay.optBoolean("visible", true)) {
            val saved = overlay.optJSONArray("saved") ?: JSONArray()
            for (i in 0 until saved.length()) {
                val track = saved.optJSONObject(i) ?: continue
                if (track.optBoolean("hidden")) continue
                val id = track.optString("id").takeIf(String::isNotBlank) ?: continue
                val style = track.optJSONObject("style")
                val color = parseColor(style?.optString("color", "#ffb477") ?: "#ffb477")
                val width = (style?.optDouble("width", 2.5) ?: 2.5).toFloat().coerceIn(1.5f, 8.0f)
                val segments = track.optJSONArray("segments") ?: continue
                for (si in 0 until segments.length()) {
                    val coords = readCoordinates(segments.optJSONArray(si) ?: continue)
                    if (coords.size < 2) continue
                    nextMap["tr:$id:$si"] = Triple(coords, color, width)
                }
            }
            val draft = overlay.optJSONArray("draft")
            if (draft != null) {
                val style = overlay.optJSONObject("style")
                val color = parseColor(style?.optString("color", "#d0f76b") ?: "#d0f76b")
                val width = (style?.optDouble("width", 3.0) ?: 3.0).toFloat().coerceIn(2.0f, 8.0f)
                for (i in 0 until draft.length()) {
                    val coords = readCoordinates(draft.optJSONArray(i) ?: continue)
                    if (coords.size < 2) continue
                    nextMap["tr:__draft:$i"] = Triple(coords, color, width)
                }
            }
        }
    }

    private fun applyAreaOverlay(entry: MapEntry, overlay: JSONObject) {
        val items = overlay.optJSONArray("items") ?: overlay.optJSONArray("areas") ?: JSONArray()
        val preview = overlay.optJSONObject("preview")
        val next = linkedSetOf<String>()
        for (i in 0 until items.length()) {
            val a = items.optJSONObject(i) ?: continue
            if (!a.optBoolean("visible", true)) continue
            val id = a.optString("id").takeIf(String::isNotBlank) ?: "area:$i"
            val coords = readCoordinates(a.optJSONArray("boundary") ?: a.optJSONArray("coordinates") ?: continue).toMutableList()
            if (preview?.optString("id") == id) {
                val idx = preview.optInt("index", -1)
                val pt = preview.optJSONArray("coordinate")
                val lon = pt?.optDouble(0, Double.NaN) ?: Double.NaN
                val lat = pt?.optDouble(1, Double.NaN) ?: Double.NaN
                if (idx in coords.indices && lat.isFinite() && lon.isFinite()) coords[idx] = lat to lon
            }
            val color = parseColor(a.optString("color", "#d0f76b"))
            if (coords.size >= 3) {
                next += id
                entry.controller.replaceArea(id, coords, color, 3.0f)
            }
        }
        val draft = readCoordinates(overlay.optJSONArray("draft") ?: JSONArray())
        if (draft.size >= 2) {
            next += "__area_draft"
            entry.controller.replaceArea("__area_draft", draft, parseColor("#d0f76b"), 3.0f)
        }
        (entry.areaIds - next).forEach(entry.controller::removeArea)
        entry.areaIds.clear()
        entry.areaIds.addAll(next)
    }

    private fun applyPosition(entry: MapEntry, state: JSONObject) {
        val pos = state.optJSONObject("position")
        val coords = pos?.optJSONArray("coordinates")
        if (pos == null || coords == null || coords.length() < 2) {
            entry.controller.setPosition(NativePositionState(null, System.currentTimeMillis()))
            return
        }
        val lon = coords.optDouble(0, Double.NaN)
        val lat = coords.optDouble(1, Double.NaN)
        if (!lat.isFinite() || !lon.isFinite()) return
        // An explicit null means the web heading policy found no reliable direction.
        val heading = (if (state.has("positionHeading")) state.optDouble("positionHeading", Double.NaN)
            else pos.optDouble("heading", Double.NaN)).takeIf { it.isFinite() && it in 0.0..<360.0 }
        val now = System.currentTimeMillis()
        val fix = NativePositionFix(
            latitude = lat,
            longitude = lon,
            accuracyMeters = pos.optDouble("accuracy", 15.0),
            timestampMillis = now,
            speedMetersPerSecond = pos.optDouble("speed", Double.NaN).takeIf(Double::isFinite),
            courseDegrees = heading,
        )
        entry.controller.setPosition(NativePositionState(
            fix = fix,
            nowMillis = now,
            headingDegrees = heading,
            headingSource = if (heading != null) NativeHeadingSource.DEVICE_COMPASS else null,
            headingTimestampMillis = if (heading != null) now else null,
        ))
    }

    private fun applyBatch(mapId: String, payload: JSONObject, requestId: String) {
        val commands = payload.optJSONArray("commands") ?: throw IllegalArgumentException("batch commands无效")
        require(commands.length() <= 64) { "batch数量超过限制" }
        val results = JSONArray()
        for (index in 0 until commands.length()) {
            val item = commands.optJSONObject(index) ?: throw IllegalArgumentException("batch命令无效")
            val name = item.optString("command")
            val body = item.optJSONObject("payload") ?: JSONObject()
            val result = when (name) {
                "camera", "applyCamera", "restoreCamera", "zoom", "north", "reset", "view", "fitRoute", "fitCollection", "focusPoint", "stop",
                "followPosition", "followNavigation", "previewNavigation", "focusPosition", "focusCenter", "setTerrainMode",
                "viewGesture", "panZoomGesture", "finishPanZoomGesture", "previewTrackNode", "previewRoute", "focusRouteGap", "clearRouteGap",
                "focusRouteIssue", "clearRouteIssue", "highlightOffline" -> if (specialtyHost?.ownsMap(mapId) == true)
                    neo().sharedCameraCommand(mapId, name, body) else executeCameraCommand(requireEntry(mapId), name, body)
                "refreshSatellite" -> {
                    if (specialtyHost?.ownsMap(mapId) == true) neo().retrySharedSatellite(mapId)
                    else requireEntry(mapId).controller.retrySatellite()
                    JSONObject().put("requested", true)
                }
                "refreshGeology" -> {
                    val active = specialtyHost?.ownsMap(mapId) == true
                    if (active) neo().retrySharedGeology(mapId) else requireEntry(mapId)
                    JSONObject().put("requested", active)
                }
                "renderState", "setRenderState" -> JSONObject().put("applied", routeState(mapId, body, "$requestId:$index"))
                else -> throw IllegalArgumentException("batch含不支持的命令")
            }
            results.put(result)
        }
        send("result", mapId, requestId, JSONObject().put("results", results))
    }

    private fun executeCameraCommand(entry: MapEntry, command: String, payload: JSONObject): JSONObject {
        val controller = entry.controller
        entry.lastInteractionAt = SystemClock.elapsedRealtime()
        scheduleSettledFrame(entry)
        entry.cameraOrigin.command(command, payload)
        if (command in setOf("zoom", "north", "reset", "viewGesture", "fitRoute", "fitCollection", "previewRoute", "previewNavigation",
                "focusPoint", "focusCenter", "focusPosition", "followNavigation", "previewTrackNode", "focusRouteGap", "focusRouteIssue")) {
            cancelCameraAnimation(entry)
        }
        when (command) {
            "camera", "applyCamera", "restoreCamera" -> restoreCamera(entry, payload.optJSONObject("camera") ?: payload)
            "zoom" -> controller.zoomBy(payload.optDouble("amount", 0.0))
            "north" -> controller.resetNorth()
            "reset" -> controller.setCamera(NativeCameraSnapshot(28.0, 10.0, 19_000_000.0, 0.0, 0.0))
            "view" -> {
                val current = controller.cameraSnapshot()
                restoreCamera(entry, JSONObject(payload.toString()).apply {
                    if (!has("center")) put("center", JSONArray().put(current.longitude).put(current.latitude))
                    if (!has("zoom")) put("zoom", rangeToZoom(current.rangeMeters, current.latitude, entry.viewport?.optJSONObject("cssRect")?.optDouble("height", 0.0) ?: 0.0))
                    if (!has("bearing")) put("bearing", current.headingDegrees)
                    if (!has("pitch")) put("pitch", current.pitchDegrees)
                })
            }
            "viewGesture" -> {
                val current = controller.cameraSnapshot()
                controller.setCamera(current.copy(headingDegrees = payload.optDouble("bearing", payload.optDouble("heading", current.headingDegrees)), pitchDegrees = payload.optDouble("pitch", current.pitchDegrees)))
            }
            "panZoomGesture" -> {
                val camera = payload.optJSONObject("camera") ?: throw IllegalArgumentException("panZoomGesture camera缺失")
                restoreCamera(entry, camera)
                val anchor = payload.optJSONObject("anchor")
                if (anchor != null) lockAnchor(entry, anchor)
            }
            "finishPanZoomGesture" -> Unit // Empty finish packets close gesture bookkeeping only.
            "setTerrainMode" -> {
                val requested = JSONObject().put("terrain", payload.optBoolean("enabled", payload.optBoolean("terrain", payload.optString("mode") in setOf("3d", "terrain"))))
                controller.setTerrain(requested.optBoolean("terrain"))
            }
            "fitRoute", "fitCollection", "previewRoute", "previewNavigation" -> {
                val coords = readCoordinates(payload.optJSONArray("coordinates") ?: payload.optJSONObject("route")?.optJSONArray("coordinates") ?: JSONArray())
                if (coords.isNotEmpty()) {
                    val points = coords.map { NativeCoordinate(it.second, it.first) }
                    val padding = payload.optJSONObject("padding").takeIf { command == "fitCollection" || command == "fitRoute" }
                    if (padding == null) controller.setCamera(NativeRouteViewport.fit(points, controller.cameraSnapshot(), controller.view.width, controller.view.height))
                    else {
                        val visible = NativeCollectionViewport.visibleRect(controller.view.width, controller.view.height, cssScale(entry),
                            padding.optDouble("top", 0.0), padding.optDouble("right", 0.0), padding.optDouble("bottom", 0.0), padding.optDouble("left", 0.0))
                        val target = NativeCollectionViewport.fit(points, controller.cameraSnapshot(), controller.view.width, controller.view.height, visible)
                        controller.setCamera(target)
                        lockCoordinateAtScreen(entry, target.latitude, target.longitude, visible.centerX, visible.centerY)
                    }
                }
            }
            "followPosition" -> restoreCamera(entry, NativeBridgeFollowCamera.target(cameraJson(entry), payload))
            "focusPoint", "focusCenter", "focusPosition", "followNavigation", "previewTrackNode", "focusRouteGap", "focusRouteIssue" -> {
                val coordinate = payload.optJSONArray("coordinate") ?: payload.optJSONArray("coordinates") ?: payload.optJSONObject("position")?.optJSONArray("coordinates") ?: JSONArray()
                val lon = coordinate.optDouble(0, Double.NaN); val lat = coordinate.optDouble(1, Double.NaN)
                if (lat.isFinite() && lat in -90.0..90.0 && lon.isFinite() && lon in -180.0..180.0) {
                    val current = controller.cameraSnapshot()
                    controller.setCamera(current.copy(latitude = lat, longitude = lon, rangeMeters = payload.optDouble("rangeMeters", current.rangeMeters)))
                } else if (command in setOf("focusRouteGap", "focusRouteIssue", "followNavigation")) {
                    val coords = readCoordinates(payload.optJSONArray("coordinates") ?: payload.optJSONObject("route")?.optJSONArray("coordinates") ?: JSONArray())
                    if (coords.isNotEmpty()) controller.setCamera(NativeRouteViewport.fit(coords.map { NativeCoordinate(it.second, it.first) }, controller.cameraSnapshot(), controller.view.width, controller.view.height))
                } else require(false) { "中心坐标无效" }
            }
            "stop" -> cancelCameraAnimation(entry)
            "clearRouteGap", "clearRouteIssue", "highlightOffline" -> Unit
        }
        emitCamera(entry)
        return JSONObject().put("applied", true).put("camera", cameraJson(entry))
    }

    private fun lockAnchor(entry: MapEntry, anchor: JSONObject) {
        val coordinate = anchor.optJSONArray("coordinate") ?: return
        val lon = coordinate.optDouble(0, Double.NaN); val lat = coordinate.optDouble(1, Double.NaN)
        val to = anchor.optJSONObject("to") ?: return
        val scale = cssScale(entry)
        val x = to.optDouble("x", Double.NaN) * scale; val y = to.optDouble("y", Double.NaN) * scale
        if (!lon.isFinite() || !lat.isFinite() || lon !in -180.0..180.0 || lat !in -90.0..90.0 || !x.isFinite() || !y.isFinite()) return
        lockCoordinateAtScreen(entry, lat, lon, x, y)
    }

    private fun isGuideObject(id: String): Boolean {
        if (id.startsWith("guide-") || id.startsWith("trip-")) return true
        if (!id.startsWith("shantu-bridge:")) return false
        val trackId = runCatching { JSONObject(id.substringAfter(':')).optString("trackId") }.getOrNull() ?: return false
        return trackId.startsWith("guide-") || trackId.startsWith("trip-")
    }

    private fun lockCoordinateAtScreen(entry: MapEntry, latitude: Double, longitude: Double, targetX: Double, targetY: Double) {
        val controller = entry.controller
        val initial = controller.cameraSnapshot()
        val seed = controller.unprojectCoordinate(targetX.toFloat(), targetY.toFloat())?.let {
            NativeCameraOffsetPolicy.translated(initial, latitude, longitude, it)
        }
        val solution = NativeCameraOffsetPolicy.solve(initial, seed, targetX, targetY) { pose ->
            controller.setCamera(pose)
            controller.projectCoordinate(latitude, longitude)
        }
        controller.setCamera(solution.pose)
    }

    private fun restoreCamera(entry: MapEntry, camera: JSONObject) {
        val requestedZoom = camera.optDouble("zoom", Double.NaN)
        if (!camera.has("rangeMeters") && requestedZoom.isFinite() && cssHeight(entry) <= 0.0) {
            entry.pendingCamera = JSONObject(camera.toString())
            return
        }
        val center = camera.optJSONArray("center")
        val lat = if (center != null) center.optDouble(1, Double.NaN) else camera.optDouble("latitude", Double.NaN)
        val lon = if (center != null) center.optDouble(0, Double.NaN) else camera.optDouble("longitude", Double.NaN)
        if (!lat.isFinite() || !lon.isFinite()) return
        val cur = entry.controller.cameraSnapshot()
        val pitch = camera.optDouble("pitch", cur.pitchDegrees)
        val bearing = camera.optDouble("bearing", camera.optDouble("headingDegrees", cur.headingDegrees))
        val roll = camera.optDouble("roll", 0.0)
        val range = if (camera.has("rangeMeters")) camera.optDouble("rangeMeters")
        else if (requestedZoom.isFinite()) zoomToRange(requestedZoom, lat, cssHeight(entry))
        else cur.rangeMeters
        val requestedTarget = NativeCameraSnapshot(lat, lon, range, bearing, pitch, roll)
        val offset = camera.optJSONArray("offset")?.takeIf { it.length() >= 2 }?.let {
            val x = it.optDouble(0, Double.NaN); val y = it.optDouble(1, Double.NaN)
            if (x.isFinite() && y.isFinite()) x to y else null
        }
        val duration = camera.optLong("duration", 0L).coerceIn(0L, 10_000L)
        cancelCameraAnimation(entry)
        val start = entry.controller.cameraSnapshot()
        // Solve once at the final pose, then animate to that verified pose. Solving
        // a globe offset again for every intermediate flight point can diverge and
        // also repeats expensive projection work on every animation callback.
        val target = if (offset != null && entry.controller.view.width > 0 && entry.controller.view.height > 0) {
            entry.controller.setCamera(requestedTarget)
            lockCoordinateAtScreen(entry, lat, lon, entry.controller.view.width / 2.0 + offset.first * cssScale(entry), entry.controller.view.height / 2.0 + offset.second * cssScale(entry))
            entry.controller.cameraSnapshot().also { entry.controller.setCamera(start) }
        } else requestedTarget
        if (duration > 0L) {
            // For large jumps request the destination during the flight, rather
            // than filling the network queue with transient intermediate views.
            val planLanding = duration >= 180 && target.rangeMeters > 0.0 &&
                (start.rangeMeters > 2.0 * target.rangeMeters ||
                    kotlin.math.abs(start.latitude - target.latitude) > 0.1 ||
                    kotlin.math.abs(start.longitude - target.longitude) > 0.1)
            if (planLanding) entry.controller.setFlightTarget(target)
            val anim = ValueAnimator.ofFloat(0f, 1f).apply {
                this.duration = duration
                interpolator = LinearInterpolator()
                addUpdateListener { a ->
                    if (entry.disposed) return@addUpdateListener
                    val t = a.animatedValue as Float
                    val dLon = ((target.longitude - start.longitude + 540.0) % 360.0) - 180.0
                    val dHead = ((target.headingDegrees - start.headingDegrees + 540.0) % 360.0) - 180.0
                    entry.controller.setCamera(NativeCameraSnapshot(
                        start.latitude + (target.latitude - start.latitude) * t,
                        start.longitude + dLon * t,
                        start.rangeMeters + (target.rangeMeters - start.rangeMeters) * t,
                        start.headingDegrees + dHead * t,
                        start.pitchDegrees + (target.pitchDegrees - start.pitchDegrees) * t,
                        start.rollDegrees + (target.rollDegrees - start.rollDegrees) * t,
                    ))
                }
                addListener(object : AnimatorListenerAdapter() {
                    override fun onAnimationEnd(animation: Animator) {
                        if (entry.cameraAnimator === animation) {
                            if (planLanding) entry.controller.setFlightTarget(null)
                            entry.cameraAnimator = null
                            if (!entry.disposed) emitCamera(entry)
                        }
                    }
                })
            }
            entry.cameraAnimator = anim
            anim.start()
        } else {
            entry.controller.setCamera(target)
        }
        emitCamera(entry)
    }

    private fun cancelCameraAnimation(entry: MapEntry) {
        entry.cameraAnimator?.cancel()
        entry.cameraAnimator = null
    }

    private fun project(entry: MapEntry, payload: JSONObject, requestId: String?) {
        val points = payload.optJSONArray("coordinates") ?: JSONArray().put(payload.optJSONArray("coordinate") ?: JSONArray())
        val out = JSONArray()
        val scale = cssScale(entry)
        for (i in 0 until points.length()) {
            val p = points.optJSONArray(i) ?: continue
            val lon = p.optDouble(0, Double.NaN); val lat = p.optDouble(1, Double.NaN)
            val res = entry.controller.projectCoordinate(lat, lon)
            out.put(if (res != null) JSONObject().put("x", res.first / scale).put("y", res.second / scale) else JSONObject.NULL)
        }
        send("result", entry.id, requestId, JSONObject().put("points", out))
    }

    private fun unproject(entry: MapEntry, payload: JSONObject, requestId: String?) {
        val points = payload.optJSONArray("points") ?: JSONArray().put(payload.optJSONObject("point") ?: payload)
        val out = JSONArray()
        val scale = cssScale(entry)
        for (i in 0 until points.length()) {
            val pt = points.optJSONObject(i) ?: continue
            val res = entry.controller.unprojectCoordinate((pt.optDouble("x", 0.0) * scale).toFloat(), (pt.optDouble("y", 0.0) * scale).toFloat())
            out.put(res?.let { JSONArray().put(it.second).put(it.first) } ?: JSONObject.NULL)
        }
        send("result", entry.id, requestId, JSONObject().put("coordinates", out))
    }

    private fun pick(entry: MapEntry, payload: JSONObject, requestId: String?) {
        val rect = payload.optJSONObject("rect")
        val scale = cssScale(entry)
        val x = ((rect?.optDouble("x") ?: payload.optDouble("x", Double.NaN)) * scale).toFloat()
        val y = ((rect?.optDouble("y") ?: payload.optDouble("y", Double.NaN)) * scale).toFloat()
        val w = ((rect?.optDouble("width", 0.0) ?: 0.0) * scale).toFloat()
        val h = ((rect?.optDouble("height", 0.0) ?: 0.0) * scale).toFloat()
        require(x.isFinite() && y.isFinite() && (x+w).isFinite() && (y+h).isFinite() && w >= 0 && h >= 0) { "拾取范围无效" }
        val coord = entry.controller.unprojectCoordinate(x, y)
        val rawIds = if (w > 0 || h > 0) entry.controller.pickObjectIds(android.graphics.RectF(x, y, x + w, y + h))
            else entry.controller.pickObjectIds(x, y, (14.0 * scale).toFloat())
        val ids = rawIds.mapNotNull { id ->
            when {
                id.startsWith("rg:") -> entry.geometryPicks[id] ?: entry.geometryPicks[id.substringBeforeLast(':')]
                id.startsWith("ro:") -> id.removePrefix("ro:")
                id.startsWith("tr:") -> "track:" + id.removePrefix("tr:")
                id.startsWith("shantu-photo:") -> "photo:" + id.removePrefix("shantu-photo:")
                else -> id
            }
        }.distinct()
        val coordJson = coord?.let { JSONArray().put(it.second).put(it.first) } ?: JSONObject.NULL
        emitEvent(entry.id, "pick", JSONObject().put("ids", JSONArray(ids)).put("coordinate", coordJson), requestId)
        send("result", entry.id, requestId, JSONObject().put("pending", false).put("ids", JSONArray(ids)).put("coordinate", coordJson))
    }

    private fun getElevation(entry: MapEntry, payload: JSONObject, requestId: String?) {
        val lat = payload.optDouble("latitude", Double.NaN)
        val lon = payload.optDouble("longitude", Double.NaN)
        val elev = if (lat.isFinite() && lon.isFinite()) entry.controller.getElevation(lat, lon) else null
        send("result", entry.id, requestId, JSONObject().put("elevation", elev ?: JSONObject.NULL).put("cached", elev != null))
    }

    private fun probeMapSource(entry: MapEntry, payload: JSONObject, requestId: String?) {
        val center = payload.optJSONArray("center")
        val lon = center?.optDouble(0, 104.06) ?: 104.06
        val lat = center?.optDouble(1, 30.67) ?: 30.67
        val zoom = payload.optDouble("zoom", 12.0)
        val sourceJson = payload.optJSONObject("source")
        val source = sourceJson?.let {
            NativeMapSourceCatalog.fromJson(JSONObject().put("maps", JSONArray().put(it))).sources.singleOrNull()
        } ?: entry.controller.currentCustomSource()
        val token = privateConfig.optString("tiandituKey").takeIf(String::isNotBlank)
        val rid = requestId ?: return
        hostScope.launch {
            val result = withContext(Dispatchers.IO) {
                probeNativeMapSource(
                    entry.controller.tileNetwork(), source, lat to lon, zoom,
                    if (source == null && token != null) { x, y, z -> tiandituTileUrl("img", x, y, z, token) } else null,
                    builtinDisplayName = if (source == null) "天地图影像" else null,
                )
            }
            if (!entry.disposed) {
                send("result", entry.id, rid, JSONObject()
                    .put("status", result.status).put("message", result.message)
                    .put("successes", result.successes).put("missing", result.missing)
                    .put("failures", result.failures).put("sampled", result.sampled)
                    .put("sourceName", result.sourceName).put("testedZoom", result.testedZoom ?: JSONObject.NULL)
                    .put("elapsedMs", result.elapsedMs).put("testedAtEpochMs", result.testedAtEpochMs))
            }
        }
    }

    private fun capture(entry: MapEntry, payload: JSONObject, requestId: String?) {
        val view = entry.controller.view
        if (Build.VERSION.SDK_INT < 24 || view !is SurfaceView || view.width <= 0 || view.height <= 0) {
            postError(requestId, entry.id, "capture_unavailable", "当前地图尚未就绪")
            return
        }
        val bmp = Bitmap.createBitmap(view.width, view.height, Bitmap.Config.ARGB_8888)
        PixelCopy.request(view, bmp, { code ->
            if (code == PixelCopy.SUCCESS && !entry.disposed) {
                val out = ByteArrayOutputStream()
                bmp.compress(Bitmap.CompressFormat.JPEG, 88, out)
                bmp.recycle()
                val dataUrl = "data:image/jpeg;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
                send("result", entry.id, requestId, JSONObject().put("dataUrl", dataUrl).put("width", view.width).put("height", view.height))
            } else {
                bmp.recycle()
                postError(requestId, entry.id, "capture_failed", "地图画面捕获失败")
            }
        }, main)
    }

    private fun publishRenderFrame(entry: MapEntry) {
        val mvpInfo = entry.controller.getWorldWindMvp() ?: return
        val (mvp, w, h) = mvpInfo
        if (w <= 0 || h <= 0 || mvp.size != 16) return
        val invMvp = invertColumnMajor4x4(mvp) ?: return
        val scale = cssScale(entry)
        val rect = entry.viewport?.optJSONObject("cssRect")
        val x = (rect?.optDouble("x", 0.0) ?: 0.0) * scale
        val y = (rect?.optDouble("y", 0.0) ?: 0.0) * scale
        val mvpArr = JSONArray().apply { mvp.forEach { put(it) } }
        val invArr = JSONArray().apply { invMvp.forEach { put(it) } }
        entry.renderFrameSequence++
        emitEvent(entry.id, "renderFrame", JSONObject()
            .put("sequence", entry.renderFrameSequence)
            .put("camera", cameraJson(entry))
            .put("viewProjection", mvpArr)
            .put("inverseViewProjection", invArr)
            .put("viewport", JSONObject().put("x", x).put("y", y).put("width", w).put("height", h))
            .put("cssScale", scale)
            .put("clipDepth", "minusOneToOne")
            .put("verticalExaggeration", 1.0)
            .put("terrainEnabled", entry.controller.isTerrainEnabled())
            .put("nativePhotoProjection", true)
            .put("demRevision", 1L)
            .put("snapRevision", 0L)
            .put("capturedAt", SystemClock.elapsedRealtime()))
    }

    private fun invertColumnMajor4x4(colMajor: DoubleArray): DoubleArray? {
        if (colMajor.size != 16 || colMajor.any { !it.isFinite() }) return null
        val rows = Array(4) { r ->
            DoubleArray(8) { c ->
                when {
                    c < 4 -> colMajor[c * 4 + r]
                    c - 4 == r -> 1.0
                    else -> 0.0
                }
            }
        }
        for (col in 0..3) {
            val pivotRow = (col..3).maxByOrNull { kotlin.math.abs(rows[it][col]) } ?: return null
            val pivot = rows[pivotRow][col]
            if (!pivot.isFinite() || kotlin.math.abs(pivot) < 1e-18) return null
            if (pivotRow != col) {
                val tmp = rows[col]; rows[col] = rows[pivotRow]; rows[pivotRow] = tmp
            }
            val div = rows[col][col]
            for (j in 0..7) rows[col][j] /= div
            for (r in 0..3) if (r != col) {
                val f = rows[r][col]
                for (j in 0..7) rows[r][j] -= f * rows[col][j]
            }
        }
        val out = DoubleArray(16) { idx -> rows[idx % 4][4 + idx / 4] }
        return if (out.all(Double::isFinite)) out else null
    }

    private fun applyOfflineDisplayPolicy(value: JSONObject?) {
        if (value == null) {
            com.shantu.nativeapp.map.NativeOfflineDisplayPolicy.reset()
            return
        }
        fun nullableString(key: String) = value.optString(key).takeIf { it.isNotBlank() && it != "null" }
        val templates = value.optJSONArray("vectorTileTemplates")?.let { array ->
            (0 until array.length()).mapNotNull { index -> array.optString(index).takeIf(String::isNotBlank) }.take(4)
        }.orEmpty()
        com.shantu.nativeapp.map.NativeOfflineDisplayPolicy.update(
            com.shantu.nativeapp.map.NativeOfflineDisplayPolicyState(
                version = value.optInt("version", 1),
                enabled = value.optBoolean("enabled"),
                packageId = nullableString("packageId"),
                sourceId = nullableString("sourceId"),
                provider = nullableString("provider"),
                vectorTileTemplates = templates,
            ),
        )
    }

    private fun emitCamera(entry: MapEntry) {
        entry.cameraRevision++
        emitEvent(entry.id, "camera", cameraJson(entry), extra = JSONObject().put("revision", entry.cameraRevision))
    }

    private fun cameraJson(entry: MapEntry): JSONObject {
        val cam = entry.controller.cameraSnapshot()
        val zoom = rangeToZoom(cam.rangeMeters, cam.latitude, cssHeight(entry))
        entry.controller.setMarkerZoom(zoom)
        return NativeBridgeCameraOrigin.annotate(JSONObject()
            .put("center", JSONArray().put(cam.longitude).put(cam.latitude))
            .put("zoom", zoom)
            .put("pitch", cam.pitchDegrees)
            .put("bearing", cam.headingDegrees)
            .put("detailZoom", zoom), entry.cameraOrigin.token)
    }

    private fun emitEvent(mapId: String, name: String, value: JSONObject, requestId: String? = null, extra: JSONObject? = null) {
        val body = JSONObject().put("name", name).put("value", value)
        extra?.keys()?.forEach { k -> body.put(k, extra.opt(k)) }
        send("event", mapId, requestId, body)
    }

    private fun send(type: String, mapId: String?, requestId: String?, payload: JSONObject) {
        if (closed || !trusted()) return
        val sid = sessionId ?: return
        val envelope = JSONObject().put("version", VERSION).put("sessionId", sid).put("type", type).put("payload", payload)
        if (mapId != null) envelope.put("mapId", mapId)
        if (requestId != null) envelope.put("requestId", requestId)
        val msg = envelope.toString()
        onMain { if (!closed && sessionId == sid && trusted()) runCatching { emit(msg) } }
    }

    private fun postError(requestId: String?, mapId: String?, code: String, message: String) {
        send("error", mapId, requestId, JSONObject().put("code", code).put("message", message))
    }

    private fun clearAllMaps() {
        specialtyHost?.close()
        specialtyHost = null
        cacheMapId = null
        browserCache?.close()
        browserCache = null
        NativeTileNetworkPool.installBrowserCacheReader(null)
        NativeOfflineDisplayPolicy.reset()
        assets.clearPending()
        maps.values.toList().forEach { removeMapEntry(it.id, it) }
        maps.clear()
    }

    private fun requireEntry(mapId: String) = maps[mapId] ?: throw IllegalArgumentException("地图尚未创建")
    private fun requireMapId(mapId: String?) = mapId?.takeIf(String::isNotBlank) ?: throw IllegalArgumentException("地图编号无效")
    private fun trusted() = runCatching(trustedForeground).getOrDefault(false)
    private fun cssScale(entry: MapEntry) = entry.viewport?.optDouble("cssScale", appContext.resources.displayMetrics.density.toDouble())
        ?.takeIf { it.isFinite() && it in 0.5..8.0 } ?: appContext.resources.displayMetrics.density.toDouble()
    private fun cssHeight(entry: MapEntry) = entry.viewport?.optJSONObject("cssRect")?.optDouble("height", 0.0) ?: 0.0
    private fun ready(detail: String) = JSONObject().put("status", "ready").put("detail", detail)
    private fun parseColor(text: String): Int = runCatching { Color.parseColor(text) }.getOrDefault(Color.rgb(208, 247, 107))

    private fun readPrivateConfig(): JSONObject = runCatching {
        appContext.assets.open("native-private-config.json").bufferedReader().use { JSONObject(it.readText()) }
    }.getOrDefault(JSONObject())

    private fun readCoordinates(array: JSONArray): List<Pair<Double, Double>> = buildList {
        for (i in 0 until array.length()) {
            val pt = array.optJSONArray(i) ?: continue
            val lon = pt.optDouble(0, Double.NaN); val lat = pt.optDouble(1, Double.NaN)
            if (lat.isFinite() && lon.isFinite() && lat in -90.0..90.0 && lon in -180.0..180.0) add(lat to lon)
        }
    }

    private fun zoomToRange(zoom: Double, latitude: Double, heightCss: Double): Double {
        val h = heightCss.coerceAtLeast(1.0)
        val span = WORLD_CIRCUMFERENCE * cos(latitude * PI / 180.0) * h / (512.0 * 2.0.pow(zoom.coerceIn(0.0, 22.0)))
        return span / (2.0 * tan(Math.toRadians(45.0) / 2.0))
    }

    private fun rangeToZoom(range: Double, latitude: Double, heightCss: Double): Double {
        if (!range.isFinite() || range <= 0.0) return 1.0
        val num = WORLD_CIRCUMFERENCE * cos(latitude * PI / 180.0) * heightCss.coerceAtLeast(1.0)
        return (ln(num / (512.0 * range * 2.0 * tan(Math.toRadians(45.0) / 2.0))) / ln(2.0)).coerceIn(0.0, 22.0)
    }

    private fun onMain(block: () -> Unit) {
        if (Looper.myLooper() == Looper.getMainLooper()) block() else main.post(block)
    }

    companion object {
        private const val VERSION = 1
        private const val MAX_MESSAGE_CHARS = 8 * 1024 * 1024
        private const val WORLD_CIRCUMFERENCE = 40_075_016.68557849

        /** Quick hardware probe: creates and immediately releases a Vulkan core handle. */
        fun isVulkanSupported(): Boolean {
            if (!ShantuVulkanNative.libraryLoaded) return false
            val h = runCatching { ShantuVulkanNative.nativeCreate() }.getOrDefault(0L)
            if (h == 0L) return false
            ShantuVulkanNative.nativeDestroy(h)
            return true
        }
    }
}
