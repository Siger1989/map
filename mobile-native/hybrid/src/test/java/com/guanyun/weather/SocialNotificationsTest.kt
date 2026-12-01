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
import org.json.JSONArray
import org.json.JSONObject

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class SocialNotificationsTest {
    @Test fun scopedInboxKeepsPrivateChatTeamChatAndInvitesIndependent() {
        val app = RuntimeEnvironment.getApplication()
        shadowOf(app).grantPermissions(Manifest.permission.POST_NOTIFICATIONS)
        val manager = app.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        manager.createNotificationChannel(NotificationChannel(SocialNotifications.CHANNEL, "好友与队伍", NotificationManager.IMPORTANCE_HIGH))
        val peer = "0123456789AB"
        val team = "abc1".repeat(8)
        val id = "1".repeat(64)
        val item = JSONObject().put("peer", peer).put("name", "测试好友").put("id", id).put("time", 2000)
        val data = JSONObject().put("items", JSONArray().put(item))
            .put("team", JSONObject(item.toString()).put("teamId", team))
            .put("teamInvites", JSONArray().put(item))
        SocialInboxJob.deliver(app, data)
        assertEquals(setOf(peer, "team:$team", "invite:$peer"), manager.activeNotifications.map { it.tag }.toSet())
        val targets = manager.activeNotifications.associate {
            val intent = shadowOf(it.notification.contentIntent).savedIntent
            intent.getStringExtra("scope") to intent.getStringExtra("peer")
        }
        assertEquals(mapOf("private" to peer, "team" to team, "invite" to peer), targets)
        SocialNotifications.update(app, SocialNotifications.TEAM, team, "", id, 2000, true)
        SocialInboxJob.deliver(app, data.put("teamInvites", JSONArray()))
        assertEquals(peer, manager.activeNotifications.single().tag)
    }

    @Test fun gpsUploadRequiresRecentAcknowledgementOfTheSubmittedFix() {
        assertTrue(SocialLocationService.acceptedUpload(1_000, 1_000, 1_001))
        assertTrue(SocialLocationService.acceptedUpload(1_000, 1_010, 1_011))
        assertFalse(SocialLocationService.acceptedUpload(1_000, 999, 1_011))
        assertFalse(SocialLocationService.acceptedUpload(1_000, 0, 1_011))
        assertFalse(SocialLocationService.acceptedUpload(1_000, 30_000, 1_011))
    }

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
