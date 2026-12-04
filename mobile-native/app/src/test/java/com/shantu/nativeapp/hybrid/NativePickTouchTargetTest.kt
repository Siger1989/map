package com.shantu.nativeapp.hybrid

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import org.json.JSONArray
import org.json.JSONObject
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class NativePickTouchTargetTest {
    @Test fun asyncPickRepliesBelongOnlyToTheReleasedUncancelledTapGesture() {
        val gate = NativeTapCompletionGate()
        gate.begin(41L) // ACTION_DOWN
        assertEquals(false, gate.accepts(41L))
        gate.releaseTap(41L) // short ACTION_UP starts the asynchronous GPU pick
        assertEquals(true, gate.accepts(41L))

        gate.begin(43L) // next ACTION_DOWN invalidates the old reply
        assertEquals(false, gate.accepts(41L))
        assertEquals(false, gate.accepts(43L))
        gate.releaseTap(43L)
        assertEquals(true, gate.accepts(43L))

        gate.cancel(43L) // pointer down / ACTION_CANCEL invalidates an in-flight result
        assertEquals(false, gate.accepts(43L))
    }

    @Test fun normalizesOnlyKnownMarkersForReactDragAndTapWithoutChangingPhotoOrLineDelegates() {
        val ids=listOf("pin-a","shantu-object:pin-a","model-b","shantu-photo:p","geology:rock","shantu-bridge:route")
        assertEquals(listOf("shantu-object:pin-a","shantu-object:model-b","shantu-photo:p","geology:rock","shantu-bridge:route"),
            NativePickTouchTarget.normalizeMarkerIds(ids,setOf("pin-a","model-b")))
    }
    @Test fun createsCenteredFortyFourCssPixelTargetInPhysicalPixels() {
        val bounds = NativePickTouchTarget.centered(120f, 240f, 2.0)

        assertEquals(76f, bounds.left, 0.001f)
        assertEquals(196f, bounds.top, 0.001f)
        assertEquals(164f, bounds.right, 0.001f)
        assertEquals(284f, bounds.bottom, 0.001f)
        assertEquals(88f, bounds.right - bounds.left, 0.001f)
        assertEquals(88f, bounds.bottom - bounds.top, 0.001f)
    }

    @Test fun cssScaleOneKeepsTheSameCssTargetSize() {
        val bounds = NativePickTouchTarget.centered(50f, 70f, 1.0)
        assertEquals(44f, bounds.right - bounds.left, 0.001f)
        assertEquals(44f, bounds.bottom - bounds.top, 0.001f)
    }

    @Test fun selectedEditableTrackLineCanRequestNodeFallbackButExactToolsKeepPriority() {
        val state = JSONObject()
            .put("interaction", JSONObject().put("readOnly", false).put("drawingActive", false))
            .put("trackOverlay", JSONObject().put("editing", true).put("movableTrackId", "route-a"))
        val line = "shantu-bridge:{\"kind\":\"track\",\"trackId\":\"route-a\"}"
        assertEquals("route-a", NativePickTouchTarget.editableTrackLineFallbackId(listOf(line), state))
        assertNull(NativePickTouchTarget.editableTrackLineFallbackId(listOf(line, "shantu-object:pin-a"), state))
        assertNull(NativePickTouchTarget.editableTrackLineFallbackId(listOf(line), JSONObject(state.toString()).put("trackOverlay", JSONObject().put("editing", false).put("movableTrackId", "route-a"))))
        assertNull(NativePickTouchTarget.editableTrackLineFallbackId(listOf("shantu-bridge:{\"kind\":\"trackNode\",\"trackId\":\"route-a\",\"coordinate\":[1,2]}"), state))
    }

    @Test fun editableNodeFallbackReturnsOnlyCurrentRouteGpuCandidatesForTerrainAwareRanking() {
        val farther = "shantu-bridge:{\"kind\":\"trackNode\",\"trackId\":\"route-a\",\"coordinate\":[0.3,0]}"
        val tiedZ = "shantu-bridge:{\"kind\":\"trackNode\",\"trackId\":\"route-a\",\"coordinate\":[0.08,0]}"
        val tiedA = "shantu-bridge:{\"kind\":\"trackNode\",\"trackId\":\"route-a\",\"coordinate\":[-0.08,0]}"
        val otherRoute = "shantu-bridge:{\"kind\":\"trackNode\",\"trackId\":\"route-b\",\"coordinate\":[0,0]}"
        val ids = listOf(farther, tiedZ, otherRoute, tiedA)
        assertEquals(listOf(farther, tiedZ, tiedA), NativePickTouchTarget.editableNodeIds(ids + tiedZ, "route-a"))
        assertEquals(emptyList<String>(), NativePickTouchTarget.editableNodeIds(listOf(otherRoute, "invalid"), "route-a"))
    }

}
