package com.guanyun.weather

import android.Manifest
import android.content.Context
import android.content.Intent
import android.location.Location
import android.database.sqlite.SQLiteDatabase
import org.json.JSONArray
import org.json.JSONObject
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.RuntimeEnvironment

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [30], manifest = Config.NONE)
class RecordingRecoveryTest {
    private val context: Context = RuntimeEnvironment.getApplication()
    private val recordingId = "recording-recovery-test-id"

    @Before fun resetStoreAndWriteInterruptedRecording() {
        resetStoreInMemory()
        context.deleteDatabase("recording-v2.db")
        setActiveSessionId(null)
        shadowOf(RuntimeEnvironment.getApplication()).grantPermissions(Manifest.permission.ACCESS_FINE_LOCATION)
        context.filesDir.resolve("recording-v1.json").writeText(interruptedRecording().toString())
    }

    @After fun stopController() {
        resetStoreInMemory()
        setActiveSessionId(null)
    }

    @Test fun stickyRestartRecoversWithoutAddingGapBreaksAndContinuesSameLine() {
        val controller = Robolectric.buildService(RecordingService::class.java).create()
        try {
            val result = controller.get().onStartCommand(null, 0, 1)
            assertEquals(RecordingService.START_STICKY, result)
            assertTrue(RecordingStore.isRecording(context))

            val snapshot = JSONObject(RecordingStore.snapshot(context))
            assertEquals(recordingId, snapshot.getString("id"))
            assertEquals("recording", snapshot.getString("phase"))
            val segments = snapshot.getJSONArray("segments")
            assertEquals("recovery keeps the original segment", 1, segments.length())
            assertEquals("recovery does not invent a point", 1, segments.getJSONArray(0).length())

            RecordingStore.add(context, location(103.00008, 30.00008, System.currentTimeMillis()))
            val continued = JSONObject(RecordingStore.snapshot(context))
            val continuedSegments = continued.getJSONArray("segments")
            assertEquals("a signal gap does not create a new line", 1, continuedSegments.length())
            assertEquals("the recovered fix continues the old line", 2, continuedSegments.getJSONArray(0).length())
            assertEquals(recordingId, continued.getString("id"))

            RecordingStore.command(context, "pause")
            assertEquals("paused", JSONObject(RecordingStore.snapshot(context)).getString("phase"))
            assertTrue(RecordingStore.startOrResume(context, "resume", recordingId))
            val resumed = JSONObject(RecordingStore.snapshot(context))
            assertEquals(recordingId, resumed.getString("id"))
            assertEquals("explicit resume starts a new segment", 2, resumed.getJSONArray("segments").length())
            RecordingStore.command(context, "finish")
            assertEquals("finished", JSONObject(RecordingStore.snapshot(context)).getString("phase"))
            assertNull(RecordingStore.recoverableSessionId(context))
            assertFalse(RecordingStore.recover(context, recordingId))
            assertEquals("finished", JSONObject(RecordingStore.snapshot(context)).getString("phase"))
        } finally {
            controller.destroy()
        }
    }

    @Test fun foregroundReturnRestartsServiceIfAndroidDidNot() {
        setActiveSessionId(null)
        RecordingService.recoverIfNeeded(context)
        val started = shadowOf(RuntimeEnvironment.getApplication()).nextStartedService
        assertEquals("recover", started.action)
        assertEquals(recordingId, started.getStringExtra(RecordingService.EXPECTED_RECORDING_ID))
    }

    @Test fun clearingDraftProducesValidIdleSnapshotWithoutSegments() {
        RecordingStore.command(context, "clear")
        val fresh = JSONObject(RecordingStore.snapshot(context))
        assertEquals("idle", fresh.getString("phase"))
        assertEquals(0, fresh.getJSONArray("segments").length())
    }

    @Test fun legacy6000PointCheckpointMigratesAcrossRestartAndContinuesAsPoint6001() {
        val legacyFile = context.filesDir.resolve("recording-v1.json")
        val legacyAtOldPointLimit = legacyRecording(6000)
            .put("phase", "paused")
            .put("error", "已达 6000 点，请结束保存")
        legacyFile.writeText(legacyAtOldPointLimit.toString())

        assertEquals(recordingId, RecordingStore.recoverableSessionId(context))
        assertTrue(RecordingStore.recover(context, recordingId))
        assertEquals(6000, pointCount(JSONObject(RecordingStore.snapshot(context))))
        assertTrue("migration keeps the legacy checkpoint as a rollback copy", legacyFile.exists())
        assertEquals("legacy file is not rewritten during migration", "paused", JSONObject(legacyFile.readText()).getString("phase"))
        assertChunkCounts(6000, 0)

        // Simulate process death: only the persisted database and legacy checkpoint remain.
        resetStoreInMemory()
        assertEquals(recordingId, RecordingStore.recoverableSessionId(context))
        assertTrue(RecordingStore.recover(context, recordingId))
        assertEquals(6000, pointCount(JSONObject(RecordingStore.snapshot(context))))

        val next = location(103.06001, 30.000006, System.currentTimeMillis())
        RecordingStore.add(context, next)
        val after = JSONObject(RecordingStore.snapshot(context))
        assertEquals(recordingId, after.getString("id"))
        assertEquals("recording", after.getString("phase"))
        assertEquals("one new fix is present after both recovery passes", 6001, pointCount(after))
        assertEquals(6001, uniquePointCount(after))
        assertChunkCounts(6000, 1)
    }

    @Test fun staleRecoveryIntentCannotTakeOverANewerPausedRecording() {
        val newer = interruptedRecording().put("id", "newer-recording-id")
        context.filesDir.resolve("recording-v1.json").writeText(newer.toString())
        setStoreField("data", null)
        setStoreField("interrupted", false)
        val stale = Intent(context, RecordingService::class.java)
            .setAction("recover")
            .putExtra(RecordingService.EXPECTED_RECORDING_ID, recordingId)
        val controller = Robolectric.buildService(RecordingService::class.java).create()
        try {
            val result = controller.get().onStartCommand(stale, 0, 1)
            assertEquals(RecordingService.START_NOT_STICKY, result)
            assertFalse(RecordingStore.isRecording(context))
            assertEquals("newer-recording-id", RecordingStore.recoverableSessionId(context))
            assertEquals("paused", JSONObject(RecordingStore.snapshot(context)).getString("phase"))
        } finally {
            controller.destroy()
        }
    }

    private fun interruptedRecording(): JSONObject {
        val oldTime = System.currentTimeMillis() - 180_000
        val point = JSONObject()
            .put("coordinates", JSONArray().put(103.0).put(30.0))
            .put("time", oldTime)
            .put("accuracy", 3)
            .put("altitude", JSONObject.NULL)
        return JSONObject()
            .put("id", recordingId)
            .put("phase", "recording")
            .put("startedAt", oldTime)
            .put("segments", JSONArray().put(JSONArray().put(point)))
            .put("error", "")
    }

    private fun legacyRecording(pointCount: Int): JSONObject {
        val points = JSONArray()
        val latestBeforeGap = System.currentTimeMillis() - 180_000
        for (index in 0 until pointCount) {
            val longitude = 103.0 + index * 0.00001
            val latitude = 30.0 + (index % 7) * 0.000001
            points.put(JSONObject()
                .put("coordinates", JSONArray().put(longitude).put(latitude))
                .put("time", latestBeforeGap - (pointCount - index - 1) * 1000L)
                .put("accuracy", 3)
                .put("altitude", JSONObject.NULL))
        }
        return JSONObject()
            .put("id", recordingId)
            .put("phase", "recording")
            .put("startedAt", latestBeforeGap - pointCount * 1000L)
            .put("segments", JSONArray().put(points))
            .put("error", "")
    }

    private fun pointCount(snapshot: JSONObject): Int {
        val segments = snapshot.getJSONArray("segments")
        var total = 0
        for (index in 0 until segments.length()) total += segments.getJSONArray(index).length()
        return total
    }

    private fun uniquePointCount(snapshot: JSONObject): Int {
        val unique = HashSet<String>()
        val segments = snapshot.getJSONArray("segments")
        for (segmentIndex in 0 until segments.length()) {
            val line = segments.getJSONArray(segmentIndex)
            for (pointIndex in 0 until line.length()) {
                val point = line.getJSONObject(pointIndex)
                unique.add(point.getJSONArray("coordinates").toString() + ":" + point.getLong("time"))
            }
        }
        return unique.size
    }

    private fun assertChunkCounts(firstChunk: Int, secondChunk: Int) {
        val databaseFile = context.getDatabasePath("recording-v2.db")
        assertTrue("chunk database was created", databaseFile.isFile)
        val database = SQLiteDatabase.openDatabase(databaseFile.absolutePath, null, SQLiteDatabase.OPEN_READONLY)
        try {
            database.rawQuery(
                "SELECT chunk_index, COUNT(*) FROM recording_points WHERE session_id = ? AND segment_index = 0 GROUP BY chunk_index ORDER BY chunk_index",
                arrayOf(recordingId),
            ).use { cursor ->
                assertTrue("first persisted chunk exists", cursor.moveToNext())
                assertEquals(0, cursor.getInt(0))
                assertEquals(firstChunk, cursor.getInt(1))
                if (secondChunk > 0) {
                    assertTrue("second persisted chunk exists", cursor.moveToNext())
                    assertEquals(1, cursor.getInt(0))
                    assertEquals(secondChunk, cursor.getInt(1))
                }
                assertFalse("there are no duplicate or extra chunks", cursor.moveToNext())
            }
        } finally {
            database.close()
        }
    }

    private fun location(longitude: Double, latitude: Double, time: Long): Location =
        Location("gps").apply {
            this.longitude = longitude
            this.latitude = latitude
            accuracy = 3f
            this.time = time
        }

    private fun setStoreField(name: String, value: Any?) {
        RecordingStore::class.java.getDeclaredField(name).apply { isAccessible = true }.set(null, value)
    }

    private fun resetStoreInMemory() {
        val databaseField = RecordingStore::class.java.getDeclaredField("database").apply { isAccessible = true }
        (databaseField.get(null) as? SQLiteDatabase)?.let { if (it.isOpen) it.close() }
        databaseField.set(null, null)
        setStoreField("data", null)
        setStoreField("broken", false)
        setStoreField("interrupted", false)
        setStoreField("qualityMessage", "")
        setStoreField("cachedSnapshot", null)
        setStoreField("cachedQuality", null)
    }

    private fun setActiveSessionId(value: String?) {
        RecordingService::class.java.getDeclaredField("activeSessionId").apply { isAccessible = true }.set(null, value)
    }
}
