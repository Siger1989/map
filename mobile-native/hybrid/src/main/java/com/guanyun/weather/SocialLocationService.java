package com.guanyun.weather;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.webkit.JavascriptInterface;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONObject;

/** Publishes precise GPS while the server verifies this user's enabled team session. */
public final class SocialLocationService extends Service implements LocationListener {
    static final String BRIDGE_NAME = "ShantuSocialLocation";
    private static final String CHANNEL = "shantu-friends-location";
    private static final int NOTIFICATION_ID = 7631;
    private static final long INTERVAL_MS = 30_000L;
    private static final long GPS_INTERVAL_MS = 10_000L;
    private static final long MAX_GRANT_MS = 4L * 60 * 60 * 1000;
    private static final long MAX_FIX_AGE_MS = 90_000L;
    private static volatile Grant grant;
    private static volatile String inactiveCode = "";
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final ExecutorService publisher = Executors.newSingleThreadExecutor();
    private volatile HttpsURLConnection activeConnection;
    private LocationManager manager;
    private PowerManager.WakeLock wakeLock;
    private Location latest;
    private Grant running;
    private long sentFix;
    private long untilElapsed;
    private boolean sending;

    private static final class Grant {
        final String secret;
        volatile long expiresAt;
        final String teamId;
        final String grantToken;
        final URI endpoint;
        volatile String state = "starting";
        volatile String code = "";
        volatile long lastGpsAt;
        volatile long lastGpsElapsed;
        volatile long lastAttemptAt;
        volatile long lastAcceptedFixAt;
        volatile long lastAcceptedAt;
        Grant(String secret, long expiresAt, URI endpoint, String teamId, String grantToken) {
            this.secret = secret;
            this.expiresAt = expiresAt;
            this.endpoint = endpoint;
            this.teamId = teamId;
            this.grantToken = grantToken;
        }
    }

    public static final class Bridge {
        private final MainActivity activity;
        Bridge(MainActivity activity) { this.activity = activity; }

        @JavascriptInterface public String start(String secret, long expiresAt, String teamId, String grantToken) {
            if (!activity.trustedForeground()) return "请在山兔界面开启位置共享。";
            long now = System.currentTimeMillis();
            if (secret == null || !secret.matches("[a-f0-9]{64}") || teamId == null || teamId.isEmpty() || teamId.length() > 128 ||
                grantToken == null || !grantToken.matches("[a-f0-9]{32}") || expiresAt <= now || expiresAt - now > MAX_GRANT_MS + 5000) {
                inactiveCode = "LOCATION_GRANT_INACTIVE";
                return "位置共享授权已经失效，请重试。";
            }
            URI endpoint = buildEndpoint(activity);
            if (endpoint == null) {
                inactiveCode = "ENDPOINT_UNCONFIGURED";
                return "后台位置服务尚未配置。";
            }
            String denial = permissionError(activity);
            if (!denial.isEmpty()) {
                inactiveCode = permissionCode(activity);
                return denial;
            }
            Grant next = new Grant(secret, expiresAt, endpoint, teamId, grantToken);
            synchronized (SocialLocationService.class) {
                Grant previous = grant;
                grant = next;
                try {
                    activity.startForegroundService(new Intent(activity, SocialLocationService.class));
                } catch (RuntimeException error) {
                    grant = previous;
                    inactiveCode = "SERVICE_START_FAILED";
                    return "后台位置共享启动失败，请返回山兔后重试。";
                }
            }
            return "";
        }

        @JavascriptInterface public String endpoint() {
            URI url = activity.trustedForeground() ? buildEndpoint(activity) : null;
            return url == null ? "" : url.toASCIIString();
        }

        @JavascriptInterface public boolean active(String teamId, String grantToken) {
            Grant current = grant;
            return activity.trustedForeground() && current != null && current.teamId.equals(teamId) && current.grantToken.equals(grantToken) &&
                current.expiresAt > System.currentTimeMillis() && allowed(activity);
        }

        /** Local diagnostics only. The WebView never receives upload payloads or tokens here. */
        @JavascriptInterface public String status() {
            if (!activity.trustedForeground()) return "{}";
            Grant current = grant;
            try {
                String code = permissionCode(activity);
                if (code.isEmpty()) code = current == null ? inactiveCode : current.code;
                boolean recent = current != null && current.lastGpsElapsed > 0 &&
                    SystemClock.elapsedRealtime() - current.lastGpsElapsed <= MAX_FIX_AGE_MS;
                String state = current == null ? (code.isEmpty() ? "idle" : "blocked") : current.state;
                if (current != null && current.expiresAt <= System.currentTimeMillis()) {
                    state = "blocked";
                    code = "LOCATION_GRANT_INACTIVE";
                } else if (current != null && !recent && ("ready".equals(state) || "accepted".equals(state))) {
                    state = "waiting_gps";
                }
                return new JSONObject().put("state", state).put("code", code).put("hasRecentGps", recent)
                    .put("lastGpsAt", current == null ? 0 : current.lastGpsAt)
                    .put("lastAttemptAt", current == null ? 0 : current.lastAttemptAt)
                    .put("lastAcceptedFixAt", current == null ? 0 : current.lastAcceptedFixAt)
                    .put("lastAcceptedAt", current == null ? 0 : current.lastAcceptedAt).toString();
            } catch (Exception ignored) { return "{}"; }
        }

        @JavascriptInterface public void stop() {
            if (!activity.trustedForeground()) return;
            synchronized (SocialLocationService.class) {
                grant = null;
                inactiveCode = "";
                activity.stopService(new Intent(activity, SocialLocationService.class));
            }
        }
    }

    static URI buildEndpoint(Context context) {
        int id = context.getResources().getIdentifier("shantu_social_api_url", "string", context.getPackageName());
        if (id == 0) return null;
        try {
            URI url = URI.create(context.getString(id).trim());
            if ("https".equalsIgnoreCase(url.getScheme()) && url.getHost() != null && url.getRawUserInfo() == null &&
                url.getRawQuery() == null && url.getRawFragment() == null) return url;
        } catch (IllegalArgumentException ignored) { }
        return null;
    }

    private static String permissionError(Context context) {
        String code = permissionCode(context);
        if ("PRECISE_PERMISSION".equals(code)) return "请允许山兔使用精确定位，再开启后台位置共享。";
        if ("NOTIFICATION_PERMISSION".equals(code)) return "请允许山兔显示好友位置共享通知，再开启后台位置共享。";
        return "";
    }

    private static String permissionCode(Context context) {
        if (context.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
            return "PRECISE_PERMISSION";
        }
        NotificationManager notifications = context.getSystemService(NotificationManager.class);
        NotificationChannel channel = notifications == null ? null : notifications.getNotificationChannel(CHANNEL);
        if (notifications == null || !notifications.areNotificationsEnabled() ||
            (channel != null && channel.getImportance() == NotificationManager.IMPORTANCE_NONE) ||
            (Build.VERSION.SDK_INT >= 33 && context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)) {
            return "NOTIFICATION_PERMISSION";
        }
        return "";
    }

    private static boolean allowed(Context context) { return permissionError(context).isEmpty(); }

    @Override public IBinder onBind(Intent intent) { return null; }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        Grant current = grant;
        if (current == null || current.expiresAt <= System.currentTimeMillis() || !allowed(this)) {
            stopGrant(current, !allowed(this) ? permissionCode(this) : "LOCATION_GRANT_INACTIVE");
            return START_NOT_STICKY;
        }
        try {
            if (Build.VERSION.SDK_INT >= 29) startForeground(NOTIFICATION_ID, buildNotification(), ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION);
            else startForeground(NOTIFICATION_ID, buildNotification());
        } catch (RuntimeException error) {
            stopGrant(current, "SERVICE_START_FAILED");
            return START_NOT_STICKY;
        }
        if (running == current) return START_NOT_STICKY;
        boolean startGps = running == null;
        latest = null;
        running = current;
        current.state = "waiting_gps";
        untilElapsed = SystemClock.elapsedRealtime() + Math.min(MAX_GRANT_MS, Math.max(0, current.expiresAt - System.currentTimeMillis()));
        updateWakeLock();
        if (startGps) {
            manager = getSystemService(LocationManager.class);
            try {
                if (manager == null) throw new IllegalStateException();
                current.code = manager.isProviderEnabled(LocationManager.GPS_PROVIDER) ? "" : "GPS_DISABLED";
                manager.requestLocationUpdates(LocationManager.GPS_PROVIDER, GPS_INTERVAL_MS, 0, this, Looper.getMainLooper());
                Location cached = manager.getLastKnownLocation(LocationManager.GPS_PROVIDER);
                if (cached != null) onLocationChanged(cached);
            } catch (RuntimeException error) {
                stopGrant(current, "GPS_PROVIDER_UNAVAILABLE");
                return START_NOT_STICKY;
            }
        }
        handler.removeCallbacks(publishLatest);
        handler.post(publishLatest);
        return START_NOT_STICKY;
    }

    private Notification buildNotification() {
        NotificationManager notifications = getSystemService(NotificationManager.class);
        notifications.createNotificationChannel(new NotificationChannel(CHANNEL, "好友位置共享", NotificationManager.IMPORTANCE_LOW));
        Intent app = getPackageManager().getLaunchIntentForPackage(getPackageName());
        Notification.Builder notification = new Notification.Builder(this, CHANNEL)
            .setContentTitle("山兔正在共享位置")
            .setContentText("每 30 秒向本队更新 GPS 位置，可在队伍中关闭。")
            .setSmallIcon(android.R.drawable.ic_menu_mylocation)
            .setOnlyAlertOnce(true)
            .setOngoing(true)
            .setVisibility(Notification.VISIBILITY_PRIVATE);
        if (app != null) notification.setContentIntent(PendingIntent.getActivity(this, 0, app,
            PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        return notification.build();
    }

    private void updateWakeLock() {
        if (wakeLock == null) {
            PowerManager power = getSystemService(PowerManager.class);
            if (power == null) return;
            wakeLock = power.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "Shantu:SocialLocation");
            wakeLock.setReferenceCounted(false);
        }
        if (wakeLock.isHeld()) wakeLock.release();
        wakeLock.acquire(Math.max(1, untilElapsed - SystemClock.elapsedRealtime()));
    }

    private void stopGrant(Grant expected, String code) {
        synchronized (SocialLocationService.class) {
            if (grant == expected) {
                grant = null;
                inactiveCode = code;
            }
            if (grant == null) stopSelf();
        }
    }

    @Override public void onLocationChanged(Location fix) {
        long age = ageMs(fix);
        boolean mock = Build.VERSION.SDK_INT >= 31 ? fix.isMock() : fix.isFromMockProvider();
        if (!fix.hasAccuracy() || !LocationFixPolicy.shareableGps(fix.getProvider(), mock, age, fix.getAccuracy(),
            fix.getLongitude(), fix.getLatitude())) return;
        if (latest == null || fix.getElapsedRealtimeNanos() > latest.getElapsedRealtimeNanos()) {
            latest = new Location(fix);
            Grant current = running;
            if (current != null && current == grant) {
                current.lastGpsElapsed = fix.getElapsedRealtimeNanos() / 1_000_000L;
                current.lastGpsAt = fix.getTime();
                if ("waiting_gps".equals(current.state)) { current.state = "ready"; current.code = ""; }
            }
        }
    }

    @Override public void onProviderDisabled(String provider) {
        if (!LocationManager.GPS_PROVIDER.equals(provider)) return;
        latest = null;
        Grant current = running;
        if (current != null) {
            current.lastGpsElapsed = 0;
            current.state = "waiting_gps";
            current.code = "GPS_DISABLED";
        }
    }

    @Override public void onProviderEnabled(String provider) {
        Grant current = running;
        if (current != null && LocationManager.GPS_PROVIDER.equals(provider) && "GPS_DISABLED".equals(current.code)) {
            current.code = "";
        }
    }

    private static long ageMs(Location fix) {
        return (SystemClock.elapsedRealtimeNanos() - fix.getElapsedRealtimeNanos()) / 1_000_000L;
    }

    private final Runnable publishLatest = new Runnable() {
        @Override public void run() {
            Grant current = running;
            long timeLeft = untilElapsed - SystemClock.elapsedRealtime();
            if (current == null || current != grant || timeLeft <= 0 || current.expiresAt <= System.currentTimeMillis() || !allowed(SocialLocationService.this)) {
                stopGrant(current, !allowed(SocialLocationService.this) ? permissionCode(SocialLocationService.this) : "LOCATION_GRANT_INACTIVE");
                return;
            }
            Location fix = latest;
            if (!sending && fix != null && fix.getElapsedRealtimeNanos() > sentFix && ageMs(fix) <= MAX_FIX_AGE_MS) {
                sending = true;
                current.state = "uploading";
                current.code = "";
                current.lastAttemptAt = System.currentTimeMillis();
                publisher.execute(() -> {
                    boolean sent = publish(current, fix);
                    handler.post(() -> {
                        if (sent && current == running) sentFix = fix.getElapsedRealtimeNanos();
                        sending = false;
                    });
                });
            }
            handler.postDelayed(this, Math.min(INTERVAL_MS, timeLeft));
        }
    };

    private boolean publish(Grant current, Location fix) {
        if (current != grant || System.currentTimeMillis() >= current.expiresAt || !allowed(this)) return false;
        HttpsURLConnection connection = null;
        try {
            long time = fix.getTime();
            long now = System.currentTimeMillis();
            if (time <= 0 || time > now + 5000 || now - time > MAX_FIX_AGE_MS) return retry(current, "FIX_TIME_INVALID");
            byte[] body = new JSONObject().put("action", "locations").put("secret", current.secret)
                .put("source", "gps")
                .put("teamPolicy", true).put("uploadOnly", true).put("teamId", current.teamId).put("grantToken", current.grantToken)
                .put("fix", new JSONObject().put("lng", fix.getLongitude()).put("lat", fix.getLatitude())
                    .put("time", time).put("accuracy", fix.getAccuracy()))
                .toString().getBytes(StandardCharsets.UTF_8);
            connection = (HttpsURLConnection) current.endpoint.toURL().openConnection();
            activeConnection = connection;
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(8000);
            connection.setReadTimeout(8000);
            connection.setRequestMethod("POST");
            connection.setRequestProperty("Content-Type", "application/json");
            connection.setDoOutput(true);
            connection.setFixedLengthStreamingMode(body.length);
            if (current != grant || !allowed(this)) return false;
            try (OutputStream output = connection.getOutputStream()) { output.write(body); }
            int status = connection.getResponseCode();
            try (InputStream input = status >= 400 ? connection.getErrorStream() : connection.getInputStream()) {
                if (input == null) return retry(current, "HTTP_RESPONSE");
                ByteArrayOutputStream json = new ByteArrayOutputStream();
                byte[] chunk = new byte[1024];
                for (int count; (count = input.read(chunk)) != -1;) {
                    if (json.size() + count > 65_536) return retry(current, "HTTP_RESPONSE");
                    json.write(chunk, 0, count);
                }
                JSONObject response = new JSONObject(new String(json.toByteArray(), StandardCharsets.UTF_8));
                if (!response.optBoolean("ok")) {
                    if ("LOCATION_GRANT_INACTIVE".equals(response.optString("code"))) {
                        handler.post(() -> stopGrant(current, "LOCATION_GRANT_INACTIVE"));
                        return false;
                    }
                    return retry(current, "UPLOAD_REJECTED");
                }
                if (status != 200) return retry(current, "HTTP_RESPONSE");
                JSONObject data = response.optJSONObject("data");
                if (data == null) return retry(current, "HTTP_RESPONSE");
                long renewed = data.optLong("expiresAt");
                if (!data.optBoolean("enabled") || !current.teamId.equals(data.optString("teamId")) || renewed <= System.currentTimeMillis()) {
                    handler.post(() -> stopGrant(current, "LOCATION_GRANT_INACTIVE"));
                    return false;
                }
                long acceptedFixAt = data.optLong("myFixTime");
                if (!acceptedUpload(time, acceptedFixAt, System.currentTimeMillis())) return retry(current, "FIX_NOT_ACCEPTED");
                handler.post(() -> {
                    if (current != grant || current != running) return;
                    current.lastAcceptedFixAt = acceptedFixAt;
                    current.lastAcceptedAt = System.currentTimeMillis();
                    current.state = "accepted";
                    current.code = "";
                    if (renewed - current.expiresAt < 60_000) return;
                    long remaining = Math.min(MAX_GRANT_MS, renewed - System.currentTimeMillis());
                    if (remaining <= 0) return;
                    current.expiresAt = System.currentTimeMillis() + remaining;
                    untilElapsed = SystemClock.elapsedRealtime() + remaining;
                    updateWakeLock();
                });
                return true;
            }
        } catch (Exception ignored) {
            return retry(current, "NETWORK_ERROR");
        } finally {
            activeConnection = null;
            if (connection != null) connection.disconnect();
        }
    }

    static boolean acceptedUpload(long submittedAt, long acceptedAt, long now) {
        return submittedAt > 0 && acceptedAt >= submittedAt && acceptedAt <= now + 10_000L;
    }

    private boolean retry(Grant current, String code) {
        handler.post(() -> {
            if (current != grant || current != running || "GPS_DISABLED".equals(current.code)) return;
            current.state = "retry";
            current.code = code;
        });
        return false;
    }

    @Override public void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        if (manager != null) try { manager.removeUpdates(this); } catch (RuntimeException ignored) { }
        if (wakeLock != null && wakeLock.isHeld()) wakeLock.release();
        HttpsURLConnection connection = activeConnection;
        if (connection != null) connection.disconnect();
        publisher.shutdownNow();
        latest = null;
        synchronized (SocialLocationService.class) {
            if (grant == running) grant = null;
        }
        running = null;
        super.onDestroy();
    }
}
