package com.shantu.nativeapp.vulkan

import android.content.Context
import android.os.SystemClock
import android.util.LruCache
import com.shantu.nativeapp.map.BoundedTileNetwork
import com.shantu.nativeapp.map.NativeOfflineDisplayPolicy
import com.shantu.nativeapp.map.TileRequestIdentity
import com.shantu.nativeapp.map.isValidRasterTileImage
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.asCoroutineDispatcher
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Semaphore
import kotlinx.coroutines.sync.withPermit
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import java.io.File
import java.net.HttpURLConnection
import java.net.URI
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicInteger
import java.util.concurrent.atomic.AtomicLong

/** A burst of simultaneous rate-limited responses represents one failed window.
 * In-flight responses from before that window must not extend or reset it. */
internal class VulkanRateLimitWindow {
    enum class Request { NORMAL, PROBE, BLOCKED }

    @Volatile var untilMs: Long = 0L
        private set
    private var streak = 0
    private var probeRequired = false
    private var probeInFlight = false
    private var probeRetryAtMs = 0L

    @Synchronized fun acquire(nowMs: Long): Request {
        if (nowMs < untilMs) return Request.BLOCKED
        if (!probeRequired) return Request.NORMAL
        if (probeInFlight || nowMs < probeRetryAtMs) return Request.BLOCKED
        probeInFlight = true
        return Request.PROBE
    }

    @Synchronized fun limited(startedMs: Long, nowMs: Long, retryAfterMs: Long = 0L): Long {
        if (startedMs < untilMs) return 0L
        val backoffMs = when (++streak) {
            1 -> 6_000L
            2 -> 15_000L
            else -> 30_000L
        }
        val waitMs = maxOf(backoffMs, retryAfterMs.coerceAtLeast(0L))
        untilMs = nowMs + waitMs
        probeRequired = true
        probeInFlight = false
        probeRetryAtMs = 0L
        return waitMs
    }

    @Synchronized fun succeeded(startedMs: Long) {
        if (startedMs >= untilMs) streak = 0
    }

    @Synchronized fun probeSucceeded() {
        probeRequired = false
        probeInFlight = false
        probeRetryAtMs = 0L
        streak = 0
    }

    @Synchronized fun probeFailed(nowMs: Long) {
        probeInFlight = false
        // Keep the queue closed, but let transient failures/cancellation retry.
        probeRetryAtMs = nowMs + PROBE_RETRY_MS
    }

    private companion object { const val PROBE_RETRY_MS = 1_000L }
}

internal fun isTiandituRateLimitPayload(bytes: ByteArray, contentType: String): Boolean {
    if (bytes.size !in 1..64 * 1024) return false
    val first = bytes.firstOrNull { !it.toInt().toChar().isWhitespace() }?.toInt()?.toChar()
    if (first != '{' && first != '<' && first != '[' &&
        !contentType.startsWith("text/", ignoreCase = true) &&
        !contentType.contains("json", ignoreCase = true)) return false
    return bytes.toString(Charsets.UTF_8).contains("302010")
}

internal fun retryAfterMillis(value: String?): Long = value?.trim()?.toLongOrNull()
    ?.takeIf { it > 0L }
    ?.coerceAtMost(Int.MAX_VALUE.toLong())
    ?.times(1_000L)
    ?: 0L

/** Shared Tianditu backoff, isolated DEM dispatcher and disk-backed tile cache. */
internal class VulkanFastTileHttp(
    context: Context,
    private val network: BoundedTileNetwork,
    private val onStatus: (String) -> Unit = {},
) {
    private val cacheDir = File(context.applicationContext.cacheDir, "vulkan-tile-cache").apply { mkdirs() }
    private val writeScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val writesSinceTrim = AtomicInteger(0)
    private val memCache = object : LruCache<String, ByteArray>(48 * 1024 * 1024) {
        override fun sizeOf(key: String, value: ByteArray): Int = value.size
    }
    private val inFlight = ConcurrentHashMap<String, CompletableDeferred<ByteArray?>>()
    private val hostCooldownUntilMs = ConcurrentHashMap<String, Long>()
    // Personal Tianditu tk keys have strict per-second QPS limits; 8 concurrent + shared 302010 backoff prevents lockouts!
    private val tiandituPermits = Semaphore(8)
    private val tiandituLimit = VulkanRateLimitWindow()
    private val lastTiandituNoticeAtMs = AtomicLong(0L)
    private val consecutiveDemTimeouts = AtomicInteger(0)
    private val demCircuitOpenUntilMs = AtomicLong(0L)

    suspend fun fetchBytes(
        url: String,
        identity: TileRequestIdentity? = null,
        isDem: Boolean = false,
        shouldFetch: (() -> Boolean)? = null,
    ): ByteArray? = withContext(if (isDem) demDispatcher else httpDispatcher) {
        val cacheKey = identity?.cacheKey ?: url
        // Only validated raster bytes enter the process-local LRU. Disk
        // entries can predate this policy; validate those on first use.
        memCache.get(cacheKey)?.let { return@withContext it }

        // Respect offline display policy & cache-only mode 100% identically to old engine
        if (NativeOfflineDisplayPolicy.snapshot().enabled || network.cacheOnly) {
            return@withContext network.fetch(url, identity = identity)
                ?.takeIf { isDem || isValidRasterTileImage(it) }
                ?.also { memCache.put(cacheKey, it) }
        }

        // Fast hit from Vulkan's own 128 MB lock-free disk cache (<1ms on repeat visits/app restarts!)
        readDiskCache(cacheKey)?.let { diskBytes ->
            if (isDem || isValidRasterTileImage(diskBytes)) {
                memCache.put(cacheKey, diskBytes)
                return@withContext diskBytes
            }
            diskFileFor(cacheKey).delete()
        }

        // Fast proxy-bypass circuit breaker for overseas remote DEM (e.g. s3.amazonaws.com in China direct mode)
        if (isDem) {
            val now = SystemClock.elapsedRealtime()
            if (demCircuitOpenUntilMs.get() > now) {
                return@withContext null
            }
        }

        // Deduplicate concurrent fetches for the exact same tile URL
        val newDeferred = CompletableDeferred<ByteArray?>()
        val existing = inFlight.putIfAbsent(url, newDeferred)
        if (existing != null) {
            return@withContext existing.await()
        }

        try {
            val host = runCatching { URL(url).host.lowercase() }.getOrNull()
            if (host == null) {
                newDeferred.complete(null)
                return@withContext null
            }
            val isTianditu = host.endsWith(".tianditu.gov.cn") || host == "tianditu.gov.cn"
            val bytes = if (isTianditu) {
                tiandituPermits.withPermit {
                    val request = tiandituLimit.acquire(SystemClock.elapsedRealtime())
                    if (request == VulkanRateLimitWindow.Request.BLOCKED) null
                    else if (shouldFetch?.invoke() == false) {
                        if (request == VulkanRateLimitWindow.Request.PROBE) {
                            tiandituLimit.probeFailed(SystemClock.elapsedRealtime())
                        }
                        null
                    }
                    else executeWithRetry(
                        url, host, isDem = false, isTianditu = true,
                        shouldFetch = shouldFetch, isProbe = request == VulkanRateLimitWindow.Request.PROBE,
                    )
                }
            } else {
                if (shouldFetch?.invoke() == false) null
                else executeWithRetry(url, host, isDem = isDem, isTianditu = false, shouldFetch = shouldFetch)
            }

            if (isDem) {
                if (bytes != null) {
                    consecutiveDemTimeouts.set(0)
                } else if (consecutiveDemTimeouts.incrementAndGet() >= 3) {
                    // Overseas AWS DEM unreachable/slow (e.g. proxy bypassed): pause remote DEM for 30s
                    // so local FABDEM works at 0ms while domestic Tianditu imagery gets 100% network health!
                    demCircuitOpenUntilMs.set(SystemClock.elapsedRealtime() + 30_000L)
                    consecutiveDemTimeouts.set(0)
                }
            }

            val acceptedBytes = bytes ?: if (!isDem && shouldFetch?.invoke() != false)
                network.readCached(url, identity = identity)?.takeIf(::isValidRasterTileImage)
            else null
            if (acceptedBytes != null) {
                memCache.put(cacheKey, acceptedBytes)
                writeDiskCacheAsync(cacheKey, acceptedBytes)
            }
            newDeferred.complete(acceptedBytes)
            acceptedBytes
        } catch (t: Throwable) {
            newDeferred.complete(null)
            throw t
        } finally {
            inFlight.remove(url, newDeferred)
        }
    }

    private suspend fun executeWithRetry(
        url: String, host: String, isDem: Boolean, isTianditu: Boolean, shouldFetch: (() -> Boolean)? = null,
        isProbe: Boolean = false,
    ): ByteArray? {
        // A failed Tianditu request must yield its permit immediately. Only
        // the controller can tell whether it is still visible after backoff.
        val maxAttempts = when {
            isTianditu -> 1
            isDem -> 2
            else -> 3
        }
        var attempt = 0
        var probeSucceeded = false
        try {
        while (attempt < maxAttempts) {
            attempt++
            if (shouldFetch?.invoke() == false) return null
            val now = SystemClock.elapsedRealtime()
            val coolUntil = if (isTianditu) tiandituLimit.untilMs else (hostCooldownUntilMs[host] ?: 0L)
            if (coolUntil > now) {
                if (isTianditu) return null
                val waitMs = (coolUntil - now).coerceAtMost(1_500L)
                if (waitMs > 0L) delay(waitMs)
            }
            if (shouldFetch?.invoke() == false) return null
            when (val res = executeKeepAlive(url, isTianditu, isDem)) {
                is FetchOutcome.Ok -> {
                    if (isTianditu) {
                        if (isProbe) {
                            tiandituLimit.probeSucceeded()
                            probeSucceeded = true
                        } else tiandituLimit.succeeded(now)
                    }
                    return res.bytes
                }
                is FetchOutcome.RateLimited -> {
                    if (isTianditu) {
                        // Shared exponential backoff across t0..t7 so Tianditu 302010 ("该tk已限流") actually resets!
                        val nowMs = SystemClock.elapsedRealtime()
                        val coolMs = tiandituLimit.limited(now, nowMs, res.retryMs)
                        if (coolMs == 0L) return null
                        val prevNotice = lastTiandituNoticeAtMs.get()
                        if (nowMs - prevNotice >= 10_000L && lastTiandituNoticeAtMs.compareAndSet(prevNotice, nowMs)) {
                            onStatus("天地图当前限流(${res.codeLabel})，${coolMs / 1000}秒冷却后先探测一张瓦片；期间显示低清预览，可稍候或切换图源")
                        }
                        return null
                    }
                    val waitMs = res.retryMs.coerceIn(350L, 1_500L)
                    hostCooldownUntilMs[host] = SystemClock.elapsedRealtime() + waitMs
                    if (attempt < maxAttempts) {
                        delay(waitMs)
                        continue
                    }
                    return null
                }
                is FetchOutcome.RetryableError -> {
                    if (attempt < maxAttempts) {
                        delay(220L * attempt)
                        continue
                    }
                    return null
                }
                FetchOutcome.Fatal -> return null
            }
        }
        return null
        } finally {
            if (isProbe && !probeSucceeded) tiandituLimit.probeFailed(SystemClock.elapsedRealtime())
        }
    }

    private sealed class FetchOutcome {
        data class Ok(val bytes: ByteArray) : FetchOutcome()
        data class RateLimited(val retryMs: Long, val codeLabel: String = "429") : FetchOutcome()
        data object RetryableError : FetchOutcome()
        data object Fatal : FetchOutcome()
    }

    private fun diskFileFor(key: String): File {
        val md = MessageDigest.getInstance("SHA-1").digest(key.toByteArray())
        val hex = CharArray(md.size * 2)
        val digits = "0123456789abcdef"
        for (i in md.indices) {
            val v = md[i].toInt() and 0xff
            hex[i * 2] = digits[v ushr 4]
            hex[i * 2 + 1] = digits[v and 0x0f]
        }
        return File(cacheDir, String(hex) + ".t")
    }

    private fun readDiskCache(key: String): ByteArray? = runCatching {
        val f = diskFileFor(key)
        if (!f.isFile) return null
        val ageMs = System.currentTimeMillis() - f.lastModified()
        if (ageMs > DISK_TTL_MS) {
            f.delete()
            return null
        }
        f.readBytes().takeIf { it.isNotEmpty() }
    }.getOrNull()

    private fun writeDiskCacheAsync(key: String, bytes: ByteArray) {
        if (bytes.size > 2 * 1024 * 1024) return
        writeScope.launch {
            runCatching {
                val target = diskFileFor(key)
                val tmp = File(cacheDir, target.name + ".tmp")
                tmp.writeBytes(bytes)
                if (!tmp.renameTo(target)) {
                    target.writeBytes(bytes)
                    tmp.delete()
                }
                if (writesSinceTrim.incrementAndGet() >= 250) {
                    writesSinceTrim.set(0)
                    trimDiskCache()
                }
            }
        }
    }

    private fun trimDiskCache() {
        val files = cacheDir.listFiles()?.filter { it.isFile && it.name.endsWith(".t") } ?: return
        var total = files.sumOf { it.length() }
        if (total <= MAX_DISK_BYTES) return
        val sorted = files.sortedBy { it.lastModified() }
        for (f in sorted) {
            if (total <= TARGET_DISK_BYTES) break
            val len = f.length()
            if (f.delete()) total -= len
        }
    }

    private fun executeKeepAlive(rawUrl: String, isTianditu: Boolean, isDem: Boolean): FetchOutcome {
        var currentUrl = rawUrl
        var redirects = 0
        while (redirects <= 3) {
            val conn = try {
                (URL(currentUrl).openConnection() as HttpURLConnection).apply {
                    connectTimeout = if (isDem) 2_500 else 4_500
                    readTimeout = if (isDem) 3_500 else 6_000
                    instanceFollowRedirects = false
                    setRequestProperty("Accept", "image/webp,image/png,image/jpeg,image/*;q=0.9,*/*;q=0.5")
                    setRequestProperty("User-Agent", "ShantuNativeMap/1")
                    setRequestProperty("Connection", "keep-alive")
                }
            } catch (_: Exception) {
                return FetchOutcome.RetryableError
            }

            try {
                val status = conn.responseCode
                if (status in 301..303 || status == 307 || status == 308) {
                    val loc = conn.getHeaderField("Location") ?: return FetchOutcome.Fatal
                    runCatching { conn.inputStream?.close() }
                    currentUrl = runCatching { URI(currentUrl).resolve(URI(loc)).toASCIIString() }.getOrNull() ?: return FetchOutcome.Fatal
                    redirects++
                    continue
                }
                if (status == 429) {
                    val errText = conn.errorStream?.runCatching { readBytes().decodeToString() }?.getOrNull().orEmpty()
                    runCatching { conn.errorStream?.close() }
                    val codeLabel = if (errText.contains("302010")) "302010" else "429"
                    val retryMs = retryAfterMillis(conn.getHeaderField("Retry-After"))
                    return FetchOutcome.RateLimited(retryMs, codeLabel)
                }
                if (status == 404 || status == 403 || status == 401) {
                    conn.errorStream?.runCatching { readBytes(); close() }
                    return FetchOutcome.Fatal
                }
                if (status !in 200..299) {
                    conn.errorStream?.runCatching { readBytes(); close() }
                    return FetchOutcome.RetryableError
                }
                val contentLen = conn.contentLength.coerceIn(0, 4 * 1024 * 1024)
                val out = ByteArrayOutputStream(if (contentLen > 0) contentLen else 16384)
                val buf = ByteArray(16384)
                conn.inputStream.use { input ->
                    var total = 0
                    while (true) {
                        val n = input.read(buf)
                        if (n < 0) break
                        total += n
                        if (total > 4 * 1024 * 1024) return FetchOutcome.Fatal
                        out.write(buf, 0, n)
                    }
                }
                val arr = out.toByteArray()
                if (isTianditu && isTiandituRateLimitPayload(arr, conn.contentType.orEmpty())) {
                    val retryMs = retryAfterMillis(conn.getHeaderField("Retry-After"))
                    return FetchOutcome.RateLimited(retryMs, "302010")
                }
                // Never publish an HTTP 200 error document as an image. In
                // particular, invalid bytes must not reset the rate-limit window.
                return if (arr.isNotEmpty() && (isDem || isValidRasterTileImage(arr)))
                    FetchOutcome.Ok(arr) else FetchOutcome.Fatal
            } catch (_: Exception) {
                runCatching { conn.disconnect() }
                return FetchOutcome.RetryableError
            }
        }
        return FetchOutcome.Fatal
    }

    fun clearMemory() {
        memCache.evictAll()
    }

    private companion object {
        const val MAX_DISK_BYTES = 128L * 1024 * 1024
        const val TARGET_DISK_BYTES = 96L * 1024 * 1024
        const val DISK_TTL_MS = 7L * 24 * 60 * 60 * 1_000L

        val httpDispatcher = Executors.newFixedThreadPool(24) { r ->
            Thread(r, "vk-img-http").apply { isDaemon = true; priority = Thread.NORM_PRIORITY + 1 }
        }.asCoroutineDispatcher()

        val demDispatcher = Executors.newFixedThreadPool(4) { r ->
            Thread(r, "vk-dem-http").apply { isDaemon = true; priority = Thread.NORM_PRIORITY }
        }.asCoroutineDispatcher()

        init {
            runCatching {
                System.setProperty("http.keepAlive", "true")
                System.setProperty("http.maxConnections", "32")
            }
        }
    }
}
