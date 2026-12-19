package com.shantu.nativeapp.vulkan

import android.annotation.SuppressLint
import android.content.Context
import android.os.SystemClock
import android.view.MotionEvent
import android.view.SurfaceHolder
import android.view.SurfaceView
import kotlin.math.hypot

/**
 * Native Vulkan SurfaceView hosting `ShantuVulkanNative`.
 * Works seamlessly with Android PixelCopy (used by NativeReactGlassBackdrop & screenshots)
 * and uses a multi-touch landing grace window + post-pinch cooldown so landing two fingers
 * slightly staggered NEVER causes an unwanted single-finger pan or release jump.
 */
@SuppressLint("ViewConstructor")
internal class ShantuVulkanSurfaceView(
    context: Context,
    private val handleProvider: () -> Long,
    private val onCameraInteraction: () -> Unit,
) : SurfaceView(context), SurfaceHolder.Callback2 {

    private enum class GesturePhase {
        IDLE,
        PENDING_SINGLE,     // Finger 1 landed; waiting up to 95ms/11dp so Finger 2 can land cleanly
        SINGLE_PAN,         // Committed single-finger geodesic pan
        MULTI_TOUCH,        // Active two-finger pinch / rotate / 3D tilt
        POST_MULTI_COOLDOWN // One finger lifted from 2-finger gesture; block stray pan until all lift
    }

    private val density: Double = context.resources.displayMetrics.density.toDouble().coerceIn(0.5, 8.0)
    private val graceSlopPx: Float = (9.0 * density).toFloat().coerceAtLeast(16f)
    private val immediateSwipePx: Float = (22.0 * density).toFloat().coerceAtLeast(38f)
    private val multiTouchGraceMs: Long = 85L

    @Volatile var isInteracting: Boolean = false
        private set

    private var phase: GesturePhase = GesturePhase.IDLE
    private var pointerId0: Int = MotionEvent.INVALID_POINTER_ID
    private var pointerId1: Int = MotionEvent.INVALID_POINTER_ID
    private var downX: Float = 0f
    private var downY: Float = 0f
    private var downAtMs: Long = 0L

    init {
        holder.addCallback(this)
        isFocusable = true
        isFocusableInTouchMode = true
    }

    override fun surfaceCreated(holder: SurfaceHolder) {
        val h = handleProvider()
        if (h != 0L) {
            ShantuVulkanNative.nativeSetSurface(h, holder.surface, width.coerceAtLeast(1), height.coerceAtLeast(1), density)
        }
    }

    override fun surfaceChanged(holder: SurfaceHolder, format: Int, width: Int, height: Int) {
        val h = handleProvider()
        if (h != 0L) {
            ShantuVulkanNative.nativeSetSurface(h, holder.surface, width.coerceAtLeast(1), height.coerceAtLeast(1), density)
        }
    }

    override fun surfaceRedrawNeeded(holder: SurfaceHolder) {
        val h = handleProvider()
        if (h != 0L) ShantuVulkanNative.nativeRequestRender(h)
    }

    override fun surfaceDestroyed(holder: SurfaceHolder) {
        val h = handleProvider()
        if (h != 0L) {
            ShantuVulkanNative.nativeSetSurface(h, null, 0, 0, density)
        }
    }

    @SuppressLint("ClickableViewAccessibility")
    override fun onTouchEvent(event: MotionEvent): Boolean {
        val h = handleProvider()
        if (h == 0L) return false
        val count = event.pointerCount.coerceAtLeast(1)
        val now = SystemClock.uptimeMillis()

        fun resolveTwoPointers(): Pair<Pair<Float, Float>, Pair<Float, Float>>? {
            if (count < 2) return null
            var idx0 = if (pointerId0 != MotionEvent.INVALID_POINTER_ID) event.findPointerIndex(pointerId0) else -1
            var idx1 = if (pointerId1 != MotionEvent.INVALID_POINTER_ID) event.findPointerIndex(pointerId1) else -1
            if (idx0 < 0 || idx1 < 0 || idx0 == idx1) {
                idx0 = 0
                idx1 = 1
                pointerId0 = event.getPointerId(0)
                pointerId1 = event.getPointerId(1)
            }
            return (event.getX(idx0) to event.getY(idx0)) to (event.getX(idx1) to event.getY(idx1))
        }

        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                isInteracting = true
                phase = GesturePhase.PENDING_SINGLE
                pointerId0 = event.getPointerId(0)
                pointerId1 = MotionEvent.INVALID_POINTER_ID
                downX = event.getX(0)
                downY = event.getY(0)
                downAtMs = now
                ShantuVulkanNative.nativeCancelGestures(h)
            }
            MotionEvent.ACTION_POINTER_DOWN -> {
                // Immediately enter pure 2-finger mode (including rapid ratchet-pinching from cooldown!)
                if (count >= 2) {
                    pointerId0 = event.getPointerId(0)
                    pointerId1 = event.getPointerId(1)
                    phase = GesturePhase.MULTI_TOUCH
                    ShantuVulkanNative.nativeTouchDown(h, 2, event.getX(0), event.getY(0), event.getX(1), event.getY(1))
                    onCameraInteraction()
                }
            }
            MotionEvent.ACTION_MOVE -> {
                when (phase) {
                    GesturePhase.PENDING_SINGLE -> {
                        val two = resolveTwoPointers()
                        if (two != null) {
                            phase = GesturePhase.MULTI_TOUCH
                            ShantuVulkanNative.nativeTouchDown(h, 2, two.first.first, two.first.second, two.second.first, two.second.second)
                            onCameraInteraction()
                        } else {
                            val idx0 = event.findPointerIndex(pointerId0).takeIf { it >= 0 } ?: 0
                            val x0 = event.getX(idx0)
                            val y0 = event.getY(idx0)
                            val dist = hypot((x0 - downX).toDouble(), (y0 - downY).toDouble()).toFloat()
                            val elapsed = now - downAtMs
                            if (dist >= immediateSwipePx || (elapsed >= multiTouchGraceMs && dist >= graceSlopPx)) {
                                phase = GesturePhase.SINGLE_PAN
                                ShantuVulkanNative.nativeTouchDown(h, 1, x0, y0, x0, y0)
                                onCameraInteraction()
                            }
                        }
                    }
                    GesturePhase.SINGLE_PAN -> {
                        val two = resolveTwoPointers()
                        if (two != null) {
                            phase = GesturePhase.MULTI_TOUCH
                            ShantuVulkanNative.nativeTouchDown(h, 2, two.first.first, two.first.second, two.second.first, two.second.second)
                        } else {
                            val idx0 = event.findPointerIndex(pointerId0).takeIf { it >= 0 } ?: 0
                            ShantuVulkanNative.nativeTouchMove(h, 1, event.getX(idx0), event.getY(idx0), event.getX(idx0), event.getY(idx0))
                        }
                        onCameraInteraction()
                    }
                    GesturePhase.MULTI_TOUCH -> {
                        val two = resolveTwoPointers()
                        if (two != null) {
                            ShantuVulkanNative.nativeTouchMove(h, 2, two.first.first, two.first.second, two.second.first, two.second.second)
                            onCameraInteraction()
                        }
                    }
                    GesturePhase.POST_MULTI_COOLDOWN, GesturePhase.IDLE -> {
                        val two = resolveTwoPointers()
                        if (two != null) {
                            phase = GesturePhase.MULTI_TOUCH
                            ShantuVulkanNative.nativeTouchDown(h, 2, two.first.first, two.first.second, two.second.first, two.second.second)
                            onCameraInteraction()
                        }
                    }
                }
            }
            MotionEvent.ACTION_POINTER_UP -> {
                val liftedId = event.getPointerId(event.actionIndex)
                if (phase == GesturePhase.MULTI_TOUCH && count <= 2) {
                    // Transition to cooldown so lifting two fingers slightly staggered never jumps or flings
                    phase = GesturePhase.POST_MULTI_COOLDOWN
                    pointerId0 = MotionEvent.INVALID_POINTER_ID
                    pointerId1 = MotionEvent.INVALID_POINTER_ID
                    ShantuVulkanNative.nativeCancelGestures(h)
                    onCameraInteraction()
                } else if (phase == GesturePhase.MULTI_TOUCH && count > 2) {
                    // If a 3rd stray finger lifted, re-anchor the two remaining pointers cleanly without jumping
                    if (liftedId == pointerId0 || liftedId == pointerId1) {
                        val remain = (0 until count).filter { it != event.actionIndex }
                        if (remain.size >= 2) {
                            pointerId0 = event.getPointerId(remain[0])
                            pointerId1 = event.getPointerId(remain[1])
                            ShantuVulkanNative.nativeTouchDown(
                                h, 2,
                                event.getX(remain[0]), event.getY(remain[0]),
                                event.getX(remain[1]), event.getY(remain[1]),
                            )
                        }
                    }
                }
            }
            MotionEvent.ACTION_UP -> {
                isInteracting = false
                if (phase == GesturePhase.SINGLE_PAN) {
                    ShantuVulkanNative.nativeTouchUp(h, 0)
                    onCameraInteraction()
                } else {
                    ShantuVulkanNative.nativeCancelGestures(h)
                }
                phase = GesturePhase.IDLE
                pointerId0 = MotionEvent.INVALID_POINTER_ID
                pointerId1 = MotionEvent.INVALID_POINTER_ID
            }
            MotionEvent.ACTION_CANCEL -> {
                isInteracting = false
                phase = GesturePhase.IDLE
                pointerId0 = MotionEvent.INVALID_POINTER_ID
                pointerId1 = MotionEvent.INVALID_POINTER_ID
                ShantuVulkanNative.nativeCancelGestures(h)
            }
        }
        return true
    }
}
