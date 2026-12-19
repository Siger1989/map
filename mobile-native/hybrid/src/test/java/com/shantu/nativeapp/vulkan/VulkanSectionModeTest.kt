package com.shantu.nativeapp.vulkan

import org.json.JSONObject
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [28], manifest = Config.NONE)
class VulkanSectionModeTest {
    @Test fun disabledAndMissingSettingsStayOnVulkan() {
        assertFalse(VulkanSectionMode.requiresNeo(JSONObject()))
        assertFalse(VulkanSectionMode.requiresNeo(JSONObject().put("settings", JSONObject()
            .put("geology", false).put("geologyEnabled", false))))
        assertFalse(VulkanSectionMode.requiresNeo(JSONObject().put("section", JSONObject().put("enabled", false))))
    }

    @Test fun enabledGeologyUsesNeoAndLegacyAliasIsSupported() {
        assertTrue(VulkanSectionMode.requiresNeo(JSONObject().put("settings", JSONObject().put("geology", true))))
        assertTrue(VulkanSectionMode.requiresNeo(JSONObject().put("settings", JSONObject().put("geologyEnabled", true))))
    }

    @Test fun explicitDisabledAliasOverridesLegacyGeologyFlag() {
        assertFalse(VulkanSectionMode.requiresNeo(JSONObject().put("settings", JSONObject()
            .put("geologyEnabled", false).put("geology", true))))
    }

    @Test fun enabledSectionUsesNeoWithoutAffectingOtherMapState() {
        val firstMap = JSONObject().put("section", JSONObject().put("enabled", true))
        val secondMap = JSONObject().put("settings", JSONObject().put("geology", false))
        assertTrue(VulkanSectionMode.requiresNeo(firstMap))
        assertFalse(VulkanSectionMode.requiresNeo(secondMap))
    }

    @Test fun snappingAppliesOnlyDuringDrawing() {
        val interaction = JSONObject().put("roadSnapping", true)
        val state = JSONObject().put("interaction", interaction)
        assertFalse(VulkanSectionMode.requiresNeo(state))
        interaction.put("drawingActive", true)
        assertTrue(VulkanSectionMode.requiresNeo(state))
        interaction.put("roadSnapping", false).put("riverSnapping", true)
        assertTrue(VulkanSectionMode.requiresNeo(state))
    }

    @Test fun editingAndSavedSectionsUseExistingTools() {
        assertTrue(VulkanSectionMode.requiresNeo(JSONObject("""{"sectionItems":[{"settings":{"enabled":true}}]}""")))
        assertTrue(VulkanSectionMode.requiresNeo(JSONObject("""{"trackOverlay":{"editing":true}}""")))
        assertFalse(VulkanSectionMode.requiresNeo(JSONObject("""{"annotations":[{"kind":"pin"},{"kind":"box","visible":false}]}""")))
        assertTrue(VulkanSectionMode.requiresNeo(JSONObject("""{"annotations":[{"kind":"box"}]}""")))
    }

    @Test fun lineOnlyTracksStayOnVulkanUntilHandlesAppear() {
        val state = JSONObject("""{"renderGeometry":{"tracks":{"features":[{"geometry":{"type":"LineString"}}]}}}""")
        assertFalse(VulkanSectionMode.requiresNeo(state))
        state.getJSONObject("renderGeometry").getJSONObject("tracks").getJSONArray("features")
            .put(JSONObject("""{"geometry":{"type":"Point"}}"""))
        assertTrue(VulkanSectionMode.requiresNeo(state))
    }

    @Test fun localArchivesAndCacheOnlyPolicyUseTheOriginalReader() {
        assertTrue(VulkanSectionMode.requiresNeo(JSONObject("""{"mapSource":{"id":"base","kind":"mbtiles"}}""")))
        assertTrue(VulkanSectionMode.requiresNeo(JSONObject("""{"offlineDisplayPolicy":{"enabled":true}}""")))
        assertFalse(VulkanSectionMode.requiresNeo(JSONObject("""{"mapSource":{"id":"base","kind":"online"}}""")))
    }
}
