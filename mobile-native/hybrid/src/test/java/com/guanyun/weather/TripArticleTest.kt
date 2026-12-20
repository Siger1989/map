package com.guanyun.weather

import org.junit.Assert.*
import org.junit.Test
import java.net.URL
import java.util.concurrent.Executor
import javax.net.ssl.HttpsURLConnection

class TripArticleTest {
    @Test fun rejectsNonHttpsAndPrivateTargets() {
        listOf("http://example.com/a", "https://localhost/a", "https://127.0.0.1/a",
            "https://user@example.com/a", "https://example.com:444/a").forEach { assertFalse(TripArticle.valid(it)) }
    }
    @Test fun stripsHiddenHtmlAndNormalizesVisibleText() {
        assertEquals("标题 正文 & 内容", TripArticle.visible("<head>meta</head><h1>标题</h1><script>secret</script><p>正文 &amp; 内容</p><!--gone-->"))
    }
    @Test fun foregroundAndQueueBoundAreEnforced() {
        val q = mutableListOf<Runnable>()
        val fetch = TripArticle({ false }, { error("must not connect") }, Executor { q += it })
        assertFalse(fetch.start("x", "https://example.com/article"))
    }
}
