package com.guanyun.weather

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.provider.CalendarContract
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.atomic.AtomicReference

/**
 * Local-only bridge for system calendar itinerary sync, ACTION_SEND text shares,
 * and `shantu://trip` / `shantu://flight` deep links. Never uploads user data.
 */
class TripLinkageBridge(
    private val activity: Activity,
    private val webView: WebView,
) {
    private val pendingIncomingText = AtomicReference<String?>(null)

    @JavascriptInterface
    fun isAvailable(): Boolean = true

    @JavascriptInterface
    fun hasCalendarPermission(): Boolean =
        ContextCompat.checkSelfPermission(activity, Manifest.permission.READ_CALENDAR) ==
            PackageManager.PERMISSION_GRANTED

    @JavascriptInterface
    fun requestCalendarPermission(): Boolean {
        if (hasCalendarPermission()) {
            notifyPermissionResult(true)
            return true
        }
        activity.runOnUiThread {
            ActivityCompat.requestPermissions(
                activity,
                arrayOf(Manifest.permission.READ_CALENDAR),
                REQUEST_READ_CALENDAR,
            )
        }
        return true
    }

    @JavascriptInterface
    fun readUpcomingCalendarEvents(daysAhead: Int): String {
        if (!hasCalendarPermission()) return "[]"
        val clampedDays = daysAhead.coerceIn(1, 180)
        val now = System.currentTimeMillis()
        val windowStart = now - 6L * 3600L * 1000L
        val windowEnd = now + clampedDays.toLong() * 24L * 3600L * 1000L
        val results = JSONArray()
        val projection = arrayOf(
            CalendarContract.Events._ID,
            CalendarContract.Events.TITLE,
            CalendarContract.Events.DESCRIPTION,
            CalendarContract.Events.EVENT_LOCATION,
            CalendarContract.Events.DTSTART,
            CalendarContract.Events.DTEND,
        )
        val selection = "${CalendarContract.Events.DELETED} != 1 AND ${CalendarContract.Events.DTSTART} >= ? AND ${CalendarContract.Events.DTSTART} <= ?"
        val selectionArgs = arrayOf(windowStart.toString(), windowEnd.toString())
        try {
            activity.contentResolver.query(
                CalendarContract.Events.CONTENT_URI,
                projection,
                selection,
                selectionArgs,
                "${CalendarContract.Events.DTSTART} ASC",
            )?.use { cursor ->
                val idCol = cursor.getColumnIndex(CalendarContract.Events._ID)
                val titleCol = cursor.getColumnIndex(CalendarContract.Events.TITLE)
                val descCol = cursor.getColumnIndex(CalendarContract.Events.DESCRIPTION)
                val locCol = cursor.getColumnIndex(CalendarContract.Events.EVENT_LOCATION)
                val startCol = cursor.getColumnIndex(CalendarContract.Events.DTSTART)
                val endCol = cursor.getColumnIndex(CalendarContract.Events.DTEND)
                while (cursor.moveToNext() && results.length() < 120) {
                    val title = if (titleCol >= 0) cursor.getString(titleCol).orEmpty().trim() else ""
                    if (title.isEmpty()) continue
                    val startAt = if (startCol >= 0) cursor.getLong(startCol) else 0L
                    if (startAt <= 0L) continue
                    val endAt = if (endCol >= 0 && !cursor.isNull(endCol)) cursor.getLong(endCol) else 0L
                    val item = JSONObject()
                    if (idCol >= 0) item.put("id", cursor.getLong(idCol).toString())
                    item.put("title", title)
                    if (descCol >= 0) {
                        val desc = cursor.getString(descCol).orEmpty().trim()
                        if (desc.isNotEmpty()) item.put("description", desc.take(600))
                    }
                    if (locCol >= 0) {
                        val loc = cursor.getString(locCol).orEmpty().trim()
                        if (loc.isNotEmpty()) item.put("location", loc.take(200))
                    }
                    item.put("startAt", startAt)
                    if (endAt > startAt) item.put("endAt", endAt)
                    results.put(item)
                }
            }
        } catch (_: Throwable) {
            return "[]"
        }
        return results.toString()
    }

    @JavascriptInterface
    fun takePendingIncomingText(): String = pendingIncomingText.getAndSet(null).orEmpty()

    fun acceptIntent(intent: Intent?): Boolean {
        if (intent == null) return false
        val action = intent.action
        val data = intent.data
        if (action == Intent.ACTION_VIEW && data != null && data.scheme.equals("shantu", ignoreCase = true)) {
            val host = data.host.orEmpty().lowercase()
            if (host == "trip" || host == "flight") {
                pendingIncomingText.set(data.toString())
                notifyIncomingTrip()
                return true
            }
        }
        if (action == Intent.ACTION_SEND && intent.type?.startsWith("text/", ignoreCase = true) == true) {
            val shared = intent.getStringExtra(Intent.EXTRA_TEXT)?.trim().orEmpty()
            if (shared.isNotEmpty() && looksLikeItineraryText(shared)) {
                pendingIncomingText.set(shared)
                notifyIncomingTrip()
                return true
            }
        }
        return false
    }

    fun onRequestPermissionsResult(requestCode: Int, grantResults: IntArray) {
        if (requestCode != REQUEST_READ_CALENDAR) return
        val granted = grantResults.isNotEmpty() && grantResults[0] == PackageManager.PERMISSION_GRANTED
        notifyPermissionResult(granted)
    }

    private fun notifyIncomingTrip() {
        activity.runOnUiThread {
            webView.evaluateJavascript("window.dispatchEvent(new Event('shantu:trip-incoming'))", null)
        }
    }

    private fun notifyPermissionResult(granted: Boolean) {
        activity.runOnUiThread {
            webView.evaluateJavascript(
                "window.dispatchEvent(new CustomEvent('shantu:trip-calendar-permission',{detail:{granted:$granted}}))",
                null,
            )
        }
    }

    fun close() {
        pendingIncomingText.set(null)
    }

    companion object {
        const val JS_NAME = "ShantuTripLinkage"
        const val REQUEST_READ_CALENDAR = 4208

        private val TRAIN_PATTERN = Regex("""(?:^|[^A-Za-z0-9])[GDCZTKY]\d{1,4}(?:次|(?=$|[^A-Za-z0-9]))""")
        private val FLIGHT_PATTERN = Regex("""\b(?:CA|MU|CZ|HU|3U|MF|ZH|SC|FM|HO|9C|GS|JD|PN|EU|TV|KN|8L|G5|GJ|BK|OQ|KY|NS|DR|DZ|QW|UQ|Y8|CX|HX|CI|BR|JL|NH|KE|OZ|SQ|TG|MH|EK|QR|LH|AF|BA|UA|AA|DL|QF)\d{3,4}\b""")
        private val KEYWORDS = listOf("航班", "机票", "登机口", "航站楼", "起飞", "12306", "铁路", "高铁", "动车", "检票口", "次列车")

        internal fun looksLikeItineraryText(text: String): Boolean {
            if (KEYWORDS.any { text.contains(it) }) return true
            if (FLIGHT_PATTERN.containsMatchIn(text)) return true
            if (TRAIN_PATTERN.containsMatchIn(text) && (text.contains("站") || text.contains("开") || text.contains("→") || text.contains("至"))) return true
            return false
        }
    }
}
