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
        assertEquals(VulkanRateLimitWindow.Request.PROBE, gate.acquire(6_200))
        assertEquals(15_000L, gate.limited(6_201, 6_330))
        assertEquals(VulkanRateLimitWindow.Request.PROBE, gate.acquire(21_330))
        assertEquals(30_000L, gate.limited(21_331, 21_400))
    }

    @Test fun cooldownAllowsOnlyOneProbeUntilValidSuccess() {
        val gate = VulkanRateLimitWindow()
        gate.limited(1, 100)
        assertEquals(VulkanRateLimitWindow.Request.BLOCKED, gate.acquire(6_099))
        assertEquals(VulkanRateLimitWindow.Request.PROBE, gate.acquire(6_100))
        repeat(8) { assertEquals(VulkanRateLimitWindow.Request.BLOCKED, gate.acquire(6_100)) }
        gate.probeSucceeded()
        assertEquals(VulkanRateLimitWindow.Request.NORMAL, gate.acquire(6_100))
        assertEquals(6_000L, gate.limited(6_101, 6_200))
    }

    @Test fun failedOrCancelledProbeCanRetryWithoutOpeningBurst() {
        val gate = VulkanRateLimitWindow()
        gate.limited(1, 100)
        assertEquals(VulkanRateLimitWindow.Request.PROBE, gate.acquire(6_100))
        gate.probeFailed(6_100)
        repeat(8) { assertEquals(VulkanRateLimitWindow.Request.BLOCKED, gate.acquire(6_100)) }
        assertEquals(VulkanRateLimitWindow.Request.BLOCKED, gate.acquire(7_099))
        assertEquals(VulkanRateLimitWindow.Request.PROBE, gate.acquire(7_100))
        gate.probeFailed(7_100)
        assertEquals(VulkanRateLimitWindow.Request.PROBE, gate.acquire(8_100))
        gate.probeSucceeded()
        assertEquals(VulkanRateLimitWindow.Request.NORMAL, gate.acquire(8_100))
    }

    @Test fun retryAfterSecondsExtendsSharedBackoff() {
        val gate = VulkanRateLimitWindow()
        val retryAfterMs = retryAfterMillis("45")
        assertEquals(45_000L, retryAfterMs)
        assertEquals(45_000L, gate.limited(1, 100, retryAfterMs = retryAfterMs))
        assertEquals(45_100L, gate.untilMs)
        assertEquals(VulkanRateLimitWindow.Request.BLOCKED, gate.acquire(45_099))
        assertEquals(VulkanRateLimitWindow.Request.PROBE, gate.acquire(45_100))
        assertEquals(0L, retryAfterMillis("invalid"))
    }
}
