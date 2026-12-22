package com.guanyun.weather

import android.Manifest
import android.app.AlarmManager
import android.app.NotificationManager
import android.content.Context
import android.content.ContextWrapper
import android.content.Intent
import android.location.Location
import android.location.LocationManager
import android.database.sqlite.SQLiteDatabase
import android.os.Looper
import java.time.Duration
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

    @Test fun acceptedGpsCourseSurvivesStorageAndRejectedOrNetworkFixesCannotSteer() {
        RecordingStore.command(context, "clear")
        RecordingStore.command(context, "start")
        val now = System.currentTimeMillis()
        RecordingStore.add(context, location(103.0, 30.0, now - 25_000L).apply {
            bearing = 90f
            speed = 7f
            bearingAccuracyDegrees = 4f
        })
        RecordingStore.add(context, location(103.0005, 30.0, now - 12_000L, accuracy = 100f).apply {
            bearing = 270f
            speed = 8f
        })
        val snapshot = JSONObject(RecordingStore.snapshot(context))
        assertEquals(1, pointCount(snapshot))
        val point = snapshot.getJSONArray("segments").getJSONArray(0).getJSONObject(0)
        assertEquals("gps", point.getString("source"))
        assertEquals(90, point.getInt("heading"))
        assertEquals(4, point.getInt("headingAccuracy"))
        assertEquals(7, point.getInt("speed"))
        setStoreField("lastGpsAcceptedAt", now - 25_000L)
        RecordingStore.add(context, location(103.001, 30.0, now, LocationManager.NETWORK_PROVIDER).apply {
            bearing = 180f
            speed = 9f
        })
        val network = JSONObject(RecordingStore.snapshot(context)).getJSONArray("segments").getJSONArray(0).getJSONObject(1)
        assertEquals("network", network.getString("source"))
        assertFalse(network.has("heading"))
        assertFalse(network.has("speed"))
        val noCourse = RecordingStore.recordingPoint(location(103.001, 30.0, now))
        assertFalse(noCourse.has("heading"))
        assertFalse(noCourse.has("speed"))
    }

    @Test fun gpsPreferredOverNetworkFor20sThenNetworkFillsGapsAndResetsOnNewStart() {
        RecordingStore.command(context, "clear")
        RecordingStore.command(context, "start")
        val t0 = System.currentTimeMillis() - 30_000L
        RecordingStore.add(context, location(103.0, 30.0, t0, LocationManager.GPS_PROVIDER, 4f))
        // Network fix within 20s of accepted GPS fix is silently ignored (even with poor accuracy, no quality message).
        RecordingStore.add(context, location(103.001, 30.001, t0 + 5_000L, LocationManager.NETWORK_PROVIDER, 50f))
        var snap = JSONObject(RecordingStore.snapshot(context))
        assertEquals(1, pointCount(snap))
        assertEquals("", snap.optString("quality"))

        // After 20s without an accepted GPS fix, network acts as a gap filler (subject to accuracy gate).
        setStoreField("lastGpsAcceptedAt", System.currentTimeMillis() - 25_000L)
        RecordingStore.add(context, location(103.001, 30.001, t0 + 25_000L, LocationManager.NETWORK_PROVIDER, 15f))
        snap = JSONObject(RecordingStore.snapshot(context))
        assertEquals(2, pointCount(snap))

        // Starting a new recording resets lastGpsAcceptedAt so network can be used immediately if GPS is absent.
        RecordingStore.command(context, "finish")
        RecordingStore.command(context, "clear")
        setStoreField("lastGpsAcceptedAt", System.currentTimeMillis())
        RecordingStore.command(context, "start")
        RecordingStore.add(context, location(103.002, 30.002, System.currentTimeMillis(), LocationManager.NETWORK_PROVIDER, 15f))
        assertEquals(1, pointCount(JSONObject(RecordingStore.snapshot(context))))
    }

    @Test fun delayedFixesUpTo120sAreAcceptedWhileOlderOrOutOfOrderFixesAreRejected() {
        RecordingStore.command(context, "clear")
        RecordingStore.command(context, "start")
        val now = System.currentTimeMillis()
        RecordingStore.add(context, location(103.0, 30.0, now - 110_000L, LocationManager.GPS_PROVIDER, 5f))
        RecordingStore.add(context, location(103.001, 30.0, now - 90_000L, LocationManager.GPS_PROVIDER, 5f))
        // Out-of-order point (earlier than last accepted point) is rejected.
        RecordingStore.add(context, location(103.002, 30.0, now - 95_000L, LocationManager.GPS_PROVIDER, 5f))
        // Too-stale point (>120s old) is rejected.
        RecordingStore.add(context, location(103.003, 30.0, now - 130_000L, LocationManager.GPS_PROVIDER, 5f))
        assertEquals(2, pointCount(JSONObject(RecordingStore.snapshot(context))))
    }

    @Test fun stationaryJitterUsesAccuracyFloorWhileAllowingSlowMovementAfterStationarySeconds() {
        RecordingStore.command(context, "clear")
        RecordingStore.command(context, "start")
        val baseTime = System.currentTimeMillis() - 60_000L
        RecordingStore.add(context, location(103.0, 30.0, baseTime, LocationManager.GPS_PROVIDER, 20f))
        // At 20m accuracy, moveMetres = max(5, min(15, ceil(10))) = 10m. ~7m jitter after 10s (<30s stationarySeconds) is rejected.
        RecordingStore.add(context, location(103.00007, 30.0, baseTime + 10_000L, LocationManager.GPS_PROVIDER, 20f))
        assertEquals(1, pointCount(JSONObject(RecordingStore.snapshot(context))))
        // After stationarySeconds (30s), a slow point is still accepted.
        RecordingStore.add(context, location(103.00007, 30.0, baseTime + 35_000L, LocationManager.GPS_PROVIDER, 20f))
        assertEquals(2, pointCount(JSONObject(RecordingStore.snapshot(context))))
    }

    @Test fun watchdogPostsNotificationOnRecoveryFailureAndBootWithoutStartingService() {
        val nm = context.getSystemService(NotificationManager::class.java)
        val alarms = context.getSystemService(AlarmManager::class.java)
        val throwingContext = object : ContextWrapper(context) {
            override fun startForegroundService(service: Intent?): android.content.ComponentName? {
                throw IllegalStateException("background start restricted")
            }
        }
        assertFalse(RecordingService.recoverIfNeeded(throwingContext))
        val alert = shadowOf(nm).getNotification(RecordingWatchdog.ALERT_NOTIFICATION_ID)
        assertEquals("轨迹记录被系统中断", alert.extras.getString(android.app.Notification.EXTRA_TITLE))
        assertEquals("点按打开山兔继续记录，已记录的轨迹都在", alert.extras.getString(android.app.Notification.EXTRA_TEXT))
        assertEquals("后台记录被系统中断，打开山兔后自动继续", JSONObject(RecordingStore.snapshot(context)).getString("error"))

        // Boot broadcast only posts notification with boot text and does NOT start RecordingService.
        nm.cancelAll()
        RecordingWatchdog().onReceive(context, Intent(Intent.ACTION_BOOT_COMPLETED))
        assertNull(shadowOf(RuntimeEnvironment.getApplication()).nextStartedService)
        val bootAlert = shadowOf(nm).getNotification(RecordingWatchdog.ALERT_NOTIFICATION_ID)
        assertEquals("上次轨迹记录未结束，点按继续记录", bootAlert.extras.getString(android.app.Notification.EXTRA_TEXT))

        // Watchdog alarm recovers active checkpoint and re-arms alarm; pause cancels it, onDestroy leaves it armed.
        RecordingWatchdog().onReceive(context, Intent(RecordingWatchdog.ACTION_WATCHDOG))
        val started = shadowOf(RuntimeEnvironment.getApplication()).nextStartedService
        assertEquals("recover", started.action)
        assertTrue(shadowOf(alarms).scheduledAlarms.isNotEmpty())

        val controller = Robolectric.buildService(RecordingService::class.java).create()
        assertEquals(RecordingService.START_STICKY, controller.get().onStartCommand(null, 0, 1))
        assertNull(shadowOf(nm).getNotification(RecordingWatchdog.ALERT_NOTIFICATION_ID))
        // Process kill (onDestroy) must leave the watchdog alarm armed.
        controller.destroy()
        assertTrue(shadowOf(alarms).scheduledAlarms.isNotEmpty())

        // Explicit pause cancels the watchdog alarm.
        val pauseController = Robolectric.buildService(RecordingService::class.java).create()
        pauseController.get().onStartCommand(Intent(context, RecordingService::class.java).setAction("pause"), 0, 2)
        assertTrue(shadowOf(alarms).scheduledAlarms.isEmpty())
        pauseController.destroy()
    }

    @Test fun recordingHeartbeatDoesNotKeepPostponingTheWatchdogAlarm() {
        val controller = Robolectric.buildService(RecordingService::class.java).create()
        try {
            assertEquals(RecordingService.START_STICKY, controller.get().onStartCommand(null, 0, 1))
            val alarms = shadowOf(context.getSystemService(AlarmManager::class.java))
            val originalDeadline = alarms.scheduledAlarms.single().triggerAtTime
            shadowOf(Looper.getMainLooper()).idleFor(Duration.ofMinutes(3))
            assertEquals(originalDeadline, alarms.scheduledAlarms.single().triggerAtTime)
            controller.get().onStartCommand(Intent(context, RecordingService::class.java).setAction("pause"), 0, 2)
            assertTrue(alarms.scheduledAlarms.isEmpty())
            RecordingWatchdog().onReceive(context, Intent(RecordingWatchdog.ACTION_WATCHDOG))
            assertTrue("a queued alarm cannot restart a paused session", alarms.scheduledAlarms.isEmpty())
        } finally {
            controller.destroy()
        }
    }

    @Test fun silentGpsGetsANewListenerWithoutUnregisteringWorkingNetworkProvider() {
        val controller = Robolectric.buildService(RecordingService::class.java).create()
        try {
            val service = controller.get()
            val manager = shadowOf(service.getSystemService(LocationManager::class.java))
            manager.setProviderEnabled(LocationManager.GPS_PROVIDER, true)
            manager.setProviderEnabled(LocationManager.NETWORK_PROVIDER, true)
            assertEquals(RecordingService.START_STICKY, service.onStartCommand(null, 0, 1))
            val looper = shadowOf(Looper.getMainLooper())
            looper.idle()
            val oldGps = manager.getLocationUpdateListeners(LocationManager.GPS_PROVIDER).single()
            val network = manager.getLocationUpdateListeners(LocationManager.NETWORK_PROVIDER).single()
            looper.idleFor(Duration.ofSeconds(110))
            network.onLocationChanged(location(103.0, 30.0, System.currentTimeMillis(), provider = LocationManager.NETWORK_PROVIDER))
            looper.idleFor(Duration.ofSeconds(20))
            assertTrue(oldGps !== manager.getLocationUpdateListeners(LocationManager.GPS_PROVIDER).single())
            assertTrue(network === manager.getLocationUpdateListeners(LocationManager.NETWORK_PROVIDER).single())

            val before = pointCount(JSONObject(RecordingStore.snapshot(context)))
            oldGps.onLocationChanged(location(103.1, 30.1, System.currentTimeMillis() + 1))
            assertEquals("queued fixes from the removed GPS listener are ignored", before, pointCount(JSONObject(RecordingStore.snapshot(context))))
        } finally {
            controller.destroy()
        }
    }

    @Test fun staleHeartbeatWithSameActiveSessionTriggersFreezeNoticeAndRebinds() {
        RecordingPreferences.setOemKeepaliveAcknowledged(context, true)
        RecordingPreferences.clearBackgroundFreeze(context)
        org.robolectric.shadows.ShadowSystemClock.advanceBy(java.time.Duration.ofSeconds(1))
        val controller = Robolectric.buildService(RecordingService::class.java).create()
        try {
            assertEquals(RecordingService.START_STICKY, controller.get().onStartCommand(null, 0, 1))
            org.robolectric.shadows.ShadowSystemClock.advanceBy(
                java.time.Duration.ofMillis(RecordingService.FREEZE_HEARTBEAT_GAP_MS + 30_000L),
            )

            RecordingWatchdog().onReceive(context, Intent(RecordingWatchdog.ACTION_WATCHDOG))

            assertTrue(RecordingPreferences.hasRecentBackgroundFreeze(context))
            assertFalse(RecordingPreferences.oemKeepaliveAcknowledged(context))
            assertTrue(RecordingPreferences.backgroundFreezeGapSeconds(context) >= 120)
            val snap = JSONObject(RecordingStore.snapshot(context))
            assertTrue(snap.optString("quality").contains("后台曾被系统冻结"))
            val nm = context.getSystemService(NotificationManager::class.java)
            val alert = shadowOf(nm).getNotification(RecordingWatchdog.ALERT_NOTIFICATION_ID)
            assertTrue(alert.extras.getString(android.app.Notification.EXTRA_TEXT)!!.contains("冻结"))
        } finally {
            controller.destroy()
            RecordingPreferences.clearBackgroundFreeze(context)
            RecordingPreferences.setOemKeepaliveAcknowledged(context, false)
        }
    }

    @Test fun staleOrInaccurateCallbacksDoNotHideSilentLocationFeedFromWatchdog() {
        val controller = Robolectric.buildService(RecordingService::class.java).create()
        try {
            assertEquals(RecordingService.START_STICKY, controller.get().onStartCommand(null, 0, 1))
            val service = controller.get()
            val before = RecordingService::class.java.getDeclaredField("lastLocationElapsed").apply { isAccessible = true }.getLong(null)
            org.robolectric.shadows.ShadowSystemClock.advanceBy(java.time.Duration.ofMillis(1000L))
            service.onLocationChanged(location(103.0, 30.0, System.currentTimeMillis() - 180_000L, accuracy = 5f))
            service.onLocationChanged(location(103.0, 30.0, System.currentTimeMillis(), accuracy = 500f))
            val after = RecordingService::class.java.getDeclaredField("lastLocationElapsed").apply { isAccessible = true }.getLong(null)
            assertEquals("poor-quality callbacks must not reset the effective-fix watchdog", before, after)

            org.robolectric.shadows.ShadowSystemClock.advanceBy(
                java.time.Duration.ofMillis(RecordingService.SILENT_LOCATION_GAP_MS + 1L),
            )
            assertTrue(RecordingService.nudgeFrozenIfNeeded(context, recordingId))
            assertEquals("recovery checks do not invent a track point", 1, pointCount(JSONObject(RecordingStore.snapshot(context))))
        } finally {
            controller.destroy()
        }
    }

    @Test fun repeatedAndExpiredElapsedFixesDoNotFeedWatchdogButFreshStationaryFixDoes() {
        val controller = Robolectric.buildService(RecordingService::class.java).create()
        try {
            assertEquals(RecordingService.START_STICKY, controller.get().onStartCommand(null, 0, 1))
            val service = controller.get()
            org.robolectric.shadows.ShadowSystemClock.advanceBy(java.time.Duration.ofSeconds(130))
            val elapsedNow = android.os.SystemClock.elapsedRealtimeNanos()
            val repeated = location(103.0, 30.0, System.currentTimeMillis(), elapsedRealtimeNanos = elapsedNow)
            service.onLocationChanged(repeated)
            val acceptedCount = pointCount(JSONObject(RecordingStore.snapshot(context)))
            val firstAccepted = RecordingService::class.java.getDeclaredField("lastLocationElapsed").apply { isAccessible = true }.getLong(null)

            org.robolectric.shadows.ShadowSystemClock.advanceBy(java.time.Duration.ofSeconds(10))
            service.onLocationChanged(repeated)
            val afterReplay = RecordingService::class.java.getDeclaredField("lastLocationElapsed").apply { isAccessible = true }.getLong(null)
            assertEquals("replaying a cached GPS sample cannot feed the watchdog", firstAccepted, afterReplay)
            assertEquals("a replayed sample is not appended to the track", acceptedCount, pointCount(JSONObject(RecordingStore.snapshot(context))))

            service.onLocationChanged(location(103.0, 30.0, System.currentTimeMillis(), elapsedRealtimeNanos = elapsedNow - 1L))
            val expired = location(103.0, 30.0, System.currentTimeMillis(), provider = "network", elapsedRealtimeNanos = elapsedNow - 121_000_000_000L)
            service.onLocationChanged(expired)
            val afterExpired = RecordingService::class.java.getDeclaredField("lastLocationElapsed").apply { isAccessible = true }.getLong(null)
            assertEquals("a monotonic timestamp older than the freshness window is rejected", firstAccepted, afterExpired)
            assertEquals("an expired sample is not appended to the track", acceptedCount, pointCount(JSONObject(RecordingStore.snapshot(context))))

            org.robolectric.shadows.ShadowSystemClock.advanceBy(java.time.Duration.ofSeconds(10))
            val stationaryFresh = location(103.0, 30.0, System.currentTimeMillis(), elapsedRealtimeNanos = android.os.SystemClock.elapsedRealtimeNanos())
            service.onLocationChanged(stationaryFresh)
            val afterStationary = RecordingService::class.java.getDeclaredField("lastLocationElapsed").apply { isAccessible = true }.getLong(null)
            assertTrue("a fresh stationary fix still proves the provider is alive", afterStationary > firstAccepted)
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

    private fun location(
        longitude: Double,
        latitude: Double,
        time: Long,
        provider: String = "gps",
        accuracy: Float = 3f,
        elapsedRealtimeNanos: Long = 0L,
    ): Location =
        Location(provider).apply {
            this.longitude = longitude
            this.latitude = latitude
            this.accuracy = accuracy
            this.time = time
            if (elapsedRealtimeNanos > 0L) this.elapsedRealtimeNanos = elapsedRealtimeNanos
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
        setStoreField("lastGpsAcceptedAt", 0L)
    }

    private fun setActiveSessionId(value: String?) {
        setServiceField("activeSessionId", value)
    }

    private fun setServiceField(name: String, value: Any?) {
        RecordingService::class.java.getDeclaredField(name).apply { isAccessible = true }.set(null, value)
    }
}
