package com.guanyun.weather

import android.app.Activity
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.widget.Toast

/** Brand detection and safe settings-jump helpers for OEM background/freeze restrictions. */
object OemBackgroundKeepalive {
    enum class Brand(
        val id: String,
        val label: String,
        val aggressiveBackgroundFreeze: Boolean,
        val keepaliveHint: String,
        val toastHint: String,
    ) {
        OPPO(
            id = "oppo",
            label = "OPPO / 一加 / 真我",
            aggressiveBackgroundFreeze = true,
            keepaliveHint = "进「耗电管理」开启「允许完全后台行为」（勿选智能限制），并开启「允许自启动」",
            toastHint = "请点「耗电管理」→ 选「允许完全后台行为」，并开启「允许自启动」",
        ),
        XIAOMI(
            id = "xiaomi",
            label = "小米 / 红米",
            aggressiveBackgroundFreeze = true,
            keepaliveHint = "在「省电策略」选择「无限制」，并开启「自启动」",
            toastHint = "请将山兔省电策略设为「无限制」，并开启「自启动」",
        ),
        HUAWEI(
            id = "huawei",
            label = "华为 / 荣耀",
            aggressiveBackgroundFreeze = true,
            keepaliveHint = "进「应用启动管理」关闭山兔「自动管理」，打开「允许自启动」和「允许后台活动」",
            toastHint = "请关闭山兔「自动管理」，打开「允许自启动」和「允许后台活动」",
        ),
        VIVO(
            id = "vivo",
            label = "vivo / iQOO",
            aggressiveBackgroundFreeze = true,
            keepaliveHint = "进「耗电管理 / 后台高耗电」开启「允许后台高耗电」，并开启「自启动」",
            toastHint = "请允许山兔「后台高耗电」，并开启「自启动」",
        ),
        SAMSUNG(
            id = "samsung",
            label = "三星",
            aggressiveBackgroundFreeze = true,
            keepaliveHint = "进「电池」选择「不受限制」，并将山兔加入「永不休眠的应用」",
            toastHint = "请点「电池」选择「不受限制」",
        ),
        MEIZU(
            id = "meizu",
            label = "魅族",
            aggressiveBackgroundFreeze = true,
            keepaliveHint = "进「权限管理 / 后台管理」将山兔设为「允许后台运行」",
            toastHint = "请将山兔后台管理设为「允许后台运行」",
        ),
        OTHER(
            id = "other",
            label = "系统后台",
            aggressiveBackgroundFreeze = false,
            keepaliveHint = "进应用电池设置选择「不受限制」，避免锁屏冻结后台定位",
            toastHint = "请将山兔电池用量设为「不受限制」",
        ),
    }

    @JvmStatic
    fun detectBrand(
        manufacturer: String? = Build.MANUFACTURER,
        brand: String? = Build.BRAND,
    ): Brand {
        val combined = "${manufacturer.orEmpty()} ${brand.orEmpty()}".lowercase()
        return when {
            listOf("oppo", "oneplus", "realme", "oplus").any { it in combined } -> Brand.OPPO
            listOf("xiaomi", "redmi", "poco", "blackshark").any { it in combined } -> Brand.XIAOMI
            listOf("huawei", "honor").any { it in combined } -> Brand.HUAWEI
            listOf("vivo", "iqoo").any { it in combined } -> Brand.VIVO
            "samsung" in combined -> Brand.SAMSUNG
            "meizu" in combined -> Brand.MEIZU
            else -> Brand.OTHER
        }
    }

    @JvmStatic
    fun appDetailsIntent(packageName: String): Intent =
        Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", packageName, null))

    private fun componentIntent(pkg: String, cls: String): Intent =
        Intent().setComponent(ComponentName(pkg, cls))

    private fun appLabel(context: Context): String =
        runCatching { context.applicationInfo.loadLabel(context.packageManager).toString() }
            .getOrNull()
            ?.takeIf { it.isNotBlank() }
            ?: "山兔"

    @JvmStatic
    fun isLaunchable(context: Context, intent: Intent): Boolean {
        val info = runCatching {
            context.packageManager.resolveActivity(intent, PackageManager.MATCH_DEFAULT_ONLY)
        }.getOrNull() ?: return false
        val activityInfo = info.activityInfo ?: return false
        if (!activityInfo.enabled || !activityInfo.exported) return false
        val permission = activityInfo.permission
        return permission.isNullOrEmpty() ||
            context.checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED
    }

    @JvmStatic
    fun backgroundKeepaliveIntents(context: Context, brand: Brand = detectBrand()): List<Intent> {
        val pkg = context.packageName
        val label = appLabel(context)
        val appDetails = appDetailsIntent(pkg)
        val batteryList = Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)
        return when (brand) {
            Brand.OPPO -> listOf(
                componentIntent("com.oplus.battery", "com.oplus.powermanager.fuelgaue.PowerUsageModelActivity")
                    .putExtra("package_name", pkg)
                    .putExtra("app_name", label),
                componentIntent("com.coloros.oppoguardelf", "com.coloros.powermanager.fuelgaue.PowerUsageModelActivity")
                    .putExtra("package_name", pkg)
                    .putExtra("app_name", label),
                appDetails,
                batteryList,
            )
            Brand.XIAOMI -> listOf(
                componentIntent("com.miui.powerkeeper", "com.miui.powerkeeper.ui.HiddenAppsConfigActivity")
                    .putExtra("package_name", pkg)
                    .putExtra("package_label", label),
                componentIntent("com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity"),
                Intent("miui.intent.action.OP_AUTO_START").addCategory(Intent.CATEGORY_DEFAULT),
                appDetails,
                batteryList,
            )
            Brand.HUAWEI -> listOf(
                componentIntent("com.huawei.systemmanager", "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity"),
                componentIntent("com.hihonor.systemmanager", "com.hihonor.systemmanager.startupmgr.ui.StartupNormalAppListActivity"),
                componentIntent("com.huawei.systemmanager", "com.huawei.systemmanager.optimize.process.ProtectActivity"),
                componentIntent("com.huawei.systemmanager", "com.huawei.systemmanager.appcontrol.activity.StartupAppControlActivity"),
                appDetails,
                batteryList,
            )
            Brand.VIVO -> listOf(
                componentIntent("com.vivo.abe", "com.vivo.applicationbehaviorengine.ui.ExcessivePowerManagerActivity"),
                componentIntent("com.iqoo.powersaving", "com.iqoo.powersaving.PowerSavingManagerActivity"),
                componentIntent("com.vivo.permissionmanager", "com.vivo.permissionmanager.activity.BgStartUpManagerActivity"),
                componentIntent("com.iqoo.secure", "com.iqoo.secure.ui.phoneoptimize.BgStartUpManager"),
                appDetails,
                batteryList,
            )
            Brand.SAMSUNG -> listOf(
                appDetails,
                componentIntent("com.samsung.android.lool", "com.samsung.android.sm.battery.ui.BatteryActivity"),
                componentIntent("com.samsung.android.sm_cn", "com.samsung.android.sm.ui.battery.BatteryActivity"),
                batteryList,
            )
            Brand.MEIZU -> listOf(
                componentIntent("com.meizu.safe", "com.meizu.safe.powerui.PowerAppPermissionActivity")
                    .putExtra("packageName", pkg),
                componentIntent("com.meizu.safe", "com.meizu.safe.permission.SmartBGActivity")
                    .putExtra("packageName", pkg),
                appDetails,
                batteryList,
            )
            Brand.OTHER -> listOf(appDetails, batteryList)
        }
    }

    @JvmStatic
    fun autostartIntents(brand: Brand = detectBrand()): List<Intent> = when (brand) {
        Brand.OPPO -> listOf(
            componentIntent("com.oplus.battery", "com.oplus.startupapp.view.StartupAppListActivity"),
            componentIntent("com.coloros.safecenter", "com.coloros.safecenter.startupapp.StartupAppListActivity"),
            Intent("oplus.intent.action.PHONE_MANAGER_MAIN_ACTIVITY").addCategory(Intent.CATEGORY_DEFAULT),
            Intent("com.coloros.safecenter.SecureSafeMainActivity").addCategory(Intent.CATEGORY_DEFAULT),
        )
        Brand.XIAOMI -> listOf(
            componentIntent("com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity"),
            Intent("miui.intent.action.OP_AUTO_START").addCategory(Intent.CATEGORY_DEFAULT),
        )
        Brand.HUAWEI -> listOf(
            componentIntent("com.huawei.systemmanager", "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity"),
            componentIntent("com.hihonor.systemmanager", "com.hihonor.systemmanager.startupmgr.ui.StartupNormalAppListActivity"),
            componentIntent("com.huawei.systemmanager", "com.huawei.systemmanager.appcontrol.activity.StartupAppControlActivity"),
        )
        Brand.VIVO -> listOf(
            componentIntent("com.vivo.permissionmanager", "com.vivo.permissionmanager.activity.BgStartUpManagerActivity"),
            componentIntent("com.iqoo.secure", "com.iqoo.secure.ui.phoneoptimize.BgStartUpManager"),
        )
        Brand.MEIZU -> listOf(
            componentIntent("com.meizu.safe", "com.meizu.safe.permission.SmartBGActivity"),
        )
        Brand.SAMSUNG, Brand.OTHER -> emptyList()
    }

    @JvmStatic
    fun hasAutostartShortcut(context: Context, brand: Brand = detectBrand()): Boolean =
        autostartIntents(brand).any { isLaunchable(context, it) }

    @JvmStatic
    fun openBest(activity: Activity, intents: List<Intent>, toastHint: String?): Boolean {
        for (intent in intents) {
            if (!isLaunchable(activity, intent)) continue
            if (runCatching { activity.startActivity(intent) }.isSuccess) {
                if (!toastHint.isNullOrBlank()) {
                    Toast.makeText(activity, toastHint, Toast.LENGTH_LONG).show()
                }
                return true
            }
        }
        return false
    }
}
