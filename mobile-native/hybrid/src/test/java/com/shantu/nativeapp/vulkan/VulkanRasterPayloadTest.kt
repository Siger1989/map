package com.shantu.nativeapp.vulkan

import android.graphics.Bitmap
import com.shantu.nativeapp.map.isValidRasterTileImage
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.ByteArrayOutputStream

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [28], manifest = Config.NONE)
class VulkanRasterPayloadTest {
    @Test fun invalidResponsesAreNotRasterCacheEntries() {
        assertFalse(isValidRasterTileImage("{\"status\":\"error\",\"code\":302010}".toByteArray()))
        assertFalse(isValidRasterTileImage(byteArrayOf(1, 2, 3, 4)))
        assertTrue(isTiandituRateLimitPayload("{\"code\":302010}".toByteArray(), "application/json"))
        assertFalse(isTiandituRateLimitPayload(ByteArray(70 * 1024) { '2'.code.toByte() }, "application/json"))
    }

    @Test fun transparentRasterTilesRemainValid() {
        val bitmap = Bitmap.createBitmap(8, 8, Bitmap.Config.ARGB_8888)
        val bytes = ByteArrayOutputStream().use { out ->
            bitmap.compress(Bitmap.CompressFormat.PNG, 100, out)
            out.toByteArray()
        }
        bitmap.recycle()
        assertTrue(isValidRasterTileImage(bytes))
        assertFalse(isTiandituRateLimitPayload(bytes, "image/png"))
    }
}
