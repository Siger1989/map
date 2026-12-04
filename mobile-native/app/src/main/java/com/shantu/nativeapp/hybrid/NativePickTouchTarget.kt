package com.shantu.nativeapp.hybrid

import org.json.JSONObject

/** Physical-pixel bounds for the native GPU fallback used by small map objects. */
internal object NativePickTouchTarget {
    const val MINIMUM_CSS_SIZE = 44.0

    data class Bounds(val left: Float, val top: Float, val right: Float, val bottom: Float)

    /** Legacy native picks use bare IDs; the React gesture adapter uses typed object delegates. */
    fun normalizeMarkerIds(ids: List<String>, annotationIds: Set<String>): List<String> =
        ids.map { if (it in annotationIds && !it.startsWith("shantu-object:")) "shantu-object:$it" else it }.distinct()

    fun centered(x: Float, y: Float, cssScale: Double): Bounds {
        require(x.isFinite() && y.isFinite() && cssScale.isFinite() && cssScale > 0.0)
        val halfSizePx = (MINIMUM_CSS_SIZE * cssScale / 2.0).toFloat()
        return Bounds(x - halfSizePx, y - halfSizePx, x + halfSizePx, y + halfSizePx)
    }

    /** Only broaden an exact selected-route line hit while its nodes are editable. */
    fun editableTrackLineFallbackId(exactIds: List<String>, renderState: JSONObject): String? {
        val trackId = editableTrackId(renderState) ?: return null
        if (exactIds.any { trackNodeId(it) == trackId }) return null
        val selectedLineHits = exactIds.filter { trackIdFor(it, "track") == trackId }
        if (selectedLineHits.isEmpty()) return null
        // Exact markers, photos, areas, sections, or another track retain precedence.
        if (exactIds.any { !it.startsWith("geology:") && trackIdFor(it, "track") != trackId }) return null
        return trackId
    }

    fun editableTrackId(renderState: JSONObject): String? {
        val interaction = renderState.optJSONObject("interaction") ?: return null
        if (interaction.optBoolean("readOnly") || interaction.optBoolean("drawingActive")) return null
        val trackOverlay = renderState.optJSONObject("trackOverlay") ?: return null
        if (!trackOverlay.optBoolean("editing")) return null
        return trackOverlay.optString("movableTrackId").takeIf { it.isNotBlank() && it != "null" }
    }

    /** Rank these in React using its terrain-aware frame projection, never altitude-zero projection. */
    fun editableNodeIds(ids: List<String>, trackId: String): List<String> =
        ids.distinct().filter { trackNodeId(it) == trackId }

    private fun trackNodeId(id: String): String? = metadata(id)
        ?.takeIf { it.optString("kind") == "trackNode" }
        ?.optString("trackId")?.takeIf { it.isNotBlank() && it != "null" }

    private fun trackIdFor(id: String, kind: String): String? = metadata(id)
        ?.takeIf { it.optString("kind") == kind }
        ?.optString("trackId")?.takeIf { it.isNotBlank() && it != "null" }

    private fun metadata(id: String): JSONObject? {
        if (!id.startsWith("shantu-bridge:")) return null
        return runCatching { JSONObject(id.removePrefix("shantu-bridge:")) }.getOrNull()
    }
}
