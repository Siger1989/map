package com.shantu.nativeapp.hybrid

import earth.worldwind.draw.DrawableSurfaceShape
import earth.worldwind.frame.Frame
import earth.worldwind.render.RenderContext
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [28], manifest = Config.NONE)
class GlowSurfaceBatchTest {
    @Test fun ordinaryShapesCannotAdoptGlowOrReplaceItAfterReuse() {
        val rc = RenderContext()
        val queue = Frame().drawableQueue
        repeat(3) { round ->
            rc.drawableQueue = queue
            val pool = rc.getDrawablePool(DrawableSurfaceShape.KEY)
            fun surface(order: Double) = DrawableSurfaceShape.obtain(pool).also {
                it.isDynamic = true
                rc.offerSurfaceDrawable(it, order)
            }
            val a = surface(if (round % 2 == 0) 1.0 else 0.0)
            GlowSurfaceBatch.delimit(rc)
            val line1 = surface(GlowSurfaceBatch.ORDER)
            GlowSurfaceBatch.delimit(rc)
            val line2 = surface(GlowSurfaceBatch.ORDER)
            val b = surface(if (round % 2 == 0) 0.0 else 1.0)
            queue.sortDrawables()
            assertEquals(6, queue.count)
            assertSame(if (round % 2 == 0) b else a, queue.pollDrawable())
            assertSame(GlowSurfaceBatch, queue.pollDrawable())
            assertSame(line1, queue.pollDrawable())
            assertSame(line2, queue.pollDrawable())
            assertSame(GlowSurfaceBatch, queue.pollDrawable())
            assertSame(if (round % 2 == 0) a else b, queue.pollDrawable())
            queue.clearDrawables()
            rc.reset()
        }
        rc.drawableQueue = queue
        rc.isPickMode = true
        GlowSurfaceBatch.delimit(rc)
        assertEquals(0, queue.count)
    }
}
