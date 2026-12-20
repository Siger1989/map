package com.guanyun.weather

import org.junit.Assert.*
import org.junit.Test

class TripAiProxyTest {
    @Test fun acceptsOnlyCanonicalLoopbackIpv4AndPort() {
        assertTrue(TripAiProxy.validAddress("127.0.0.1:8080"))
        assertTrue(TripAiProxy.validAddress("127.255.10.2:65535"))
        listOf("localhost:80", "192.168.1.2:80", "127.0.0.1:0", "127.0.0.1:65536", "127.00.0.1:80", "127.0.0.1:080", "127.256.0.1:80").forEach { assertFalse(it, TripAiProxy.validAddress(it)) }
    }

    @Test fun directHostMatchesProviderDomainBoundaries() {
        listOf("deepseek.com", "api.deepseek.com", "dashscope.aliyun.com", "x.bigmodel.cn", "moonshot.cn", "a.volcengine.com", "a.aliyuncs.com").forEach { assertTrue(it, TripAiProxy.directHost(it)) }
        listOf("notdeepseek.com", "deepseek.com.attacker.test", "aliyun.com", "volcengine.net").forEach { assertFalse(it, TripAiProxy.directHost(it)) }
    }

    @Test fun routeIsScopedToTheSelectedConnection() {
        val detected = "127.0.0.2:3000"
        val manual = "127.0.0.1:9999"
        val host = "new.example"
        val direct = java.net.Proxy.NO_PROXY
        assertSame(direct, TripAiProxy.route("auto", "api.deepseek.com", manual) { error("no detection") })
        assertSame(direct, TripAiProxy.route("direct", host, "") { error("no detection") })
        assertNull(TripAiProxy.route("auto", host, "") { "" })
        val viaVpn = TripAiProxy.route("auto", host, "") { detected }
        assertEquals(java.net.Proxy.Type.HTTP, viaVpn.type())
        assertEquals(3000, (viaVpn.address() as java.net.InetSocketAddress).port)
        val forced = TripAiProxy.route("proxy", "api.deepseek.com", manual) { error("manual wins") }
        assertEquals(9999, (forced.address() as java.net.InetSocketAddress).port)
        assertEquals(viaVpn, TripAiProxy.route("proxy", host, "") { detected })
        assertThrows(TripAiProxy.MissingProxyException::class.java) {
            TripAiProxy.route("proxy", host, "") { "" }
        }
    }
}
