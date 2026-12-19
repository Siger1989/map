package com.shantu.nativeapp.vulkan

import com.shantu.nativeapp.hybrid.NativeGeologySettings
import org.json.JSONObject

/** Selects the Neo map host only while a render state needs WorldWind-only layers and interaction. */
internal object VulkanSectionMode {
    fun requiresNeo(state: JSONObject): Boolean {
        // Local archives and package display need Neo's archive reader and vector cache.
        val source = state.optJSONObject("mapSource")
        if ((source != null && !source.isNull("id") && source.optString("kind", "online") != "online") ||
            state.optJSONObject("offlineDisplayPolicy")?.optBoolean("enabled") == true) return true
        val settings = state.optJSONObject("settings") ?: JSONObject()
        val interaction = state.optJSONObject("interaction")
        val snapping = interaction?.optBoolean("drawingActive") == true &&
            (interaction.optBoolean("roadSnapping") || interaction.optBoolean("riverSnapping"))
        val sectionEnabled = state.optJSONObject("section")?.optBoolean("enabled", false) == true
        if (NativeGeologySettings.enabled(settings) || sectionEnabled || snapping ||
            state.optBoolean("sectionEditing") || state.optJSONObject("trackOverlay")?.optBoolean("editing") == true) return true
        val sections = state.optJSONArray("sectionItems")
        for (i in 0 until (sections?.length() ?: 0)) {
            if (sections?.optJSONObject(i)?.optJSONObject("settings")?.optBoolean("enabled") == true) return true
        }
        val markers = state.optJSONArray("annotations")
        for (i in 0 until (markers?.length() ?: 0)) {
            val marker = markers?.optJSONObject(i) ?: continue
            if (marker.optBoolean("visible", true) && marker.optString("kind", "pin") != "pin") return true
        }
        // The fast path draws lines but does not render node handles, text, or turn arrows.
        val geometry = state.optJSONObject("renderGeometry") ?: return false
        for (group in listOf("tracks", "routes", "guidance", "transient", "cad")) {
            val features = geometry.optJSONObject(group)?.optJSONArray("features") ?: continue
            if (group == "cad" && features.length() > 0) return true
            for (index in 0 until features.length()) {
                val feature = features.optJSONObject(index) ?: continue
                val type = feature.optJSONObject("geometry")?.optString("type")
                if (type != "LineString" && type != "MultiLineString") return true
            }
        }
        return false
    }
}
