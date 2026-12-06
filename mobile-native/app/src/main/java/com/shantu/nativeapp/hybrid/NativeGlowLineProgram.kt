package com.shantu.nativeapp.hybrid

import earth.worldwind.draw.DrawShapeState
import earth.worldwind.geom.Position
import earth.worldwind.render.RenderContext
import earth.worldwind.render.program.TriangleShaderProgram
import earth.worldwind.shape.Path
import earth.worldwind.shape.ShapeAttributes

/**
 * Continuous exponential radial-glow line shader patched on top of WorldWind's [TriangleShaderProgram].
 * Preserves pick mode and textured surface-shape compositing paths unchanged.
 */
internal open class NativeGlowLineProgram(shadowsEnabled: Boolean = false) : TriangleShaderProgram(shadowsEnabled) {
    init {
        val vertexVaryingMarker = "varying vec2 texCoord;"
        val vertexOneVertexMarker = "if (enableOneVertexMode) {"
        val vertexCornerMarker = "float cornerY = (pointB.w - cornerX) * 2.0;"
        val rawVertex = programSources[0]
        check(
            rawVertex.contains(vertexVaryingMarker) &&
                rawVertex.contains(vertexOneVertexMarker) &&
                rawVertex.contains(vertexCornerMarker)
        ) { "Review locked WorldWind TriangleShaderProgram vertex shader before patching glow" }
        val vertex = rawVertex
            .replace(vertexVaryingMarker, "$vertexVaryingMarker\nvarying float glowCross;")
            .replace(vertexOneVertexMarker, "$vertexOneVertexMarker\n                    glowCross = 0.0;")
            .replace(vertexCornerMarker, "$vertexCornerMarker\n                    glowCross = cornerY;")

        val fragmentVaryingMarker = "varying vec2 texCoord;"
        val fragmentColorMarker = "gl_FragColor = color * opacity;"
        val rawFragment = programSources[1]
        check(
            rawFragment.contains(fragmentVaryingMarker) &&
                rawFragment.contains(fragmentColorMarker)
        ) { "Review locked WorldWind TriangleShaderProgram fragment shader before patching glow" }
        val glowFragmentBranch = """
            if (enablePickMode) {
                        gl_FragColor = color * opacity;
                    } else {
                        float d = clamp(abs(glowCross), 0.0, 1.0);
                        float outerBloom = exp(-d * d * 4.2) * (1.0 - smoothstep(0.68, 1.0, d));
                        float innerBody  = exp(-d * d * 15.0);
                        float hotCore    = smoothstep(0.22, 0.04, d);
                        vec3 baseRgb = color.a > 0.0001 ? (color.rgb / color.a) : color.rgb;
                        vec3 coreRgb = mix(baseRgb, vec3(1.0, 0.99, 0.92), 0.84);
                        vec3 finalRgb = mix(baseRgb, coreRgb, clamp(innerBody * 0.45 + hotCore * 0.78, 0.0, 1.0));
                        float glowAlpha = clamp(color.a * opacity * clamp(outerBloom * 0.62 + innerBody * 0.65 + hotCore * 0.60, 0.0, 1.0), 0.0, 1.0);
                        gl_FragColor = vec4(finalRgb * glowAlpha, glowAlpha);
                    }
        """.trimIndent()
        val fragment = rawFragment
            .replace(fragmentVaryingMarker, "$fragmentVaryingMarker\nvarying float glowCross;")
            .replace(fragmentColorMarker, glowFragmentBranch)

        programSources = arrayOf(vertex, fragment)
    }

    companion object {
        fun get(rc: RenderContext): NativeGlowLineProgram = if (rc.hasShadowLayer) {
            rc.getShaderProgram { NativeGlowLineProgramShadow() }
        } else {
            rc.getShaderProgram { NativeGlowLineProgram() }
        }
    }
}

internal class NativeGlowLineProgramShadow : NativeGlowLineProgram(shadowsEnabled = true)

internal class NativeGlowPath(
    positions: List<Position>,
    attributes: ShapeAttributes,
) : Path(positions, attributes) {
    init {
        isDynamic = true
    }

    override fun drawOutline(rc: RenderContext, drawState: DrawShapeState, cameraDistance: Double) {
        if (!rc.isPickMode) drawState.program = NativeGlowLineProgram.get(rc)
        super.drawOutline(rc, drawState, cameraDistance)
    }
}
