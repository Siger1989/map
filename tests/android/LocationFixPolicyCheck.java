package com.guanyun.weather;
public final class LocationFixPolicyCheck {
    private static void check(boolean value) { if (!value) throw new AssertionError("location policy regression"); }
    public static void main(String[] args) {
        check(LocationFixPolicy.accept(0, 900, Long.MAX_VALUE, Float.MAX_VALUE));
        check(!LocationFixPolicy.accept(0, 900, 1000, 5));
        check(LocationFixPolicy.accept(0, 900, 16000, 5));
        check(LocationFixPolicy.accept(0, 5, 1000, 900));
        check(!LocationFixPolicy.accept(30001, 5, Long.MAX_VALUE, Float.MAX_VALUE));
        check(!LocationFixPolicy.accept(-5001, 5, Long.MAX_VALUE, Float.MAX_VALUE));
        check(!LocationFixPolicy.accept(0, Float.NaN, Long.MAX_VALUE, Float.MAX_VALUE));
        check(!LocationFixPolicy.accept(0, Float.POSITIVE_INFINITY, Long.MAX_VALUE, Float.MAX_VALUE));
        check(!LocationFixPolicy.accept(2000, 5, 1000, 5));
        check("network".equals(LocationFixPolicy.displaySource("network", false)));
        check("network".equals(LocationFixPolicy.displaySource("fused", true)));
        check("network".equals(LocationFixPolicy.displaySource("fused", false)));
        check("gps".equals(LocationFixPolicy.displaySource("gps", true)));
        check(LocationFixPolicy.displaySource("gps", false) == null);
        check(LocationFixPolicy.displaySource("passive", true) == null);
        check(LocationFixPolicy.shareableGps("gps", false, 90_000, 80, 107, 31));
        check(!LocationFixPolicy.shareableGps("gps", true, 0, 5, 107, 31));
        check(!LocationFixPolicy.shareableGps("network", false, 0, 5, 107, 31));
        check(!LocationFixPolicy.shareableGps("fused", false, 0, 5, 107, 31));
        check(!LocationFixPolicy.shareableGps("gps", false, 90_001, 5, 107, 31));
        check(!LocationFixPolicy.shareableGps("gps", false, 0, 80.1f, 107, 31));
        check(!LocationFixPolicy.shareableGps("gps", false, 0, 5, Double.NaN, 31));
        System.out.println("PASS: native display and sharing location policy (22 checks)");
    }
}
