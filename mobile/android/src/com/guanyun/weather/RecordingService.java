package com.guanyun.weather;

import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.location.*;
import android.os.*;
import android.util.Log;
import java.util.HashMap;
import java.util.Map;

/** Explicit foreground recording survives WebView pause; no silent boot restart. */
public final class RecordingService extends Service implements LocationListener {
    private static final String TAG = "ShantuRecording";
    static final String EXPECTED_RECORDING_ID = "recording.expectedId";
    static final long FREEZE_HEARTBEAT_GAP_MS = 90_000L;
    static final long SILENT_LOCATION_GAP_MS = 180_000L;
    // The activity and the service both run their lifecycle callbacks on the main thread.
    private static String activeSessionId;
    private static volatile RecordingService activeInstance;
    private static volatile long lastHeartbeatElapsed;
    private static volatile long lastLocationElapsed;
    static String activeSessionId() { return activeSessionId; }
    private LocationManager manager;
    private PowerManager.WakeLock cpuLock;
    private long nextCpuLockRenewal;
    private void renewCpuLock() {
        long now = SystemClock.elapsedRealtime();
        if (cpuLock.isHeld() && now < nextCpuLockRenewal) return;
        // A non-reference-counted acquire renews the timeout without releasing the CPU first.
        cpuLock.acquire(10 * 60 * 1000L);
        nextCpuLockRenewal = now + 5 * 60 * 1000L;
    }
    private final Handler scheduler = new Handler(Looper.getMainLooper());
    private final Map<String, Long> providerIntervals = new HashMap<>();
    private final Map<String, LocationListener> providerListeners = new HashMap<>();
    private final Map<String, Long> providerActivity = new HashMap<>();
    private final Map<String, Long> providerLastElapsedFixNanos = new HashMap<>();
    private final Map<String, Long> providerLastWallFixTime = new HashMap<>();
    private static final long SILENT_PROVIDER_RETRY_MS = 120_000L;
    private static final String[] PROVIDERS = {LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER};
    private long lastMotion;
    private Location motionAnchor;
    private String sampleSessionId;
    private final Runnable refreshPolicy = new Runnable() {
        @Override public void run() {
            try {
                if (!RecordingStore.isRecording(RecordingService.this)) {
                    RecordingWatchdog.cancel(RecordingService.this);
                    RecordingWatchdog.clearInterrupted(RecordingService.this);
                    stopSelf();
                    return;
                }
                long now = SystemClock.elapsedRealtime();
                long prev = lastHeartbeatElapsed;
                lastHeartbeatElapsed = now;
                if (prev > 0L && now - prev >= FREEZE_HEARTBEAT_GAP_MS) {
                    handleFreezeRecovery(now - prev);
                }
                renewCpuLock();
                configureRequests();
            } catch (SecurityException e) {
                RecordingStore.error(RecordingService.this, "需要精确定位权限，恢复授权后将自动续录");
                stopSelf();
                return;
            }
            catch (Exception e) { RecordingStore.error(RecordingService.this, "定位请求调整失败，正在重试"); }
            scheduler.postDelayed(this, 10000);
        }
    };
    private static final String CHANNEL = "trip-recording";
    @Override public void onCreate() {
        super.onCreate();
        manager = (LocationManager)getSystemService(LOCATION_SERVICE);
        cpuLock=((PowerManager)getSystemService(POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK,"Shantu:Recording");
        cpuLock.setReferenceCounted(false);
        lastMotion = SystemClock.elapsedRealtime();
        ((NotificationManager)getSystemService(NOTIFICATION_SERVICE)).createNotificationChannel(new NotificationChannel(CHANNEL,"轨迹记录",NotificationManager.IMPORTANCE_LOW));
    }
    private void configureRequests() throws Exception {
        if (checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
            throw new SecurityException("Precise location permission unavailable");
        }
        org.json.JSONObject policy = SamplingPreferences.read(this);
        long interval = SamplingPolicy.requestInterval(policy.getInt("intervalSeconds"),
            policy.getBoolean("adaptive"), SystemClock.elapsedRealtime() - lastMotion);
        boolean available = false;
        long now = SystemClock.elapsedRealtime();
        for (String name : PROVIDERS) {
            try {
                if (!manager.isProviderEnabled(name)) {
                    providerIntervals.remove(name);
                    providerActivity.remove(name);
                    continue;
                }
                Long priorInterval = providerIntervals.get(name);
                boolean silent = priorInterval != null &&
                    now - providerActivity.getOrDefault(name, 0L) >= SILENT_PROVIDER_RETRY_MS;
                if (silent) {
                    Log.i(TAG, "Rebinding silent location provider: " + name);
                    unbindProvider(name);
                }
                if (silent || !Long.valueOf(interval).equals(priorInterval)) {
                    LocationListener listener = providerListeners.computeIfAbsent(name, ProviderListener::new);
                    manager.requestLocationUpdates(name, interval, 0, listener, Looper.getMainLooper());
                    providerIntervals.put(name, interval);
                    providerActivity.putIfAbsent(name, now);
                }
                available = true;
            } catch (IllegalArgumentException | SecurityException unavailableProvider) {
                // Retry this provider on the next refresh while the other registration can keep recording.
                available |= providerIntervals.containsKey(name);
            }
        }
        if (!available) RecordingStore.error(this, "定位信号不可用；恢复后将自动继续");
    }
    private final class ProviderListener implements LocationListener {
        private final String provider;

        ProviderListener(String provider) { this.provider = provider; }

        @Override public void onLocationChanged(Location location) {
            if (providerListeners.get(provider) == this) RecordingService.this.onLocationChanged(location);
        }
        @Override public void onProviderEnabled(String name) {
            if (providerListeners.get(provider) == this) RecordingService.this.onProviderEnabled(name);
        }
        @Override public void onProviderDisabled(String name) {
            if (providerListeners.get(provider) == this) RecordingService.this.onProviderDisabled(name);
        }
        @Override public void onStatusChanged(String name, int status, Bundle extras) { }
    }
    private void unbindProvider(String name) {
        LocationListener listener = providerListeners.remove(name);
        providerIntervals.remove(name);
        providerActivity.remove(name);
        if (listener != null && manager != null) manager.removeUpdates(listener);
    }
    private void unbindProviders() {
        for (String name : PROVIDERS) {
            try { unbindProvider(name); }
            catch (IllegalArgumentException | SecurityException error) {
                Log.w(TAG, "Location provider cleanup failed: " + name + " (" + error.getClass().getSimpleName() + ")");
            }
        }
    }
    private boolean observeMotion(Location p) {
        if (motionAnchor == null) { motionAnchor = new Location(p); lastMotion = SystemClock.elapsedRealtime(); return true; }
        double seconds = (p.getTime() - motionAnchor.getTime()) / 1000.0;
        float distance = motionAnchor.distanceTo(p);
        if (seconds <= 0 || distance / seconds > 80) return false;
        if (distance >= Math.max(10, motionAnchor.getAccuracy() + p.getAccuracy())) {
            motionAnchor = new Location(p); lastMotion = SystemClock.elapsedRealtime(); return true;
        }
        return false;
    }
    private boolean hasValidMotionFix(Location p) {
        return p != null && p.hasAccuracy() && Float.isFinite(p.getAccuracy()) && p.getAccuracy() >= 0 &&
            p.getAccuracy() <= RecordingPreferences.accuracy(this) &&
            Double.isFinite(p.getLatitude()) && Double.isFinite(p.getLongitude()) &&
            Math.abs(p.getLatitude()) <= 85 && Math.abs(p.getLongitude()) <= 180;
    }
    private boolean isNewSampleTime(Location p, long nowWall) {
        // Apply the same wall-time acceptance window as RecordingStore before
        // treating a callback as evidence of a live provider.
        if (p.getTime() > nowWall + 5000L || p.getTime() < nowWall - 120000L) return false;
        long sampleElapsedNanos = p.getElapsedRealtimeNanos();
        if (sampleElapsedNanos > 0L) {
            long elapsedNowNanos = SystemClock.elapsedRealtimeNanos();
            Long previous = providerLastElapsedFixNanos.get(p.getProvider());
            return sampleElapsedNanos <= elapsedNowNanos &&
                elapsedNowNanos - sampleElapsedNanos <= 120_000_000_000L &&
                (previous == null || sampleElapsedNanos > previous);
        }
        Long previousWallTime = providerLastWallFixTime.get(p.getProvider());
        return previousWallTime == null || p.getTime() > previousWallTime;
    }
    private Notification notification() {
        PendingIntent open = PendingIntent.getActivity(this,0,new Intent(this,MainActivity.class),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        PendingIntent pause = PendingIntent.getService(this,1,new Intent(this,RecordingService.class).setAction("pause"),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        return new Notification.Builder(this,CHANNEL).setSmallIcon(android.R.drawable.ic_menu_mylocation).setContentTitle("山兔正在记录轨迹").setContentText("锁屏后继续记录 · 点击返回地图").setOngoing(true).setContentIntent(open).addAction(new Notification.Action.Builder(null,"暂停",pause).build()).build();
    }
    static boolean recoverIfNeeded(Context context) {
        try {
            String expectedId = RecordingStore.recoverableSessionId(context);
            if (expectedId == null) return false;
            if (expectedId.equals(activeSessionId)) {
                nudgeFrozenIfNeeded(context, expectedId);
                return true;
            }
            if (context.checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) return false;
            Intent intent = new Intent(context, RecordingService.class).setAction("recover")
                .putExtra(EXPECTED_RECORDING_ID, expectedId);
            if (Build.VERSION.SDK_INT >= 26) context.startForegroundService(intent); else context.startService(intent);
            return true;
        } catch (Exception error) {
            Log.w(TAG, "Recording recovery start failed: " + error.getClass().getSimpleName());
            /* Keep the active checkpoint intact for the next foreground retry. */
            RecordingWatchdog.notifyInterrupted(context);
            RecordingStore.error(context, "后台记录被系统中断，打开山兔后自动继续");
            return false;
        }
    }
    private void handleFreezeRecovery(long gapMs) {
        unbindProviders();
        nextCpuLockRenewal = 0L;
        renewCpuLock();
        int gapSec = (int) Math.max(1L, Math.min(86_400L, gapMs / 1000L));
        RecordingPreferences.recordBackgroundFreeze(this, System.currentTimeMillis(), gapSec);
        int mins = Math.max(1, (int) Math.round(gapSec / 60.0));
        Log.i(TAG, "Retrying location after recording heartbeat gap: " + gapSec + "s");
        RecordingStore.setQuality("后台曾被系统冻结约 " + mins + " 分钟，已尝试恢复定位；建议开启系统后台防冻结设置");
    }
    private void forceRebindProviders() {
        unbindProviders();
        nextCpuLockRenewal = 0L;
        refreshRequestsSoon();
    }
    static boolean nudgeFrozenIfNeeded(Context context, String expectedId) {
        if (expectedId == null || !expectedId.equals(activeSessionId)) return false;
        long now = SystemClock.elapsedRealtime();
        long heartbeatGap = lastHeartbeatElapsed > 0L ? now - lastHeartbeatElapsed : 0L;
        long locationGap = lastLocationElapsed > 0L ? now - lastLocationElapsed : 0L;
        if (heartbeatGap < FREEZE_HEARTBEAT_GAP_MS && locationGap < SILENT_LOCATION_GAP_MS) return false;
        if (heartbeatGap >= FREEZE_HEARTBEAT_GAP_MS) {
            lastHeartbeatElapsed = now;
            int gapSec = (int) Math.max(1L, Math.min(86_400L, heartbeatGap / 1000L));
            RecordingPreferences.recordBackgroundFreeze(context, System.currentTimeMillis(), gapSec);
            int mins = Math.max(1, (int) Math.round(gapSec / 60.0));
            RecordingStore.setQuality("后台曾被系统冻结约 " + mins + " 分钟，已尝试恢复定位；建议开启系统后台防冻结设置");
            RecordingWatchdog.notifyInterrupted(context, "后台记录曾被系统冻结约 " + mins + " 分钟，点按检查防冻结设置");
        }
        RecordingService instance = activeInstance;
        if (instance != null) instance.scheduler.post(() -> {
            if (activeInstance != instance || !expectedId.equals(activeSessionId)) return;
            // Foreground checks run every 30 s. Don't interrupt a new GPS lock attempt
            // on each check when only the location stream (not the CPU) went quiet.
            if (heartbeatGap >= FREEZE_HEARTBEAT_GAP_MS) instance.forceRebindProviders();
            else instance.refreshRequestsSoon();
        });
        return true;
    }
    @Override public int onStartCommand(Intent intent,int flags,int id) {
        String action = intent == null ? "recover" : intent.getAction();
        try {
            if ("pause".equals(action) || "finish".equals(action)) {
                activeInstance = null;
                activeSessionId = null;
                lastHeartbeatElapsed = 0L;
                lastLocationElapsed = 0L;
                RecordingStore.command(this,action);
                RecordingWatchdog.cancel(this);
                RecordingWatchdog.clearInterrupted(this);
                stopSelf();
                return START_NOT_STICKY;
            }
            if (Build.VERSION.SDK_INT >= 29) startForeground(51,notification(),ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION); else startForeground(51,notification());
            if ("recover".equals(action)) {
                String expectedId = intent == null ? null : intent.getStringExtra(EXPECTED_RECORDING_ID);
                if (activeSessionId != null && activeSessionId.equals(RecordingStore.recoverableSessionId(this))) {
                    activeInstance = this;
                    RecordingWatchdog.clearInterrupted(this);
                    nudgeFrozenIfNeeded(this, activeSessionId);
                    return START_STICKY;
                }
                if (!RecordingStore.recover(this, expectedId)) { stopSelf(id); return START_NOT_STICKY; }
            }
            else if (!RecordingStore.startOrResume(this, action, intent.getStringExtra(EXPECTED_RECORDING_ID))) {
                if (RecordingStore.isRecording(this)) return START_STICKY;
                stopSelf();
                return START_NOT_STICKY;
            }
            String nextSessionId = RecordingStore.recoverableSessionId(this);
            if (sampleSessionId != null && !sampleSessionId.equals(nextSessionId)) {
                providerLastElapsedFixNanos.clear();
                providerLastWallFixTime.clear();
            }
            sampleSessionId = nextSessionId;
            activeSessionId = nextSessionId;
            activeInstance = this;
            long nowElapsed = SystemClock.elapsedRealtime();
            lastHeartbeatElapsed = nowElapsed;
            lastLocationElapsed = nowElapsed;
            RecordingWatchdog.clearInterrupted(this);
            // Heartbeats may run more frequently than the alarm. Only start the chain here;
            // the watchdog itself schedules each subsequent check after delivery.
            RecordingWatchdog.schedule(this);
            renewCpuLock();
            lastMotion = SystemClock.elapsedRealtime(); motionAnchor = null;
            scheduler.removeCallbacks(refreshPolicy);
            scheduler.post(refreshPolicy);
        } catch (Exception e) {
            if ("recover".equals(action)) {
                Log.w(TAG, "Recording service recovery failed: " + e.getClass().getSimpleName());
                // A recovery failure must not turn the disk checkpoint into an explicit pause.
                RecordingWatchdog.notifyInterrupted(this);
                RecordingStore.error(this, "后台记录被系统中断，打开山兔后自动继续");
                stopSelf();
            } else {
                String message = e.getMessage();
                if (e instanceof SecurityException) message = "需要精确定位权限，请授权后继续";
                // A system failure must not turn an active checkpoint into a manual pause.
                RecordingStore.error(this, message == null ? "记录服务暂时不可用，回到应用后将重试" : message);
                stopSelf();
            }
            return START_NOT_STICKY;
        }
        return START_STICKY;
    }
    @Override public void onLocationChanged(Location p) {
        long nowElapsed = SystemClock.elapsedRealtime();
        if (p == null || !isNewSampleTime(p, System.currentTimeMillis())) return;
        boolean usable = hasValidMotionFix(p);
        if (usable) {
            long sampleElapsedNanos = p.getElapsedRealtimeNanos();
            if (sampleElapsedNanos > 0L) providerLastElapsedFixNanos.put(p.getProvider(), sampleElapsedNanos);
            providerLastWallFixTime.put(p.getProvider(), p.getTime());
            lastLocationElapsed = nowElapsed;
            providerActivity.put(p.getProvider(), nowElapsed);
        }
        // The store also publishes accuracy warnings for rejected callbacks.
        try {
            RecordingStore.add(this,p);
            if (!RecordingStore.isRecording(this)) { stopSelf(); return; }
        } catch (Exception e) {
            RecordingStore.error(this, "暂时无法写入轨迹，将在下次定位时重试");
            return;
        }
        long stationaryMillis = SystemClock.elapsedRealtime() - lastMotion;
        if (usable && observeMotion(p) && stationaryMillis >= 60000) refreshRequestsSoon();
    }
    private void refreshRequestsSoon() {
        scheduler.removeCallbacks(refreshPolicy);
        scheduler.post(refreshPolicy);
    }
    @Override public void onProviderDisabled(String provider) {
        providerIntervals.remove(provider);
        providerActivity.remove(provider);
        refreshRequestsSoon();
    }
    @Override public void onProviderEnabled(String provider) { refreshRequestsSoon(); }
    @Override public void onStatusChanged(String provider,int status,Bundle extras) { }
    @Override public IBinder onBind(Intent intent) { return null; }
    @Override public void onDestroy() {
        if (activeInstance == this) activeInstance = null;
        activeSessionId = null;
        lastHeartbeatElapsed = 0L;
        lastLocationElapsed = 0L;
        scheduler.removeCallbacks(refreshPolicy);
        unbindProviders();
        if(cpuLock!=null && cpuLock.isHeld()) cpuLock.release();
        // Explicit pause/finish already persist their state; process recreation may recover an active session.
        stopForeground(STOP_FOREGROUND_REMOVE); super.onDestroy();
    }
}
