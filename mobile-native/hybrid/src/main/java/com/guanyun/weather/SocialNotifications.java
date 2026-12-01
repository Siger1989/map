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
import java.util.Set;
import java.util.UUID;
import org.json.JSONObject;

public final class SocialNotifications {
    static final String CHANNEL = "shantu-chat-messages";
    static final int JOB = 7632;
    private static final String OPEN = "com.guanyun.weather.OPEN_SOCIAL_MESSAGE";
    static final String PRIVATE = "private";
    static final String TEAM = "team";
    static final String INVITE = "invite";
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
        if (Build.VERSION.SDK_INT >= 33 &&
            c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return false;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        return nm != null && nm.areNotificationsEnabled() && (nm.getNotificationChannel(CHANNEL) == null ||
            nm.getNotificationChannel(CHANNEL).getImportance() != NotificationManager.IMPORTANCE_NONE);
    }
    private void channel() {
        activity.getSystemService(NotificationManager.class).createNotificationChannel(
            new NotificationChannel(CHANNEL, "好友与队伍", NotificationManager.IMPORTANCE_HIGH));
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
    @JavascriptInterface public boolean allowedForApp() {
        return activity.trustedForeground() && allowed(activity);
    }
    @JavascriptInterface public void resetIdentity() {
        if (activity.trustedForeground()) clearIdentity(activity);
    }
    private static synchronized void clearIdentity(Context context) {
        SharedPreferences store = prefs(context);
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (manager != null) for (String key : store.getAll().keySet()) {
            if (key.startsWith("time:")) manager.cancel(key.substring(5), JOB);
        }
        store.edit().clear().apply();
        JobScheduler scheduler = context.getSystemService(JobScheduler.class);
        if (scheduler != null) scheduler.cancel(JOB);
    }
    @JavascriptInterface public void configure(String user, String token) {
        if (!activity.trustedForeground() || user == null || !user.matches("[A-F0-9]{12}") ||
            token == null || !token.matches("[a-f0-9]{64}")) return;
        channel();
        SharedPreferences p = prefs(activity);
        if (!user.equals(p.getString("user", user))) clearIdentity(activity);
        p.edit().putString("user", user).putString("token", token).apply();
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
    @JavascriptInterface public void incomingTeam(String teamId, String name, String id, long time) {
        if (activity.trustedForeground()) update(activity, TEAM, teamId, name, id, time, false);
    }
    @JavascriptInterface public void seenTeam(String teamId, String id, long time) {
        if (activity.trustedForeground()) update(activity, TEAM, teamId, "", id, time, true);
    }
    @JavascriptInterface public void incomingTeamInvite(String peer, String name, String id, long time) {
        if (activity.trustedForeground()) update(activity, INVITE, peer, name, id, time, false);
    }
    @JavascriptInterface public void seenTeamInvite(String peer, String id, long time) {
        if (activity.trustedForeground()) update(activity, INVITE, peer, "", id, time, true);
    }
    static String targetKey(String scope, String target) {
        if (target == null) return null;
        if (TEAM.equals(scope) && target.matches("[a-f0-9]{32}")) return TEAM + ":" + target;
        if (!target.matches("[A-F0-9]{12}")) return null;
        if (INVITE.equals(scope)) return INVITE + ":" + target;
        return PRIVATE.equals(scope) ? target : null;
    }
    static void update(Context c, String peer, String name, String id, long time, boolean read) {
        update(c, PRIVATE, peer, name, id, time, read);
    }
    static synchronized void update(Context c, String scope, String targetId, String name, String id, long time, boolean read) {
        String key = targetKey(scope, targetId);
        if (key == null || id == null || !id.matches("[a-f0-9]{64}") || time <= 0) return;
        SharedPreferences p = prefs(c);
        long previous = p.getLong("time:" + key, 0);
        int order = time == previous ? id.compareTo(p.getString("id:" + key, "")) : Long.compare(time, previous);
        if (order < 0 || (order == 0 && !read)) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null) return;
        if (read) nm.cancel(key, JOB);
        else {
            if (!allowed(c) || name == null || name.isEmpty()) return;
            String ticket = UUID.randomUUID().toString();
            Intent open = new Intent(c, NativeReactActivity.class).setAction(OPEN).addCategory("shantu.chat." + key)
                .putExtra("scope", scope).putExtra("peer", targetId).putExtra("ticket", ticket)
                .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            PendingIntent target = PendingIntent.getActivity(c, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            String text = TEAM.equals(scope) ? "发来一条队伍消息，点此查看" :
                INVITE.equals(scope) ? "邀请你加入队伍，点此查看" : "发来一条私聊消息，点此查看";
            nm.notify(key, JOB, new Notification.Builder(c, CHANNEL).setSmallIcon(android.R.drawable.sym_action_chat)
                .setContentTitle(name).setContentText(text).setCategory(Notification.CATEGORY_MESSAGE)
                .setWhen(time).setAutoCancel(true).setVisibility(Notification.VISIBILITY_PRIVATE).setContentIntent(target).build());
            p.edit().putString("ticket:" + key, ticket).putString("name:" + key, name).apply();
        }
        p.edit().putLong("time:" + key, time).putString("id:" + key, id).apply();
    }
    static synchronized void cancelInactiveInvites(Context c, Set<String> pending) {
        SharedPreferences p = prefs(c);
        NotificationManager manager = c.getSystemService(NotificationManager.class);
        if (manager == null) return;
        SharedPreferences.Editor edit = p.edit();
        for (String field : p.getAll().keySet()) {
            if (!field.startsWith("ticket:invite:")) continue;
            String key = field.substring("ticket:".length());
            if (!pending.contains(key.substring("invite:".length()))) {
                manager.cancel(key, JOB);
                edit.remove(field);
            }
        }
        edit.apply();
    }
    synchronized void accept(Intent intent) {
        if (intent == null || !OPEN.equals(intent.getAction())) return;
        String peer = intent.getStringExtra("peer"), ticket = intent.getStringExtra("ticket");
        String scope = intent.getStringExtra("scope");
        String key = targetKey(scope == null ? PRIVATE : scope, peer);
        SharedPreferences p = prefs(activity);
        if (key != null && ticket != null && ticket.equals(p.getString("ticket:" + key, null))) {
            p.edit().remove("ticket:" + key).putString("open", key).apply();
        }
    }
    @JavascriptInterface public synchronized String takeOpen() {
        if (!activity.trustedForeground()) return "";
        SharedPreferences p = prefs(activity);
        String key = p.getString("open", "");
        if (key.isEmpty()) return "";
        p.edit().remove("open").apply();
        int separator = key.indexOf(':');
        String scope = separator < 0 ? PRIVATE : key.substring(0, separator);
        String peer = separator < 0 ? key : key.substring(separator + 1);
        try { return new JSONObject().put("scope", scope).put("peer", peer).put("name", p.getString("name:" + key, "好友")).toString(); }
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
