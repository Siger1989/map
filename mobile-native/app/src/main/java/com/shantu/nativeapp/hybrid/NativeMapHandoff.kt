package com.shantu.nativeapp.hybrid

import com.shantu.nativeapp.map.NativeCameraSnapshot
import org.json.JSONObject

/** Only transfer the live pose and identity. Rebuild layers from the complete new render state. */
internal data class NativeMapHandoff(
    val ownerToken: String?, val ownerGeneration: Long, val viewport: JSONObject?,
    val pendingCamera: JSONObject?, val previousState: JSONObject,
    val cameraRevision: Long, val frames: Long, val sequence: Long, val origin: NativeBridgeCameraOrigin,
    val pose: NativeCameraSnapshot,
) {
    fun owner() = JSONObject().put("ownerToken", ownerToken).put("ownerGeneration", ownerGeneration)
    fun cameraState() = JSONObject().put("camera",
        previousState.optJSONObject("camera") ?: previousState.optJSONObject("initialCamera"))
}
