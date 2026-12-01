package com.guanyun.weather;

/** No Android dependency: reject old fixes and keep recent precise GPS over coarse network fixes. */
final class LocationFixPolicy {
    static final String FUSED_PROVIDER = "fused";

    static String displaySource(String provider, boolean finePermission) {
        if ("gps".equals(provider)) return finePermission ? "gps" : null;
        return "network".equals(provider) || FUSED_PROVIDER.equals(provider) ? "network" : null;
    }

    static boolean shareableGps(String provider, boolean mock, long age, float accuracy, double longitude, double latitude) {
        return "gps".equals(provider) && !mock && age >= 0 && age <= 90_000L
            && Float.isFinite(accuracy) && accuracy > 0 && accuracy <= 80
            && Double.isFinite(longitude) && Math.abs(longitude) <= 180
            && Double.isFinite(latitude) && Math.abs(latitude) <= 90;
    }

    static boolean accept(long age, float accuracy, long previousAge, float previousAccuracy) {
        if (age < -5000 || age > 30000 || Float.isNaN(accuracy) || Float.isInfinite(accuracy) || accuracy < 0) return false;
        if (age > previousAge) return false;
        return previousAge > 15000 || accuracy <= previousAccuracy * 1.5f;
    }
}
