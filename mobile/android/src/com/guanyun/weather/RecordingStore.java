package com.guanyun.weather;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.location.Location;
import android.util.AtomicFile;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.File;
import java.nio.charset.StandardCharsets;

/** Incremental private recording store shared by the foreground service and bundled page. */
final class RecordingStore {
    private static final String DATABASE = "recording-v2.db";
    private static final int POINTS_PER_CHUNK = 6000;
    private static JSONObject data;
    private static SQLiteDatabase database;
    private static boolean broken;
    private static boolean interrupted;
    private static String qualityMessage = "";
    private static String cachedSnapshot;
    private static String cachedQuality;
    private static long lastGpsAcceptedAt;

    static synchronized boolean isRecording(Context c) throws Exception { return "recording".equals(load(c).optString("phase")); }

    static synchronized String recoverableSessionId(Context c) throws Exception {
        JSONObject value = load(c);
        return interrupted || "recording".equals(value.optString("phase")) ? value.optString("id") : null;
    }

    static synchronized void clearQuality() { qualityMessage = ""; cachedSnapshot = null; }

    static synchronized void setQuality(String message) {
        qualityMessage = message == null ? "" : message;
        cachedSnapshot = null;
    }

    static synchronized JSONObject load(Context context) throws Exception {
        if (data != null) return data;
        SQLiteDatabase db = openDatabase(context);
        JSONObject meta = readMetadata(db);
        int segmentCount = meta.optInt("segmentCount", 0);
        JSONArray segments = new JSONArray();
        for (int i = 0; i < segmentCount; i++) segments.put(new JSONArray());
        data = new JSONObject()
            .put("id", meta.optString("id"))
            .put("phase", meta.optString("phase", "idle"))
            .put("startedAt", meta.optLong("startedAt"))
            .put("segments", segments)
            .put("error", meta.optString("error"));
        if ("recording".equals(data.optString("phase"))) {
            interrupted = true;
            data.put("phase", "paused").put("error", "上次记录中断，正在自动恢复");
        }
        return data;
    }

    static synchronized boolean recover(Context c, String expectedId) throws Exception {
        JSONObject value = load(c);
        String id = recoverableSessionId(c);
        if (id == null || (expectedId != null && !expectedId.equals(id))) return false;
        JSONObject before = cloneJson(value);
        value.put("phase", "recording").put("error", "");
        qualityMessage = "记录已自动恢复，继续连线记录";
        try { persistMetadata(c, value); }
        catch (Exception failure) { data = before; interrupted = true; cachedSnapshot = null; throw failure; }
        interrupted = false;
        cachedSnapshot = null;
        return true;
    }

    static synchronized boolean startOrResume(Context c, String action, String expectedId) throws Exception {
        JSONObject value = load(c);
        if (expectedId != null && !expectedId.equals(value.optString("id"))) return false;
        if (interrupted && "resume".equals(action)) return recover(c, expectedId);
        String phase = value.optString("phase");
        if (!("start".equals(action) && "idle".equals(phase)) &&
            !("resume".equals(action) && "paused".equals(phase))) return false;
        command(c, action);
        return true;
    }

    private static SQLiteDatabase openDatabase(Context context) throws Exception {
        if (database != null && database.isOpen()) return database;
        SQLiteDatabase db = context.openOrCreateDatabase(DATABASE, Context.MODE_PRIVATE, null);
        try {
            db.execSQL("CREATE TABLE IF NOT EXISTS recording_metadata (singleton INTEGER PRIMARY KEY CHECK(singleton=1), id TEXT NOT NULL, phase TEXT NOT NULL, started_at INTEGER NOT NULL, error TEXT NOT NULL, segment_count INTEGER NOT NULL)");
            db.execSQL("CREATE TABLE IF NOT EXISTS recording_points (session_id TEXT NOT NULL, segment_index INTEGER NOT NULL, chunk_index INTEGER NOT NULL, point_index INTEGER NOT NULL, point_json TEXT NOT NULL, PRIMARY KEY(session_id, segment_index, chunk_index, point_index))");
            db.execSQL("CREATE TABLE IF NOT EXISTS recording_segments (session_id TEXT NOT NULL, segment_index INTEGER NOT NULL, point_count INTEGER NOT NULL, last_point_json TEXT, PRIMARY KEY(session_id, segment_index))");
            if (!hasMetadata(db)) migrateLegacy(db, context);
        } catch (Exception failure) {
            if (db.isOpen()) db.close();
            throw failure;
        }
        database = db;
        return db;
    }

    private static boolean hasMetadata(SQLiteDatabase db) {
        try (Cursor cursor = db.rawQuery("SELECT 1 FROM recording_metadata WHERE singleton=1", null)) {
            return cursor.moveToFirst();
        }
    }

    /** A legacy file remains untouched until its complete migration transaction commits. */
    private static void migrateLegacy(SQLiteDatabase db, Context context) throws Exception {
        JSONObject legacy;
        try {
            legacy = new JSONObject(new String(new AtomicFile(legacyFile(context)).readFully(), StandardCharsets.UTF_8));
        } catch (java.io.FileNotFoundException absent) {
            legacy = empty();
        }
        if ("paused".equals(legacy.optString("phase")) && "已达 6000 点，请结束保存".equals(legacy.optString("error"))) {
            legacy.put("phase", "recording").put("error", "旧版6000点限制已解除，正在自动恢复");
        }
        JSONArray lines = legacy.optJSONArray("segments");
        if (lines == null) throw new IllegalStateException("旧记录存档缺少轨迹分段");
        db.beginTransaction();
        try {
            db.delete("recording_points", null, null);
            db.delete("recording_segments", null, null);
            for (int segment = 0; segment < lines.length(); segment++) {
                JSONArray line = lines.getJSONArray(segment);
                writeSegmentSummary(db, legacy.optString("id"), segment, line.length(), line.length() == 0 ? null : line.getJSONObject(line.length() - 1));
                for (int point = 0; point < line.length(); point++)
                    insertPoint(db, legacy.optString("id"), segment, point, line.getJSONObject(point));
            }
            writeMetadataRow(db, legacy, lines.length());
            db.setTransactionSuccessful();
        } finally { db.endTransaction(); }
    }

    private static JSONObject readMetadata(SQLiteDatabase db) throws Exception {
        try (Cursor cursor = db.rawQuery("SELECT id, phase, started_at, error, segment_count FROM recording_metadata WHERE singleton=1", null)) {
            if (!cursor.moveToFirst()) throw new IllegalStateException("记录元数据不存在");
            return new JSONObject()
                .put("id", cursor.getString(0))
                .put("phase", cursor.getString(1))
                .put("startedAt", cursor.getLong(2))
                .put("error", cursor.getString(3))
                .put("segmentCount", cursor.getInt(4));
        }
    }

    private static void writeMetadataRow(SQLiteDatabase db, JSONObject value, int segmentCount) throws Exception {
        ContentValues row = new ContentValues();
        row.put("singleton", 1);
        row.put("id", value.optString("id"));
        row.put("phase", value.optString("phase", "idle"));
        row.put("started_at", value.optLong("startedAt"));
        row.put("error", value.optString("error"));
        row.put("segment_count", segmentCount);
        if (db.insertWithOnConflict("recording_metadata", null, row, SQLiteDatabase.CONFLICT_REPLACE) < 0)
            throw new IllegalStateException("记录元数据写入失败");
    }

    private static void persistMetadata(Context context, JSONObject value) throws Exception {
        SQLiteDatabase db = openDatabase(context);
        JSONArray segments = value.getJSONArray("segments");
        db.beginTransaction();
        try {
            writeMetadataRow(db, value, segments.length());
            db.setTransactionSuccessful();
        } finally { db.endTransaction(); }
    }

    private static void insertPoint(SQLiteDatabase db, String sessionId, int segment, int lineOffset, JSONObject point) {
        ContentValues row = new ContentValues();
        row.put("session_id", sessionId);
        row.put("segment_index", segment);
        row.put("chunk_index", lineOffset / POINTS_PER_CHUNK);
        row.put("point_index", lineOffset % POINTS_PER_CHUNK);
        row.put("point_json", point.toString());
        if (db.insertOrThrow("recording_points", null, row) < 0) throw new IllegalStateException("轨迹点写入失败");
    }

    private static int segmentPointCount(SQLiteDatabase db, String sessionId, int segment) {
        try (Cursor cursor = db.rawQuery("SELECT point_count FROM recording_segments WHERE session_id=? AND segment_index=?", new String[]{sessionId, Integer.toString(segment)})) {
            return cursor.moveToFirst() ? cursor.getInt(0) : 0;
        }
    }

    private static JSONObject segmentLastPoint(SQLiteDatabase db, String sessionId, int segment) throws Exception {
        try (Cursor cursor = db.rawQuery("SELECT last_point_json FROM recording_segments WHERE session_id=? AND segment_index=?", new String[]{sessionId, Integer.toString(segment)})) {
            return cursor.moveToFirst() && !cursor.isNull(0) ? new JSONObject(cursor.getString(0)) : null;
        }
    }

    private static void writeSegmentSummary(SQLiteDatabase db, String sessionId, int segment, int count, JSONObject lastPoint) {
        ContentValues row = new ContentValues();
        row.put("session_id", sessionId);
        row.put("segment_index", segment);
        row.put("point_count", count);
        if (lastPoint == null) row.putNull("last_point_json"); else row.put("last_point_json", lastPoint.toString());
        if (db.insertWithOnConflict("recording_segments", null, row, SQLiteDatabase.CONFLICT_REPLACE) < 0)
            throw new IllegalStateException("记录分段元数据写入失败");
    }

    private static String materializeSnapshot(SQLiteDatabase db, JSONObject current) throws Exception {
        String sessionId = current.optString("id");
        int segmentCount = current.getJSONArray("segments").length();
        int[] expectedCounts = new int[segmentCount];
        boolean[] hasSummary = new boolean[segmentCount];
        try (Cursor summaries = db.rawQuery("SELECT segment_index, point_count FROM recording_segments WHERE session_id=?", new String[]{sessionId})) {
            while (summaries.moveToNext()) {
                int segment = summaries.getInt(0), count = summaries.getInt(1);
                if (segment < 0 || segment >= segmentCount || count < 0 || hasSummary[segment]) throw new IllegalStateException("记录分段元数据无效");
                expectedCounts[segment] = count;
                hasSummary[segment] = true;
            }
        }
        for (boolean exists : hasSummary) if (!exists) throw new IllegalStateException("记录分段元数据缺失");

        StringBuilder json = new StringBuilder(4096)
            .append("{\"id\":").append(JSONObject.quote(current.optString("id")))
            .append(",\"phase\":").append(JSONObject.quote(current.optString("phase")))
            .append(",\"startedAt\":").append(current.optLong("startedAt"))
            .append(",\"segments\":[");
        int lineIndex = 0, lineOffset = 0;
        if (segmentCount > 0) json.append('[');
        try (Cursor rows = db.rawQuery(
            "SELECT segment_index, chunk_index, point_index, point_json FROM recording_points WHERE session_id=? ORDER BY segment_index, chunk_index, point_index",
            new String[]{sessionId})) {
            while (rows.moveToNext()) {
                int segment = rows.getInt(0), chunk = rows.getInt(1), offset = rows.getInt(2);
                if (segment < lineIndex || segment >= segmentCount || chunk < 0 || offset < 0 || offset >= POINTS_PER_CHUNK)
                    throw new IllegalStateException("记录分块索引无效");
                while (lineIndex < segment) {
                    if (lineOffset != expectedCounts[lineIndex]) throw new IllegalStateException("记录分段点数不完整");
                    json.append("],");
                    lineIndex++;
                    lineOffset = 0;
                    json.append('[');
                }
                if (chunk * POINTS_PER_CHUNK + offset != lineOffset) throw new IllegalStateException("记录分块存在缺口或重复");
                String point = rows.getString(3);
                new JSONObject(point); // Validate each stored payload without retaining a second full route object tree.
                if (lineOffset > 0) json.append(',');
                json.append(point);
                lineOffset++;
            }
        }
        if (segmentCount > 0) {
            if (lineOffset != expectedCounts[lineIndex]) throw new IllegalStateException("记录分段点数不完整");
            json.append(']');
            lineIndex++;
            while (lineIndex < segmentCount) {
                if (expectedCounts[lineIndex] != 0) throw new IllegalStateException("记录分段点数不完整");
                json.append(",[]");
                lineIndex++;
            }
        }
        json.append("],\"error\":").append(JSONObject.quote(current.optString("error")))
            .append(",\"quality\":").append(JSONObject.quote(current.optString("quality"))).append('}');
        return json.toString();
    }

    private static File legacyFile(Context c) { return new File(c.getFilesDir(), "recording-v1.json"); }
    private static JSONObject empty() throws Exception { return new JSONObject().put("id", "").put("phase", "idle").put("startedAt", 0).put("segments", new JSONArray()).put("error", ""); }

    static synchronized String snapshot(Context c) {
        try {
            JSONObject current = load(c);
            if (cachedSnapshot != null && java.util.Objects.equals(cachedQuality, qualityMessage)) return cachedSnapshot;
            cachedQuality = qualityMessage;
            JSONObject snapshot = new JSONObject(current.toString());
            // Accuracy and recovery notices are status text, not recording failures.
            if (!qualityMessage.isEmpty()) snapshot.put("quality", qualityMessage);
            cachedSnapshot = materializeSnapshot(openDatabase(c), snapshot);
            broken = false;
            return cachedSnapshot;
        } catch (Exception e) {
            cachedSnapshot = null;
            broken = true;
            try { return empty().put("error", "原生存档损坏，未覆盖原文件").toString(); }
            catch (Exception ignored) { return "{}"; }
        }
    }

    static synchronized void command(Context c, String action) throws Exception {
        JSONObject value = load(c);
        if (broken) {
            // Re-check a previously unreadable archive before allowing a state change.
            materializeSnapshot(openDatabase(c), value);
            broken = false;
        }
        String phase = value.optString("phase");
        JSONObject before = cloneJson(value);
        boolean wasInterrupted = interrupted;
        qualityMessage = "";
        boolean createSegment = false;
        boolean resetGps = "start".equals(action) || "clear".equals(action);
        if ("start".equals(action)) {
            if (!"idle".equals(phase)) throw new Exception("请先保存当前记录");
            data = empty().put("id", java.util.UUID.randomUUID().toString()).put("startedAt", System.currentTimeMillis());
            value = data;
            action = "resume";
        }
        try {
            if ("resume".equals(action)) {
                SQLiteDatabase db = openDatabase(c);
                int count = value.getJSONArray("segments").length();
                if (count >= 100) throw new IllegalStateException("分段已达上限，请结束保存");
                String sessionId = value.optString("id");
                if (count == 0 || segmentPointCount(db, sessionId, count - 1) > 0) {
                    value.getJSONArray("segments").put(new JSONArray());
                    createSegment = true;
                }
                value.put("phase", "recording").put("error", "");
            } else if ("pause".equals(action)) value.put("phase", "paused");
            else if ("finish".equals(action)) value.put("phase", "finished");
            else if ("clear".equals(action)) {
                if ("recording".equals(phase)) throw new Exception("请先结束记录");
                value = empty();
                data = value;
            } else throw new IllegalArgumentException("未知记录操作");

            SQLiteDatabase db = openDatabase(c);
            db.beginTransaction();
            try {
                if ("clear".equals(action)) { db.delete("recording_points", null, null); db.delete("recording_segments", null, null); }
                else if (createSegment) writeSegmentSummary(db, value.optString("id"), value.getJSONArray("segments").length() - 1, 0, null);
                writeMetadataRow(db, value, value.getJSONArray("segments").length());
                db.setTransactionSuccessful();
            } finally { db.endTransaction(); }
            data = value;
            interrupted = false;
            if (resetGps) lastGpsAcceptedAt = 0L;
            cachedSnapshot = null;
        } catch (Exception failure) {
            data = before;
            interrupted = wasInterrupted;
            cachedSnapshot = null;
            throw failure;
        }
    }

    private static JSONObject cloneJson(JSONObject value) throws Exception { return new JSONObject(value.toString()); }

    static synchronized void error(Context c, String message) {
        try {
            JSONObject current = load(c);
            if (java.util.Objects.equals(current.optString("error"), message)) return;
            current.put("error", message);
            if (!interrupted) persistMetadata(c, current);
            cachedSnapshot = null;
        } catch (Exception ignored) { }
    }

    // Keep the course with the accepted sample. A later, rejected location must
    // not steer the arrow, and network fixes must never imply GPS direction.
    static JSONObject recordingPoint(Location p) throws Exception {
        JSONObject point = new JSONObject()
            .put("coordinates", new JSONArray().put(p.getLongitude()).put(p.getLatitude()))
            .put("time", p.getTime()).put("accuracy", p.getAccuracy())
            .put("altitude", p.hasAltitude() && Double.isFinite(p.getAltitude()) ? p.getAltitude() : JSONObject.NULL);
        if (!android.location.LocationManager.GPS_PROVIDER.equals(p.getProvider())) {
            return point.put("source", "network");
        }
        point.put("source", "gps");
        if (p.hasSpeed() && Float.isFinite(p.getSpeed()) && p.getSpeed() >= 0)
            point.put("speed", p.getSpeed());
        if (p.hasBearing() && Float.isFinite(p.getBearing()) && p.getBearing() >= 0 && p.getBearing() < 360) {
            point.put("heading", p.getBearing());
            if (p.hasBearingAccuracy() && Float.isFinite(p.getBearingAccuracyDegrees()) && p.getBearingAccuracyDegrees() >= 0)
                point.put("headingAccuracy", p.getBearingAccuracyDegrees());
        }
        return point;
    }

    static synchronized void add(Context c, Location p) throws Exception {
        JSONObject value = load(c);
        long now = System.currentTimeMillis();
        if (!"recording".equals(value.optString("phase")) || !p.hasAccuracy() || Float.isNaN(p.getAccuracy()) || Float.isInfinite(p.getAccuracy()) || p.getAccuracy() < 0 || !Double.isFinite(p.getLatitude()) || !Double.isFinite(p.getLongitude()) || Math.abs(p.getLatitude()) > 85 || Math.abs(p.getLongitude()) > 180 || p.getTime() > now + 5000 || now - p.getTime() > 120000) return;
        if (android.location.LocationManager.NETWORK_PROVIDER.equals(p.getProvider()) && lastGpsAcceptedAt > 0 && now - lastGpsAcceptedAt >= 0 && now - lastGpsAcceptedAt <= 20_000L) return;
        int maximum = RecordingPreferences.accuracy(c);
        if (p.getAccuracy() > maximum) {
            qualityMessage = "当前估计误差 " + (int)Math.ceil(p.getAccuracy()) + " 米，超过设置的 " + maximum + " 米；该点未记录，等待更好信号";
            cachedSnapshot = null;
            return;
        }
        JSONArray segments = value.getJSONArray("segments");
        int segmentIndex = segments.length() - 1;
        if (segmentIndex < 0) throw new IllegalStateException("记录缺少活动分段");
        SQLiteDatabase db = openDatabase(c);
        int pointCount = segmentPointCount(db, value.optString("id"), segmentIndex);
        JSONObject last = segmentLastPoint(db, value.optString("id"), segmentIndex);
        if (last != null) {
            JSONArray coord = last.getJSONArray("coordinates");
            float[] distance = new float[1]; Location.distanceBetween(coord.getDouble(1),coord.getDouble(0),p.getLatitude(),p.getLongitude(),distance);
            double seconds = (p.getTime()-last.getLong("time"))/1000.0;
            JSONObject policy = SamplingPreferences.read(c);
            int moveMetres = Math.max(policy.getInt("distanceMetres"), (int)Math.min(15, Math.ceil(p.getAccuracy() * 0.5)));
            if (seconds <= 0 || distance[0]/seconds > 80 || !SamplingPolicy.accepts(distance[0], seconds,
                policy.getInt("intervalSeconds"), moveMetres,
                policy.getInt("stationarySeconds"), policy.getBoolean("distanceOnly"))) return;
        }
        JSONObject point = recordingPoint(p);
        db.beginTransaction();
        try {
            insertPoint(db, value.optString("id"), segmentIndex, pointCount, point);
            writeSegmentSummary(db, value.optString("id"), segmentIndex, pointCount + 1, point);
            value.put("error", "");
            writeMetadataRow(db, value, segments.length());
            db.setTransactionSuccessful();
        } finally { db.endTransaction(); }
        if (android.location.LocationManager.GPS_PROVIDER.equals(p.getProvider())) lastGpsAcceptedAt = System.currentTimeMillis();
        // Point payloads stay on disk; the long-running service retains only metadata and the current tail.
        qualityMessage = "";
        cachedSnapshot = null;
    }
}
