package com.guanyun.weather;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.webkit.JavascriptInterface;
import java.util.UUID;
import org.json.JSONObject;

public final class SocialNotifications {
    static final String CHANNEL = "shantu-chat-messages";
    static final int JOB = 7632;
    private static final String OPEN = "com.guanyun.weather.OPEN_SOCIAL_MESSAGE";
    private final MainActivity activity;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private int quickChecks;
    static volatile boolean foreground;
    private final Runnable quickPoll = new Runnable() {
        public void run() {
            if (foreground || quickChecks-- <= 0) return;
            SocialInboxJob.checkSoon(activity.getApplicationContext());
            if (quickChecks > 0) handler.postDelayed(this, 30_000);
        }
    };

    SocialNotifications(MainActivity activity) { this.activity = activity; }
    static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(CHANNEL, Context.MODE_PRIVATE);
    }
    static boolean allowed(Context c) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        return nm != null && nm.areNotificationsEnabled() && (nm.getNotificationChannel(CHANNEL) == null ||
            nm.getNotificationChannel(CHANNEL).getImportance() != NotificationManager.IMPORTANCE_NONE);
    }
    private void channel() {
        activity.getSystemService(NotificationManager.class).createNotificationChannel(
            new NotificationChannel(CHANNEL, "好友私聊", NotificationManager.IMPORTANCE_HIGH));
    }
    @JavascriptInterface public void requestPermission() {
        if (!activity.trustedForeground()) return;
        activity.runOnUiThread(() -> {
            if (!activity.trustedForeground()) return;
            channel();
            if (Build.VERSION.SDK_INT >= 33 && activity.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED &&
                !prefs(activity).getBoolean("prompted", false)) {
                prefs(activity).edit().putBoolean("prompted", true).apply();
                activity.requestPermissions(new String[]{ Manifest.permission.POST_NOTIFICATIONS }, 7632);
            }
        });
    }
    @JavascriptInterface public boolean configured(String user) {
        return activity.trustedForeground() && user != null && user.equals(prefs(activity).getString("user", "")) &&
            prefs(activity).contains("token") && activity.getSystemService(JobScheduler.class).getPendingJob(JOB) != null;
    }
    @JavascriptInterface public void configure(String user, String token) {
        if (!activity.trustedForeground() || user == null || !user.matches("[A-F0-9]{12}") ||
            token == null || !token.matches("[a-f0-9]{64}")) return;
        channel();
        SharedPreferences p = prefs(activity);
        SharedPreferences.Editor edit = p.edit();
        if (!user.equals(p.getString("user", user))) edit.clear();
        edit.putString("user", user).putString("token", token).apply();
        JobScheduler jobs = activity.getSystemService(JobScheduler.class);
        if (jobs.getPendingJob(JOB) == null) jobs.schedule(new JobInfo.Builder(JOB, new ComponentName(activity, SocialInboxJob.class))
            .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPeriodic(15 * 60_000L).setPersisted(true).build());
    }
    @JavascriptInterface public void seen(String peer, String id, long time) {
        if (activity.trustedForeground()) update(activity, peer, "", id, time, true);
    }
    @JavascriptInterface public void incoming(String peer, String name, String id, long time) {
        if (activity.trustedForeground()) update(activity, peer, name, id, time, false);
    }
    static synchronized void update(Context c, String peer, String name, String id, long time, boolean read) {
        if (peer == null || !peer.matches("[A-F0-9]{12}") || id == null || !id.matches("[a-f0-9]{64}") || time <= 0) return;
        SharedPreferences p = prefs(c);
        long previous = p.getLong("time:" + peer, 0);
        int order = time == previous ? id.compareTo(p.getString("id:" + peer, "")) : Long.compare(time, previous);
        if (order < 0 || (order == 0 && !read)) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (read) nm.cancel(peer, JOB);
        else {
            if (!allowed(c) || name == null || name.isEmpty()) return;
            String ticket = UUID.randomUUID().toString();
            Intent open = new Intent(c, NativeReactActivity.class).setAction(OPEN).addCategory("shantu.chat." + peer)
                .putExtra("peer", peer).putExtra("ticket", ticket).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            PendingIntent target = PendingIntent.getActivity(c, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            nm.notify(peer, JOB, new Notification.Builder(c, CHANNEL).setSmallIcon(android.R.drawable.sym_action_chat)
                .setContentTitle(name).setContentText("发来一条私聊消息，点此查看").setCategory(Notification.CATEGORY_MESSAGE)
                .setWhen(time).setAutoCancel(true).setVisibility(Notification.VISIBILITY_PRIVATE).setContentIntent(target).build());
            p.edit().putString("ticket:" + peer, ticket).putString("name:" + peer, name).apply();
        }
        p.edit().putLong("time:" + peer, time).putString("id:" + peer, id).apply();
    }
    synchronized void accept(Intent intent) {
        if (intent == null || !OPEN.equals(intent.getAction())) return;
        String peer = intent.getStringExtra("peer"), ticket = intent.getStringExtra("ticket");
        SharedPreferences p = prefs(activity);
        if (peer != null && ticket != null && ticket.equals(p.getString("ticket:" + peer, null))) {
            p.edit().remove("ticket:" + peer).putString("open", peer).apply();
        }
    }
    @JavascriptInterface public synchronized String takeOpen() {
        if (!activity.trustedForeground()) return "";
        SharedPreferences p = prefs(activity);
        String peer = p.getString("open", "");
        if (peer.isEmpty()) return "";
        p.edit().remove("open").apply();
        try { return new JSONObject().put("peer", peer).put("name", p.getString("name:" + peer, "好友")).toString(); }
        catch (Exception ignored) { return ""; }
    }
    void resume() { foreground = true; handler.removeCallbacks(quickPoll); }
    void pause() {
        foreground = false;
        handler.removeCallbacks(quickPoll);
        if (prefs(activity).contains("token") && allowed(activity)) {
            quickChecks = 6;
            handler.postDelayed(quickPoll, 30_000);
        }
    }
    void close() { handler.removeCallbacks(quickPoll); }
}
