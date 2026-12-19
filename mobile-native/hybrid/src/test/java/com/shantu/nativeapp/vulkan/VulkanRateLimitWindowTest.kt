package com.shantu.nativeapp.vulkan

import org.junit.Assert.assertEquals
import org.junit.Test

class VulkanRateLimitWindowTest {
    @Test fun oneBurstConsumesOneWindow() {
        val gate = VulkanRateLimitWindow()
        assertEquals(6_000L, gate.limited(100, 200))
        repeat(7) { assertEquals(0L, gate.limited(110, 220L + it)) }
        assertEquals(6_200L, gate.untilMs)
        gate.succeeded(115)
        assertEquals(0L, gate.limited(120, 6_310))
        assertEquals(15_000L, gate.limited(6_200, 6_330))
        assertEquals(30_000L, gate.limited(21_330, 21_400))
    }

    @Test fun successAfterCooldownResetsEscalation() {
        val gate = VulkanRateLimitWindow()
        gate.limited(1, 100)
        gate.succeeded(6_100)
        assertEquals(6_000L, gate.limited(6_110, 6_120))
    }
}
