package com.guanyun.weather;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.SystemClock;
import android.util.Log;

/** Periodically checks active recording sessions in the background and alerts the user if killed. */
public final class RecordingWatchdog extends BroadcastReceiver {
    private static final String TAG = "ShantuRecording";
    static final String ACTION_WATCHDOG = "com.guanyun.weather.RECORDING_WATCHDOG";
    static final String ALERT_CHANNEL = "trip-recording-alert";
    static final int ALERT_NOTIFICATION_ID = 52;
    private static final long WATCHDOG_INTERVAL_MS = 5 * 60 * 1000L;

    private static PendingIntent alarmIntent(Context context, int flags) {
        Intent intent = new Intent(context, RecordingWatchdog.class).setAction(ACTION_WATCHDOG);
        return PendingIntent.getBroadcast(context, 0, intent, flags);
    }

    static void schedule(Context context) {
        try {
            AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (alarms == null) return;
            PendingIntent pending = alarmIntent(context, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
            alarms.setAndAllowWhileIdle(
                AlarmManager.ELAPSED_REALTIME_WAKEUP,
                SystemClock.elapsedRealtime() + WATCHDOG_INTERVAL_MS,
                pending
            );
        } catch (Exception error) {
            Log.w(TAG, "Recording watchdog schedule failed: " + error.getClass().getSimpleName());
        }
    }

    static void cancel(Context context) {
        try {
            AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (alarms == null) return;
            PendingIntent pending = alarmIntent(context, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_NO_CREATE);
            if (pending != null) {
                alarms.cancel(pending);
                pending.cancel();
            }
        } catch (Exception ignored) { }
    }

    static void notifyInterrupted(Context context) {
        notifyInterrupted(context, "点按打开山兔继续记录，已记录的轨迹都在");
    }

    static void notifyInterrupted(Context context, String text) {
        try {
            NotificationManager notifications = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (notifications == null) return;
            notifications.createNotificationChannel(
                new NotificationChannel(ALERT_CHANNEL, "轨迹记录中断提醒", NotificationManager.IMPORTANCE_HIGH)
            );
            Intent launch = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
            if (launch == null) {
                launch = new Intent(context, MainActivity.class)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            }
            PendingIntent contentIntent = PendingIntent.getActivity(
                context,
                ALERT_NOTIFICATION_ID,
                launch,
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
            );
            Notification notification = new Notification.Builder(context, ALERT_CHANNEL)
                .setSmallIcon(android.R.drawable.ic_menu_mylocation)
                .setContentTitle("轨迹记录被系统中断")
                .setContentText(text)
                .setAutoCancel(true)
                .setContentIntent(contentIntent)
                .build();
            notifications.notify(ALERT_NOTIFICATION_ID, notification);
        } catch (Exception ignored) { }
    }

    static void clearInterrupted(Context context) {
        try {
            NotificationManager notifications = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (notifications != null) notifications.cancel(ALERT_NOTIFICATION_ID);
        } catch (Exception ignored) { }
    }

    @Override public void onReceive(Context context, Intent intent) {
        try {
            String expectedId = RecordingStore.recoverableSessionId(context);
            if (expectedId == null) {
                cancel(context);
                return;
            }
            String action = intent == null ? null : intent.getAction();
            if (Intent.ACTION_BOOT_COMPLETED.equals(action) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) {
                notifyInterrupted(context, "上次轨迹记录未结束，点按继续记录");
                return;
            }
            if (!expectedId.equals(RecordingService.activeSessionId())) {
                Log.i(TAG, "Recording watchdog found a stopped service for an active checkpoint");
                if (!RecordingService.recoverIfNeeded(context)) {
                    notifyInterrupted(context);
                }
            } else {
                RecordingService.nudgeFrozenIfNeeded(context, expectedId);
            }
            schedule(context);
        } catch (Exception error) {
            Log.w(TAG, "Recording watchdog check failed: " + error.getClass().getSimpleName());
        }
    }
}
