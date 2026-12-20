package com.guanyun.weather

import org.junit.Assert.*
import org.junit.Test
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.OutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executor

class TripAiTransportTest {
    @Test fun validatesHttpsEndpointCredentialsAndBodyBounds() {
        val good = "https://api.example/v1/chat/completions"
        assertTrue(TripAiTransport.valid(good, "secret", "{}"))
        listOf(
            "http://api.example/chat/completions",
            "https://u@api.example/chat/completions",
            "https://api.example/chat/completions?x=y",
            "https://api.example/chat/completions#x",
            "https://api.example/v1/chat/completions/other"
        ).forEach { assertFalse(it, TripAiTransport.valid(it, "secret", "{}")) }
        assertFalse(TripAiTransport.valid(good, "bad\nkey", "{}"))
        assertFalse(TripAiTransport.valid(good, "secret", "x".repeat(32769)))
    }

    @Test fun cancelAndReuseOfSameIdCannotPublishOldResponse() {
        val queued = mutableListOf<Runnable>()
        var call = 0
        val transport = TripAiTransport(
            { true },
            { url -> FakeConnection(url, "response-${++call}".toByteArray()) },
            Executor { queued += it }
        )
        assertTrue(transport.start("same", "https://api.example/chat/completions", "k", "{}"))
        val oldTask = queued.removeAt(0)
        transport.cancel("same")
        assertTrue(transport.start("same", "https://api.example/chat/completions", "k", "{}"))
        val newTask = queued.removeAt(0)
        oldTask.run()
        assertEquals("", transport.result("same"))
        newTask.run()
        assertEquals("response-2", transport.result("same"))
        assertEquals("", transport.result("same"))
    }

    @Test fun limitsActiveRequestsAndCompletedResultCache() {
        val queued = mutableListOf<Runnable>()
        val transport = TripAiTransport(
            { true }, { url -> FakeConnection(url, "ok".toByteArray()) }, Executor { queued += it }
        )
        repeat(3) { assertTrue(transport.start("id$it", "https://api.example/chat/completions", "k", "{}")) }
        assertFalse(transport.start("overflow", "https://api.example/chat/completions", "k", "{}"))
        queued.toList().forEach { it.run() }
        queued.clear()
        repeat(6) { index ->
            val id = "id${index + 3}"
            assertTrue(transport.start(id, "https://api.example/chat/completions", "k", "{}"))
            queued.removeAt(0).run()
        }
        assertTrue(transport.start("id9", "https://api.example/chat/completions", "k", "{}"))
        queued.removeAt(0).run()
        assertEquals("", transport.result("id0"))
        assertEquals("ok", transport.result("id9"))
    }

    @Test fun postsWithoutRedirectClosesOutputAndSanitizesErrors() {
        lateinit var fake: FakeConnection
        val transport = TripAiTransport(
            { true },
            { url -> FakeConnection(url, "{\"ok\":true}".toByteArray()).also { fake = it } },
            Executor { it.run() }
        )
        assertEquals("{\"ok\":true}", transport.request("https://api.example/chat/completions", "key", "{}"))
        assertEquals("POST", fake.capturedMethod)
        assertFalse(fake.redirectsAllowed)
        assertEquals("Bearer key", fake.authorization)
        assertTrue(fake.outputClosed)

        listOf(401, 403, 429).forEach { status ->
            val denied = TripAiTransport({ true }, { url -> FakeConnection(url, "SECRET ERROR BODY".toByteArray(), status) }, Executor { it.run() })
            val error = denied.request("https://api.example/chat/completions", "key", "{}")
            assertTrue(error, error.contains("\"shantuError\""))
            assertTrue(error, error.contains("\"code\":$status"))
            assertFalse(error, error.contains("SECRET"))
        }
        val large = TripAiTransport({ true }, { url -> FakeConnection(url, ByteArray(262145)) }, Executor { it.run() })
        assertTrue(large.request("https://api.example/chat/completions", "key", "{}").contains("shantuError"))
    }

    @Test fun proxyMissingDoesNotRetryOrLeakTheCredential() {
        var attempts = 0
        val transport = TripAiTransport({ true }, { attempts++; throw TripAiProxy.MissingProxyException() }, Executor { it.run() })
        assertTrue(transport.start("proxy", "https://example.test/chat/completions", "secret", "{}"))
        val result = transport.result("proxy")
        assertTrue(result.contains("\"code\":-1"))
        assertFalse(result.contains("secret"))
        assertEquals(1, attempts)
    }

    @Test fun modelListIsGetOnSameServiceWithoutCredentialInUrlOrBody() {
        lateinit var connection: FakeConnection
        val transport = TripAiTransport({ true }, { url ->
            FakeConnection(url, "{}".toByteArray()).also { connection = it }
        }, Executor { it.run() })
        assertTrue(transport.startModels("catalog", "https://api.example/v1beta/openai/chat/completions", "test"))
        assertEquals("https://api.example/v1beta/openai/models", connection.url.toString())
        assertEquals("GET", connection.capturedMethod)
        assertFalse(connection.redirectsAllowed)
        assertFalse(connection.outputClosed)
        assertEquals("Bearer test", connection.authorization)
        assertEquals("{}", transport.result("catalog"))
        assertFalse(transport.startModels("catalog", "http://api.example/v1/chat/completions", "test"))
    }

    private class FakeConnection(
        url: URL,
        private val response: ByteArray,
        private val status: Int = 200
    ) : HttpURLConnection(url) {
        var redirectsAllowed = true
        var capturedMethod = ""
        var authorization = ""
        var outputClosed = false
        private val output = object : ByteArrayOutputStream() {
            override fun close() { outputClosed = true; super.close() }
        }
        override fun setInstanceFollowRedirects(value: Boolean) { redirectsAllowed = value }
        override fun setRequestMethod(value: String) { capturedMethod = value }
        override fun setRequestProperty(key: String, value: String) { if (key == "Authorization") authorization = value }
        override fun getOutputStream(): OutputStream = output
        override fun getInputStream() = ByteArrayInputStream(response)
        override fun getResponseCode() = status
        override fun disconnect() {}
        override fun usingProxy() = false
        override fun connect() {}
    }
}
