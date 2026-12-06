package com.guanyun.weather;

import android.content.Context;
import android.content.SharedPreferences;

/** Device-local acceptance threshold, independent of historical recording data. */
final class RecordingPreferences {
    static final int DEFAULT_ACCURACY = 30;
    /** The former default rejected most ordinary outdoor GPS fixes and produced long straight gaps. */
    private static final int LEGACY_DEFAULT_ACCURACY = 5;
    static boolean valid(double metres) { return !Double.isNaN(metres) && !Double.isInfinite(metres) && metres == Math.rint(metres) && metres >= 5 && metres <= 80; }
    private static SharedPreferences prefs(Context context) { return context.getSharedPreferences("recording-preferences-v1", Context.MODE_PRIVATE); }
    static int accuracy(Context context) {
        try {
            SharedPreferences prefs = prefs(context);
            if (!prefs.getBoolean("default-accuracy-v2", false)) {
                SharedPreferences.Editor editor = prefs.edit().putBoolean("default-accuracy-v2", true);
                if (prefs.contains("maximum-accuracy") && prefs.getInt("maximum-accuracy", DEFAULT_ACCURACY) == LEGACY_DEFAULT_ACCURACY)
                    editor.putInt("maximum-accuracy", DEFAULT_ACCURACY);
                editor.commit();
            }
            int value = prefs.getInt("maximum-accuracy", DEFAULT_ACCURACY);
            return valid(value) ? value : DEFAULT_ACCURACY;
        }
        catch (ClassCastException e) { return DEFAULT_ACCURACY; }
    }
    static synchronized boolean saveAccuracy(Context context, double metres) {
        if (!valid(metres)) return false;
        SharedPreferences prefs = prefs(context);
        int previous = accuracy(context);
        if (prefs.edit().putInt("maximum-accuracy", (int)metres).commit()) return true;
        // A failed disk commit can still change the in-memory preference; restore that value too.
        prefs.edit().putInt("maximum-accuracy", previous).commit();
        return false;
    }
    static boolean oemKeepaliveAcknowledged(Context context) {
        try { return prefs(context).getBoolean("oem-keepalive-ack-v1", false); }
        catch (ClassCastException e) { return false; }
    }
    static synchronized void setOemKeepaliveAcknowledged(Context context, boolean acknowledged) {
        prefs(context).edit().putBoolean("oem-keepalive-ack-v1", acknowledged).commit();
    }
    static synchronized void recordBackgroundFreeze(Context context, long timestampMs, int gapSeconds) {
        int clampedGap = Math.max(1, Math.min(86_400, gapSeconds));
        prefs(context).edit()
            .putLong("bg-freeze-at", Math.max(1L, timestampMs))
            .putInt("bg-freeze-gap-sec", clampedGap)
            .putBoolean("oem-keepalive-ack-v1", false)
            .commit();
    }
    static synchronized void clearBackgroundFreeze(Context context) {
        prefs(context).edit()
            .remove("bg-freeze-at")
            .remove("bg-freeze-gap-sec")
            .commit();
    }
    static long backgroundFreezeAt(Context context) {
        try { return Math.max(0L, prefs(context).getLong("bg-freeze-at", 0L)); }
        catch (ClassCastException e) { return 0L; }
    }
    static int backgroundFreezeGapSeconds(Context context) {
        try { return Math.max(0, prefs(context).getInt("bg-freeze-gap-sec", 0)); }
        catch (ClassCastException e) { return 0; }
    }
    static boolean hasRecentBackgroundFreeze(Context context) {
        return backgroundFreezeAt(context) > 0L;
    }
}
