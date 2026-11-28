package com.guanyun.weather

import android.content.Context
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [30], manifest = Config.NONE)
class RecordedTrackArchiveTest {
    private val context: Context = RuntimeEnvironment.getApplication()
    private val archiveFile get() = context.filesDir.resolve("saved-tracks-v1.json")

    @Before fun clearArchive() = removeArchiveFiles()
    @After fun removeArchiveFiles() {
        listOf(archiveFile, archiveFile.resolveSibling("saved-tracks-v1.json.bak"), archiveFile.resolveSibling("saved-tracks-v1.json.new"))
            .forEach { if (it.isDirectory) it.deleteRecursively() else it.delete() }
    }

    @Test fun atomicArchiveHandlesLargeReadReopenEmptyAndFailedWrite() {
        assertNull("missing archive leaves Web Storage authoritative", RecordedTrackArchive.read(context))

        val item = "{\"name\":\"${"x".repeat(900)}\"}"
        val large = (0 until 7000).joinToString(prefix = "[", postfix = "]", separator = ",") { item }
        assertTrue("fixture exceeds the former Web Storage limit", large.toByteArray(Charsets.UTF_8).size > 5 * 1024 * 1024)
        assertTrue("large archive writes atomically", RecordedTrackArchive.write(context, large))

        // The production reader creates a new AtomicFile wrapper on each call.
        assertEquals("large archive survives a fresh read", large, RecordedTrackArchive.read(context))

        val emptyWrite = RecordedTrackArchive.write(context, "[]")
        val emptyRead = RecordedTrackArchive.read(context)
        assertEquals("empty archive read length", 2, emptyRead?.length)
        assertTrue("empty saved collection is a real archive", emptyWrite)
        assertEquals("empty archive stays authoritative", "[]", emptyRead)
        assertFalse("invalid replacement is rejected", RecordedTrackArchive.write(context, "not-json"))
        assertEquals("failed replacement does not revive the old large archive", "[]", RecordedTrackArchive.read(context))

        archiveFile.writeText("")
        assertEquals("present but empty archive is distinct from an absent archive", "", RecordedTrackArchive.read(context))
    }
}
