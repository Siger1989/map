package com.guanyun.weather;

import android.content.Context;
import android.location.Address;
import android.location.Geocoder;
import android.os.Build;
import android.os.SystemClock;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.SynchronousQueue;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

/** Explicitly requested system search. No GPS, query history or activity references. */
final class DevicePlaceSearch {
    private static final String EMPTY = "{\"state\":\"error\",\"places\":[]}";
    private static final ThreadPoolExecutor WORKER = new ThreadPoolExecutor(
        0, 1, 15, TimeUnit.SECONDS, new SynchronousQueue<>(),
        task -> new Thread(task, "device-place-search"));
    private final Context context;
    private String token = "";
    private long deadline;
    private String response = EMPTY;

    DevicePlaceSearch(Context context) { this.context = context.getApplicationContext(); }

    static boolean validQuery(String query) {
        return query != null && query.trim().length() >= 2 && query.length() <= 120
            && !query.matches("(?is).*(://|www\\.|geo:|[\\p{Cntrl}]).*");
    }

    synchronized String search(String input) {
        if (!validQuery(input)) return "";
        long now = SystemClock.elapsedRealtime();
        if (now < deadline && response == null) return "";
        String id = UUID.randomUUID().toString();
        token = id;
        deadline = now + 8000;
        response = null;
        try {
            WORKER.execute(() -> {
                try {
                    if (!Geocoder.isPresent()) { finish(id, null); return; }
                    Geocoder geo = new Geocoder(context);
                    if (Build.VERSION.SDK_INT >= 33) {
                        geo.getFromLocationName(input.trim(), 5, new Geocoder.GeocodeListener() {
                            @Override public void onGeocode(List<Address> results) { finish(id, results); }
                            @Override public void onError(String message) { finish(id, null); }
                        });
                    } else {
                        finish(id, geo.getFromLocationName(input.trim(), 5));
                    }
                } catch (Exception ignored) { finish(id, null); }
            });
            return id;
        } catch (RuntimeException busy) { response = EMPTY; return ""; }
    }

    private synchronized void finish(String id, List<Address> results) {
        if (!token.equals(id) || SystemClock.elapsedRealtime() >= deadline) return;
        response = encode(results);
    }

    static String encode(List<Address> results) {
        if (results == null) return EMPTY;
        JSONArray places = new JSONArray();
        try {
            for (Address address : results) {
                if (address == null || !address.hasLatitude() || !address.hasLongitude()) continue;
                String name = address.getFeatureName();
                if (name == null || name.trim().isEmpty() || name.equals(address.getCountryName())
                    || name.equals(address.getAdminArea()) || name.equals(address.getLocality())) continue;
                double lon = address.getLongitude(), lat = address.getLatitude();
                if (!Double.isFinite(lon) || !Double.isFinite(lat) || Math.abs(lon) > 180 || Math.abs(lat) > 90) continue;
                String detail = address.getAddressLine(0);
                places.put(new JSONObject().put("name", name.trim()).put("detail", detail == null ? "" : detail)
                    .put("coordinates", new JSONArray().put(lon).put(lat)));
                if (places.length() == 5) break;
            }
            return new JSONObject().put("state", "ok").put("places", places).toString();
        } catch (Exception malformed) { return EMPTY; }
    }

    synchronized String result(String id) {
        if (token.isEmpty() || !token.equals(id) || SystemClock.elapsedRealtime() >= deadline) {
            if (token.equals(id)) response = EMPTY;
            return EMPTY;
        }
        if (response == null) return "{\"state\":\"pending\",\"places\":[]}";
        String value = response;
        response = EMPTY;
        token = "";
        return value;
    }
}
