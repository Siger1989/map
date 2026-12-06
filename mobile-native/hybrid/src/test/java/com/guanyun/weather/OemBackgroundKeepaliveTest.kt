package com.guanyun.weather

import android.content.Context
import android.content.Intent
import android.content.pm.ActivityInfo
import android.content.pm.ResolveInfo
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [30], manifest = Config.NONE)
class OemBackgroundKeepaliveTest {
    private val context: Context = RuntimeEnvironment.getApplication()

    @Test fun detectsMajorChineseAndGlobalBrands() {
        assertEquals(OemBackgroundKeepalive.Brand.OPPO, OemBackgroundKeepalive.detectBrand("OPPO", "OPPO"))
        assertEquals(OemBackgroundKeepalive.Brand.OPPO, OemBackgroundKeepalive.detectBrand("OnePlus", "OnePlus"))
        assertEquals(OemBackgroundKeepalive.Brand.OPPO, OemBackgroundKeepalive.detectBrand("realme", "realme"))
        assertEquals(OemBackgroundKeepalive.Brand.XIAOMI, OemBackgroundKeepalive.detectBrand("Xiaomi", "Redmi"))
        assertEquals(OemBackgroundKeepalive.Brand.HUAWEI, OemBackgroundKeepalive.detectBrand("HUAWEI", "HONOR"))
        assertEquals(OemBackgroundKeepalive.Brand.VIVO, OemBackgroundKeepalive.detectBrand("vivo", "iQOO"))
        assertEquals(OemBackgroundKeepalive.Brand.SAMSUNG, OemBackgroundKeepalive.detectBrand("samsung", "samsung"))
        assertEquals(OemBackgroundKeepalive.Brand.MEIZU, OemBackgroundKeepalive.detectBrand("Meizu", "meizu"))
        assertEquals(OemBackgroundKeepalive.Brand.OTHER, OemBackgroundKeepalive.detectBrand("Google", "Pixel"))
    }

    @Test fun isLaunchableRejectsPermissionGatedOemActivityAndAllowsUnprotectedFallback() {
        val protectedIntent = Intent().setClassName(
            "com.oplus.battery",
            "com.oplus.powermanager.fuelgaue.PowerUsageModelActivity",
        )
        val protectedResolve = ResolveInfo().apply {
            activityInfo = ActivityInfo().apply {
                packageName = "com.oplus.battery"
                name = "com.oplus.powermanager.fuelgaue.PowerUsageModelActivity"
                enabled = true
                exported = true
                permission = "com.oplus.permission.safe.SETTINGS"
            }
        }
        shadowOf(context.packageManager).addResolveInfoForIntent(protectedIntent, protectedResolve)
        assertFalse(OemBackgroundKeepalive.isLaunchable(context, protectedIntent))

        val appDetails = OemBackgroundKeepalive.appDetailsIntent(context.packageName)
        val appDetailsResolve = ResolveInfo().apply {
            activityInfo = ActivityInfo().apply {
                packageName = "com.android.settings"
                name = "com.android.settings.applications.InstalledAppDetails"
                enabled = true
                exported = true
                permission = null
            }
        }
        shadowOf(context.packageManager).addResolveInfoForIntent(appDetails, appDetailsResolve)
        assertTrue(OemBackgroundKeepalive.isLaunchable(context, appDetails))
    }

    @Test fun candidateListsIncludeAppDetailsAndBatteryFallback() {
        val oppoIntents = OemBackgroundKeepalive.backgroundKeepaliveIntents(context, OemBackgroundKeepalive.Brand.OPPO)
        assertTrue(oppoIntents.any { it.action == android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS })
        assertTrue(oppoIntents.any { it.action == android.provider.Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS })

        val xiaomiIntents = OemBackgroundKeepalive.backgroundKeepaliveIntents(context, OemBackgroundKeepalive.Brand.XIAOMI)
        assertTrue(xiaomiIntents.any { it.component?.packageName == "com.miui.powerkeeper" })
        assertTrue(xiaomiIntents.any { it.action == android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS })
    }
}
