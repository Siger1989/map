package com.guanyun.weather

import android.content.Intent
import android.graphics.Color
import android.view.MotionEvent
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.WebView
import android.widget.FrameLayout
import com.shantu.nativeapp.hybrid.NativeMapHostBridge
import com.shantu.nativeapp.hybrid.NativeReactMapHost
import com.shantu.nativeapp.hybrid.NativeReactOverlay
import com.shantu.nativeapp.hybrid.NativeReactTouchRouter
import com.shantu.nativeapp.map.NativeTileNetworkPool
import com.shantu.nativeapp.vulkan.ShantuVulkanMapHost

/** Keeps the existing Java system bridge and React UI; replaces only the map surface. */
class NativeReactActivity : MainActivity() {
    private var maps: NativeMapHostBridge? = null
    private var overlay: NativeReactOverlay? = null
    private var content: WebView? = null
    private var mapSurfaceRoot: FrameLayout? = null
    private var floatingNavigation: FloatingNavigationBridge? = null
    private var skyCamera: SkyCameraBridge? = null
    private var recordingSystem: RecordingSystemBridge? = null
    private var socialNotifications: SocialNotifications? = null
    private var tripLinkage: TripLinkageBridge? = null

    override fun createContentRoot(): FrameLayout = object : FrameLayout(this) {
        override fun dispatchTouchEvent(event: MotionEvent): Boolean {
            val surface = mapSurfaceRoot
            if (surface != null && skyCamera?.isActive != true) {
                val local = MotionEvent.obtain(event)
                local.offsetLocation(-surface.left.toFloat(), -surface.top.toFloat())
                val consumed = try { this@NativeReactActivity.overlay?.dispatchGesture(local) == true } finally { local.recycle() }
                if (consumed) return true
            }
            return super.dispatchTouchEvent(event)
        }
    }

    override fun onContentReady(root: FrameLayout, content: WebView) {
        this.content = content
        FloatingRecordingCoordinator.install(this)
        // Isolated probe only; production package and existing Android host are unaffected.
        if (packageName == "com.shantu.hybridprobe" && applicationInfo.flags and android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE != 0) {
            WebView.setWebContentsDebuggingEnabled(true)
        }
        val app = applicationContext
        NativeTileNetworkPool.installOfflineReader { url -> HybridOfflineTiles.lookup(app, url) }
        NativeTileNetworkPool.installOfflinePackageMembership { id, url -> HybridOfflineTiles.containsPackageUrl(app, id, url) }
        val mapRoot = FrameLayout(this).apply { setBackgroundColor(Color.TRANSPARENT) }
        mapSurfaceRoot = mapRoot
        root.addView(mapRoot, 0, FrameLayout.LayoutParams(-1, -1))
        overlay = NativeReactOverlay.create(content, mapRoot,
            NativeReactTouchRouter.MapTargetLookup { id -> maps?.mapTarget(id) },
            { id -> maps?.mapFrameSequence(id) })
        val emitBridge: (String) -> Unit = { json ->
            runOnUiThread {
                if (trustedForeground()) content.evaluateJavascript(
                    "window.dispatchEvent(new CustomEvent('shantu:native-map',{detail:$json}))", null)
            }
        }
        val globalBridge: (String, org.json.JSONObject) -> Boolean = { command, payload ->
            when (command) {
                "uiRegions" -> { overlay?.handleUiRegions(payload); true }
                "viewport" -> { overlay?.updateMapViewports(payload); true }
                else -> false
            }
        }
        val useVulkan = runCatching { resources.getBoolean(com.shantu.nativeapp.R.bool.shantu_vulkan_engine) }.getOrDefault(false) &&
            ShantuVulkanMapHost.isVulkanSupported()
        maps = if (useVulkan) {
            ShantuVulkanMapHost(this, mapRoot, emitBridge, { trustedForeground() }, globalBridge)
        } else {
            NativeReactMapHost(this, mapRoot, emitBridge, { trustedForeground() }, globalBridge)
        }
        content.addJavascriptInterface(object {
            @JavascriptInterface fun inspectUiRegions(): String =
                if (packageName == "com.shantu.hybridprobe") {
                    val regions = overlay?.inspectRegions() ?: org.json.JSONObject()
                    regions.put("mapDiagnostics", maps?.inspectMapDiagnostics() ?: org.json.JSONObject())
                    regions.toString()
                } else "{}"
            @JavascriptInterface fun postMessage(json: String) {
                // NativeReactMapHost validates origin/foreground, session and version
                // again on the UI thread before processing or forwarding a command.
                maps?.handleMessage(json)
            }
        }, "ShantuNativeMap")
        content.addJavascriptInterface(SocialLocationService.Bridge(this), SocialLocationService.BRIDGE_NAME)
        socialNotifications = SocialNotifications(this).also {
            it.accept(intent)
            content.addJavascriptInterface(it, "ShantuChatNotifications")
        }
        skyCamera = SkyCameraBridge(this, root, content) { covered ->
            mapRoot.visibility = if (covered) View.INVISIBLE else View.VISIBLE
        }.also {
            content.addJavascriptInterface(it, SkyCameraBridge.JS_NAME)
        }
        floatingNavigation = FloatingNavigationBridge(this, content).also {
            content.addJavascriptInterface(it, FloatingNavigationBridge.JS_NAME)
        }
        recordingSystem = RecordingSystemBridge(this, content).also {
            content.addJavascriptInterface(it, RecordingSystemBridge.JS_NAME)
            if (intent?.action == RecordingTileService.ACTION_OPEN_RECORDING) it.requestOpenRecording()
        }
        tripLinkage = TripLinkageBridge(this, content).also {
            content.addJavascriptInterface(it, TripLinkageBridge.JS_NAME)
            it.acceptIntent(intent)
        }
    }

    override fun onContentPageStarted(url: String?) {
        skyCamera?.stopPage()
        floatingNavigation?.onPageStarted(url)
        overlay?.clearPage()
        maps?.invalidateSession()
    }
    override fun onContentInsets(keyboardVisible: Boolean) { overlay?.setImeVisible(keyboardVisible) }
    override fun onResume() {
        super.onResume()
        socialNotifications?.resume()
        skyCamera?.onResume()
        floatingNavigation?.onHostResume()
        FloatingRecordingCoordinator.onHostResume(this)
        recordingSystem?.onResume()
        maps?.onHostResume()
        overlay?.setForeground(true)
        // A permission/system sheet can reject region updates while backgrounded.
        // Re-publish current DOM geometry even when the layout did not change.
        if (trustedForeground()) content?.evaluateJavascript(
            "window.dispatchEvent(new Event('shantu:native-map-resume'))", null)
        if (trustedForeground()) content?.evaluateJavascript(
            "window.dispatchEvent(new Event('shantu:floating-navigation'))", null)
    }
    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        socialNotifications?.accept(intent)
        if (trustedForeground()) content?.evaluateJavascript("window.dispatchEvent(new Event('shantu:chat-notification'))", null)
        if (intent.action == RecordingTileService.ACTION_OPEN_RECORDING) recordingSystem?.requestOpenRecording()
        tripLinkage?.acceptIntent(intent)
    }
    override fun onPause() {
        socialNotifications?.pause()
        skyCamera?.onPause()
        overlay?.setForeground(false)
        FloatingRecordingCoordinator.onHostPause(this)
        floatingNavigation?.onHostPause()
        maps?.onHostPause()
        super.onPause()
    }
    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        skyCamera?.onPermissionResult(requestCode, grantResults)
        floatingNavigation?.onRequestPermissionsResult(requestCode, permissions, grantResults)
        FloatingRecordingCoordinator.onRequestPermissionsResult(requestCode)
        tripLinkage?.onRequestPermissionsResult(requestCode, grantResults)
    }
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: android.content.Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        floatingNavigation?.onActivityResult(requestCode)
    }
    override fun onDestroy() {
        socialNotifications?.close(); socialNotifications = null
        content?.removeJavascriptInterface("ShantuChatNotifications")
        skyCamera?.close(); skyCamera = null
        content?.removeJavascriptInterface(SkyCameraBridge.JS_NAME)
        floatingNavigation?.close(); floatingNavigation = null
        maps?.close(); maps = null
        overlay?.close(); overlay = null
        mapSurfaceRoot = null
        content?.removeJavascriptInterface("ShantuNativeMap")
        content?.removeJavascriptInterface(RecordingSystemBridge.JS_NAME); recordingSystem = null
        tripLinkage?.close(); tripLinkage = null
        content?.removeJavascriptInterface(TripLinkageBridge.JS_NAME)
        content?.removeJavascriptInterface(FloatingNavigationBridge.JS_NAME); content = null
        super.onDestroy()
    }
}
