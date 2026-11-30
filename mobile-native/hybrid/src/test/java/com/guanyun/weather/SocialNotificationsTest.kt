package com.guanyun.weather

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class SocialNotificationsTest {
    @Test fun highPriorityMessageOpensItsPeerAndIgnoresStaleReadOrReplay() {
        val app = RuntimeEnvironment.getApplication()
        shadowOf(app).grantPermissions(Manifest.permission.POST_NOTIFICATIONS)
        val manager = app.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        manager.createNotificationChannel(NotificationChannel(SocialNotifications.CHANNEL, "好友私聊", NotificationManager.IMPORTANCE_HIGH))
        val peer = "0123456789AB"
        val older = "1".repeat(64)
        val latest = "2".repeat(64)
        SocialNotifications.update(app, peer, "测试好友", latest, 2000, false)
        val received = manager.activeNotifications.single()
        assertEquals(NotificationManager.IMPORTANCE_HIGH, manager.getNotificationChannel(received.notification.channelId).importance)
        assertEquals(Notification.CATEGORY_MESSAGE, received.notification.category)
        assertEquals(peer, shadowOf(received.notification.contentIntent).savedIntent.getStringExtra("peer"))
        SocialNotifications.update(app, peer, "", older, 1000, true)
        assertEquals(1, manager.activeNotifications.size)
        SocialNotifications.update(app, peer, "", latest, 2000, true)
        assertTrue(manager.activeNotifications.isEmpty())
        SocialNotifications.update(app, peer, "测试好友", latest, 2000, false)
        assertTrue(manager.activeNotifications.isEmpty())
    }
}
