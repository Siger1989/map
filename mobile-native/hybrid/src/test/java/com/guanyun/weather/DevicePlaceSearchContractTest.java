package com.guanyun.weather;

import android.location.Address;
import java.util.Arrays;
import java.util.Collections;
import java.util.Locale;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.json.JSONObject;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.annotation.Config;
import static org.junit.Assert.*;

@RunWith(RobolectricTestRunner.class)
@Config(sdk = 28, manifest = Config.NONE)
public class DevicePlaceSearchContractTest {
    @Test public void rejectsInvalidInput() {
        assertTrue(DevicePlaceSearch.validQuery("北门咖啡"));
        for (String input : Arrays.asList(null, "", "  ", "x", "geo:1,2", "qqmap://map/marker", "https://test", "a".repeat(121)))
            assertFalse(DevicePlaceSearch.validQuery(input));
    }
    @Test public void missingCoordinatesAndAdministrativeCentersAreNotShopMatches() throws Exception {
        Address valid = new Address(Locale.CHINA);
        valid.setFeatureName("北门咖啡");
        valid.setLatitude(30.1);
        valid.setLongitude(104.5);
        Address city = new Address(Locale.CHINA);
        city.setFeatureName("成都市"); city.setLocality("成都市");
        city.setLatitude(30); city.setLongitude(104);
        Address missing = new Address(Locale.CHINA);
        missing.setFeatureName("无坐标"); missing.setLatitude(30);
        JSONObject value = new JSONObject(DevicePlaceSearch.encode(Arrays.asList(null, missing, city, valid)));
        assertEquals("ok", value.getString("state"));
        assertEquals(1, value.getJSONArray("places").length());
        assertEquals(104.5, value.getJSONArray("places").getJSONObject(0).getJSONArray("coordinates").getDouble(0), 0);
        assertEquals(5, new JSONObject(DevicePlaceSearch.encode(Collections.nCopies(9, valid))).getJSONArray("places").length());
        assertEquals("error", new JSONObject(DevicePlaceSearch.encode(null)).getString("state"));
    }
}
