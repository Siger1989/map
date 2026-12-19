package com.shantu.nativeapp.vulkan

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class VulkanWantedTileSnapshotTest {
    @Test
    fun `current image demand includes active entries from non consuming poll`() {
        val snapshot = VulkanWantedTileSnapshot()
        assertTrue(snapshot.wants("0:7:14/8202/5412"))
        snapshot.publish(VulkanWantedTileSnapshot.Batch(2, 256).apply { add("0:7:14/8201/5412") })

        assertTrue(snapshot.wants("0:7:14/8201/5412"))
        assertFalse(snapshot.wants("0:7:14/8202/5412"))
        assertFalse(snapshot.wants("1:7:14/8201/5412"))
    }

    @Test
    fun `labels and imagery at the same coordinates expire independently`() {
        val snapshot = VulkanWantedTileSnapshot()
        val image = "0:7:16/51000/26000"
        val label = "1:7:16/51000/26000"
        snapshot.publish(VulkanWantedTileSnapshot.Batch(2, 256).apply { add(image); add(label) })
        assertTrue(snapshot.wants(image))
        assertTrue(snapshot.wants(label))
        snapshot.publish(VulkanWantedTileSnapshot.Batch(1, 256).apply { add(image) })
        assertTrue(snapshot.wants(image))
        assertFalse(snapshot.wants(label))
    }

    @Test
    fun `truncated poll fails open and does not invalidate center demand`() {
        val snapshot = VulkanWantedTileSnapshot()
        snapshot.publish(VulkanWantedTileSnapshot.Batch(1, 1))

        assertTrue(snapshot.wants("0:3:14/9999/9999"))
    }

    @Test
    fun `complete empty poll rejects stale demand and generation changes keys`() {
        val snapshot = VulkanWantedTileSnapshot()
        snapshot.publish(VulkanWantedTileSnapshot.Batch(1, 256).apply { add("0:3:14/8201/5412") })
        assertTrue(snapshot.wants("0:3:14/8201/5412"))
        assertFalse(snapshot.wants("0:4:14/8201/5412"))
        snapshot.publish(VulkanWantedTileSnapshot.Batch(0, 256))

        assertFalse(snapshot.wants("0:3:14/8201/5412"))
        assertFalse(snapshot.wants("0:4:14/8201/5412"))
    }
}
