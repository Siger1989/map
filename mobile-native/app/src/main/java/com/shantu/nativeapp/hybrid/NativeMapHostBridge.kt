package com.shantu.nativeapp.hybrid

import android.view.View
import org.json.JSONObject

/** Common host interface shared by WorldWind (`NativeReactMapHost`) and Vulkan (`ShantuVulkanMapHost`). */
interface NativeMapHostBridge : AutoCloseable {
    fun handleMessage(rawJson: String)
    fun onHostResume()
    fun onHostPause()
    fun invalidateSession()
    fun mapTarget(mapId: String): View?
    fun mapFrameSequence(mapId: String): Long?
    fun inspectMapDiagnostics(): JSONObject
}
