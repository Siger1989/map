package com.guanyun.weather

import android.content.Context
import android.os.ParcelFileDescriptor
import android.provider.OpenableColumns
import android.util.Base64
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import java.io.File
import java.io.FileNotFoundException

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [30], manifest = Config.NONE)
class RouteShareProviderVideoTest {
    private val context: Context = RuntimeEnvironment.getApplication()

    @Test fun archiveTransferVideoShareIsTypedNamedSizedAndReadOnly() {
        val fixture = byteArrayOf(
            0, 0, 0, 12, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d,
        )
        val pending = File(context.cacheDir, "archive-pending")
        val transfer = ArchiveTransfer(pending)
        val name = "Shantu-sky-journey-1.mp4"
        val started = transfer.begin(name, fixture.size)
        require(started.startsWith("ok:"))
        val token = started.removePrefix("ok:")
        assertEquals("ok", transfer.append(token, 0, Base64.encodeToString(fixture, Base64.NO_WRAP)))
        val completed = transfer.finish(token)

        val provider = Robolectric.buildContentProvider(RouteShareProvider::class.java).create().get()
        try {
            val uri = RouteShareProvider.prepareFile(context, completed, "mp4")
            assertEquals("video/mp4", provider.getType(uri))
            val query = requireNotNull(provider.query(uri, null, null, null, null))
            query.use { cursor ->
                assertEquals(1, cursor.count)
                cursor.moveToFirst()
                assertTrue(cursor.getString(cursor.getColumnIndexOrThrow(OpenableColumns.DISPLAY_NAME)).endsWith(".mp4"))
                assertEquals(fixture.size.toLong(), cursor.getLong(cursor.getColumnIndexOrThrow(OpenableColumns.SIZE)))
            }
            ParcelFileDescriptor.AutoCloseInputStream(provider.openFile(uri, "r")).use { input ->
                assertArrayEquals(fixture, input.readBytes())
            }
            assertThrows(FileNotFoundException::class.java) { provider.openFile(uri, "rw") }
        } finally {
            listOf(pending, File(context.cacheDir, "route-shares")).forEach { if (it.exists()) it.deleteRecursively() }
        }
    }
}
