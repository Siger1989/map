package com.shantu.nativeapp.hybrid

import kotlin.math.max
import kotlin.math.roundToInt

/** Bounded work shared by the native glass view and its JVM tests. */
internal object NativeReactGlassPolicy {
    const val MAX_REGIONS = 32
    const val MAX_MAPS = 2
    const val MAX_VARIANTS = 8
    const val MAX_DIMENSION = 384
    const val INTERVAL_MS = 150L

    fun captureSize(width: Int, height: Int): Pair<Int, Int>? {
        if (width <= 0 || height <= 0) return null
        val scale = minOf(1.0, MAX_DIMENSION.toDouble() / max(width, height))
        return max(1, (width * scale).roundToInt()) to max(1, (height * scale).roundToInt())
    }

    fun bitmapRadius(cssBlur: Float, physicalPerCss: Float, bitmapWidth: Int, surfaceWidth: Int): Int {
        if (!cssBlur.isFinite() || !physicalPerCss.isFinite() || surfaceWidth <= 0 || bitmapWidth <= 0) return 0
        return (cssBlur.coerceIn(0f, 64f) * physicalPerCss * bitmapWidth / surfaceWidth).roundToInt().coerceIn(0, 32)
    }

    /** Three separable box passes approximate the CSS Gaussian without large GPU allocations.
     *  Source is a bounded PixelCopy map buffer, never a screen/WebView capture.
     *  Premultiply before filtering to avoid dark fringes around transparent map pixels. */
    fun blur(source: IntArray, width: Int, height: Int, radius: Int): IntArray {
        require(width > 0 && height > 0 && source.size == width * height)
        if (radius <= 0) return source.copyOf()
        val output = IntArray(source.size)
        val scratch = IntArray(source.size)
        blurInto(source, width, height, radius, output, scratch)
        return output
    }

    /** Allocation-free blur entry for the single-threaded glass worker. Output is written to [output]. */
    fun blurInto(
        source: IntArray,
        width: Int,
        height: Int,
        radius: Int,
        output: IntArray,
        scratch: IntArray,
    ) {
        val size = width * height
        require(width > 0 && height > 0 && source.size >= size && output.size >= size && scratch.size >= size)
        if (radius <= 0) {
            System.arraycopy(source, 0, output, 0, size)
            return
        }
        val r = radius.coerceAtMost(32)
        for (index in 0 until size) {
            val c = source[index]
            val a = c ushr 24
            output[index] = if (a == 255) {
                c
            } else if (a == 0) {
                0
            } else {
                (a shl 24) or ((((c ushr 16) and 255) * a / 255) shl 16) or
                    ((((c ushr 8) and 255) * a / 255) shl 8) or ((c and 255) * a / 255)
            }
        }
        repeat(3) {
            boxHorizontal(output, scratch, width, height, r)
            boxVertical(scratch, output, width, height, r)
        }
        for (i in 0 until size) {
            val c = output[i]
            val a = c ushr 24
            output[i] = if (a == 0) {
                0
            } else if (a == 255) {
                c
            } else {
                (a shl 24) or
                    (((((c ushr 16) and 255) * 255 / a).coerceAtMost(255)) shl 16) or
                    (((((c ushr 8) and 255) * 255 / a).coerceAtMost(255)) shl 8) or
                    (((c and 255) * 255 / a).coerceAtMost(255))
            }
        }
    }

    private fun boxHorizontal(source: IntArray, output: IntArray, width: Int, height: Int, radius: Int) {
        val count = radius * 2 + 1
        // 21-bit fixed-point reciprocal is bit-identical to integer division (sum / count)
        // for every sum in [0, 255 * 65] and count in [1, 65], eliminating 4 divisions per pixel.
        val invCount = ((1L shl 21) + count - 1) / count
        val lastX = width - 1
        for (y in 0 until height) {
            val rowBase = y * width
            var a = 0; var r = 0; var g = 0; var b = 0
            for (p in -radius..radius) {
                val c = source[rowBase + p.coerceIn(0, lastX)]
                a += c ushr 24; r += (c ushr 16) and 255; g += (c ushr 8) and 255; b += c and 255
            }
            val fastEnd = width - radius - 1
            if (radius < fastEnd) {
                for (x in 0 until radius) {
                    output[rowBase + x] = ((((a * invCount) ushr 21).toInt()) shl 24) or
                        ((((r * invCount) ushr 21).toInt()) shl 16) or
                        ((((g * invCount) ushr 21).toInt()) shl 8) or
                        (((b * invCount) ushr 21).toInt())
                    val remove = source[rowBase]
                    val add = source[rowBase + x + radius + 1]
                    a += (add ushr 24) - (remove ushr 24)
                    r += ((add ushr 16) and 255) - ((remove ushr 16) and 255)
                    g += ((add ushr 8) and 255) - ((remove ushr 8) and 255)
                    b += (add and 255) - (remove and 255)
                }
                for (x in radius until fastEnd) {
                    output[rowBase + x] = ((((a * invCount) ushr 21).toInt()) shl 24) or
                        ((((r * invCount) ushr 21).toInt()) shl 16) or
                        ((((g * invCount) ushr 21).toInt()) shl 8) or
                        (((b * invCount) ushr 21).toInt())
                    val remove = source[rowBase + x - radius]
                    val add = source[rowBase + x + radius + 1]
                    a += (add ushr 24) - (remove ushr 24)
                    r += ((add ushr 16) and 255) - ((remove ushr 16) and 255)
                    g += ((add ushr 8) and 255) - ((remove ushr 8) and 255)
                    b += (add and 255) - (remove and 255)
                }
                for (x in fastEnd until width) {
                    output[rowBase + x] = ((((a * invCount) ushr 21).toInt()) shl 24) or
                        ((((r * invCount) ushr 21).toInt()) shl 16) or
                        ((((g * invCount) ushr 21).toInt()) shl 8) or
                        (((b * invCount) ushr 21).toInt())
                    val remove = source[rowBase + (x - radius).coerceIn(0, lastX)]
                    val add = source[rowBase + lastX]
                    a += (add ushr 24) - (remove ushr 24)
                    r += ((add ushr 16) and 255) - ((remove ushr 16) and 255)
                    g += ((add ushr 8) and 255) - ((remove ushr 8) and 255)
                    b += (add and 255) - (remove and 255)
                }
            } else {
                for (x in 0 until width) {
                    output[rowBase + x] = ((((a * invCount) ushr 21).toInt()) shl 24) or
                        ((((r * invCount) ushr 21).toInt()) shl 16) or
                        ((((g * invCount) ushr 21).toInt()) shl 8) or
                        (((b * invCount) ushr 21).toInt())
                    val remove = source[rowBase + (x - radius).coerceIn(0, lastX)]
                    val add = source[rowBase + (x + radius + 1).coerceIn(0, lastX)]
                    a += (add ushr 24) - (remove ushr 24)
                    r += ((add ushr 16) and 255) - ((remove ushr 16) and 255)
                    g += ((add ushr 8) and 255) - ((remove ushr 8) and 255)
                    b += (add and 255) - (remove and 255)
                }
            }
        }
    }

    private fun boxVertical(source: IntArray, output: IntArray, width: Int, height: Int, radius: Int) {
        val count = radius * 2 + 1
        val invCount = ((1L shl 21) + count - 1) / count
        val lastY = height - 1
        val lastRowOffset = lastY * width
        val fastEnd = height - radius - 1
        for (x in 0 until width) {
            var a = 0; var r = 0; var g = 0; var b = 0
            for (p in -radius..radius) {
                val c = source[p.coerceIn(0, lastY) * width + x]
                a += c ushr 24; r += (c ushr 16) and 255; g += (c ushr 8) and 255; b += c and 255
            }
            if (radius < fastEnd) {
                var outIdx = x
                var addIdx = (radius + 1) * width + x
                for (y in 0 until radius) {
                    output[outIdx] = ((((a * invCount) ushr 21).toInt()) shl 24) or
                        ((((r * invCount) ushr 21).toInt()) shl 16) or
                        ((((g * invCount) ushr 21).toInt()) shl 8) or
                        (((b * invCount) ushr 21).toInt())
                    val remove = source[x]
                    val add = source[addIdx]
                    a += (add ushr 24) - (remove ushr 24)
                    r += ((add ushr 16) and 255) - ((remove ushr 16) and 255)
                    g += ((add ushr 8) and 255) - ((remove ushr 8) and 255)
                    b += (add and 255) - (remove and 255)
                    outIdx += width
                    addIdx += width
                }
                var remIdx = x
                for (y in radius until fastEnd) {
                    output[outIdx] = ((((a * invCount) ushr 21).toInt()) shl 24) or
                        ((((r * invCount) ushr 21).toInt()) shl 16) or
                        ((((g * invCount) ushr 21).toInt()) shl 8) or
                        (((b * invCount) ushr 21).toInt())
                    val remove = source[remIdx]
                    val add = source[addIdx]
                    a += (add ushr 24) - (remove ushr 24)
                    r += ((add ushr 16) and 255) - ((remove ushr 16) and 255)
                    g += ((add ushr 8) and 255) - ((remove ushr 8) and 255)
                    b += (add and 255) - (remove and 255)
                    outIdx += width
                    remIdx += width
                    addIdx += width
                }
                for (y in fastEnd until height) {
                    output[outIdx] = ((((a * invCount) ushr 21).toInt()) shl 24) or
                        ((((r * invCount) ushr 21).toInt()) shl 16) or
                        ((((g * invCount) ushr 21).toInt()) shl 8) or
                        (((b * invCount) ushr 21).toInt())
                    val remove = source[(y - radius).coerceIn(0, lastY) * width + x]
                    val add = source[lastRowOffset + x]
                    a += (add ushr 24) - (remove ushr 24)
                    r += ((add ushr 16) and 255) - ((remove ushr 16) and 255)
                    g += ((add ushr 8) and 255) - ((remove ushr 8) and 255)
                    b += (add and 255) - (remove and 255)
                    outIdx += width
                }
            } else {
                var outIdx = x
                for (y in 0 until height) {
                    output[outIdx] = ((((a * invCount) ushr 21).toInt()) shl 24) or
                        ((((r * invCount) ushr 21).toInt()) shl 16) or
                        ((((g * invCount) ushr 21).toInt()) shl 8) or
                        (((b * invCount) ushr 21).toInt())
                    val remove = source[(y - radius).coerceIn(0, lastY) * width + x]
                    val add = source[(y + radius + 1).coerceIn(0, lastY) * width + x]
                    a += (add ushr 24) - (remove ushr 24)
                    r += ((add ushr 16) and 255) - ((remove ushr 16) and 255)
                    g += ((add ushr 8) and 255) - ((remove ushr 8) and 255)
                    b += (add and 255) - (remove and 255)
                    outIdx += width
                }
            }
        }
    }
}

/** The sequence is read BEFORE PixelCopy, never upgraded by a later GL callback.
 * A capture can therefore lag a new frame but cannot falsely acknowledge one it never copied. */
internal data class NativeGlassFrameKey(val sequence: Long?, val width: Int, val height: Int, val radii: List<Int>) {
    fun needsCapture(previous: NativeGlassFrameKey?): Boolean = sequence == null || previous != this
}

/** A late PixelCopy/worker callback cannot revive a paused, replaced or closed page. */
internal class NativeGlassCaptureGate {
    var foreground = false; private set
    var closed = false; private set
    var busy = false; private set
    private var generation = 0L
    fun foreground(active: Boolean) { if (foreground != active) { foreground = active; generation++ } }
    fun invalidate() { generation++ }
    fun begin(hasRegions: Boolean): Long? {
        if (closed || !foreground || busy || !hasRegions) return null
        busy = true
        return generation
    }
    fun accepts(ticket: Long) = !closed && foreground && generation == ticket
    fun finish() { busy = false }
    fun close() { closed = true; foreground = false; generation++ }
}
