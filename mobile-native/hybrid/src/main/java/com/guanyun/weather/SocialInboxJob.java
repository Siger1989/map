package com.guanyun.weather;

import android.app.job.JobParameters;
import android.app.job.JobService;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONArray;
import org.json.JSONObject;

/** A summary-only inbox check. Browsing and location-sharing credentials never enter this job. */
public final class SocialInboxJob extends JobService {
    private static final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final Handler main = new Handler(Looper.getMainLooper());
    private volatile JobParameters active;
    static void checkSoon(Context context) { executor.execute(() -> fetch(context)); }

    @Override public boolean onStartJob(JobParameters params) {
        active = params;
        executor.execute(() -> {
            if (active == params) fetch(this);
            main.post(() -> { if (active == params) { active = null; jobFinished(params, false); } });
        });
        return true;
    }
    @Override public boolean onStopJob(JobParameters params) { active = null; return false; }

    private static void fetch(Context c) {
        if (SocialNotifications.foreground || !SocialNotifications.allowed(c)) return;
        SharedPreferences p = SocialNotifications.prefs(c);
        String user = p.getString("user", ""), token = p.getString("token", "");
        URI endpoint = SocialLocationService.buildEndpoint(c);
        if (endpoint == null || token.isEmpty()) return;
        HttpsURLConnection connection = null;
        try {
            byte[] body = new JSONObject().put("action", "notificationInbox").put("user", user)
                .put("notificationToken", token).toString().getBytes(StandardCharsets.UTF_8);
            connection = (HttpsURLConnection) endpoint.toURL().openConnection();
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(8000);
            connection.setReadTimeout(8000);
            connection.setRequestMethod("POST");
            connection.setRequestProperty("Content-Type", "application/json");
            connection.setDoOutput(true);
            connection.setFixedLengthStreamingMode(body.length);
            try (OutputStream output = connection.getOutputStream()) { output.write(body); }
            if (connection.getResponseCode() != 200) return;
            try (InputStream input = connection.getInputStream(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                byte[] chunk = new byte[2048];
                for (int n; (n = input.read(chunk)) != -1;) {
                    if (out.size() + n > 128 * 1024) return;
                    out.write(chunk, 0, n);
                }
                JSONObject response = new JSONObject(out.toString("UTF-8"));
                if (!response.optBoolean("ok") || SocialNotifications.foreground || !token.equals(p.getString("token", ""))) return;
                JSONArray items = response.getJSONObject("data").getJSONArray("items");
                for (int i = items.length() - 1; i >= 0; i--) {
                    JSONObject item = items.getJSONObject(i);
                    SocialNotifications.update(c, item.getString("peer"), item.getString("name"),
                        item.getString("id"), item.getLong("time"), false);
                }
            }
        } catch (Exception ignored) { /* The next scheduled check retries transient failures. */ }
        finally { if (connection != null) connection.disconnect(); }
    }
}
