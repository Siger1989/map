package com.shantu.nativeapp.map

import earth.worldwind.draw.DrawContext
import earth.worldwind.draw.Drawable
import earth.worldwind.geom.Angle
import earth.worldwind.geom.Matrix3
import earth.worldwind.geom.Matrix4
import earth.worldwind.geom.Sector
import earth.worldwind.geom.Vec3
import earth.worldwind.layer.atmosphere.AtmosphereLayer
import earth.worldwind.render.RenderContext
import earth.worldwind.render.Texture
import earth.worldwind.render.buffer.BufferObject
import earth.worldwind.render.program.AbstractShaderProgram
import earth.worldwind.util.NumericArray
import earth.worldwind.util.Pool
import earth.worldwind.util.kgl.GL_ARRAY_BUFFER
import earth.worldwind.util.kgl.GL_CCW
import earth.worldwind.util.kgl.GL_CW
import earth.worldwind.util.kgl.GL_DST_COLOR
import earth.worldwind.util.kgl.GL_ELEMENT_ARRAY_BUFFER
import earth.worldwind.util.kgl.GL_FLOAT
import earth.worldwind.util.kgl.GL_ONE
import earth.worldwind.util.kgl.GL_ONE_MINUS_SRC_ALPHA
import earth.worldwind.util.kgl.GL_TEXTURE0
import earth.worldwind.util.kgl.GL_TRIANGLE_STRIP
import earth.worldwind.util.kgl.GL_UNSIGNED_SHORT
import earth.worldwind.util.kgl.GL_ZERO
import earth.worldwind.util.kgl.KglUniformLocation
import kotlin.math.PI
import kotlin.math.asin
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.sin
import kotlin.math.tan

/** Astronomical solar/lunar math & palette synced 1:1 with SkyViewer (`modules/sky/skyScene.ts`). */
internal object ClearDaySkyPalette {
    const val SKY_HEX = 0x266eb8
    const val HORIZON_HEX = 0xb8d6eb
    const val FOG_HEX = 0xd7e5f2

    const val TERMINATOR_NEAR_ALTITUDE_M = 300_000.0
    const val TERMINATOR_FAR_ALTITUDE_M = 1_800_000.0
    const val SPACE_SKY_NEAR_ALTITUDE_M = 220_000.0
    const val SPACE_SKY_FAR_ALTITUDE_M = 1_600_000.0

    private const val DEG_TO_RAD = PI / 180.0
    private const val RAD_TO_DEG = 180.0 / PI

    fun glslRgb(hex: Int): String {
        require(hex in 0..0xffffff)
        val red = ((hex shr 16) and 0xff) / 255f
        val green = ((hex shr 8) and 0xff) / 255f
        val blue = (hex and 0xff) / 255f
        return "$red, $green, $blue"
    }

    /**
     * Subsolar geographic coordinates (latitude = solar declination, longitude = Greenwich solar meridian)
     * for the given UTC epoch milliseconds, accurate to ~0.01° without network or external libraries.
     */
    fun subsolarLatLon(epochMs: Long): Pair<Double, Double> {
        val daysSinceJ2000 = epochMs / 86_400_000.0 - 10_957.5
        val meanLon = normalizeDegrees(280.460 + 0.9856474 * daysSinceJ2000)
        val meanAnomaly = normalizeDegrees(357.528 + 0.9856003 * daysSinceJ2000) * DEG_TO_RAD
        val eclipticLon = (meanLon + 1.915 * sin(meanAnomaly) + 0.020 * sin(2.0 * meanAnomaly)) * DEG_TO_RAD
        val obliquity = (23.439 - 0.0000004 * daysSinceJ2000) * DEG_TO_RAD

        val sinLambda = sin(eclipticLon)
        val cosLambda = cos(eclipticLon)
        val declinationRad = asin((sin(obliquity) * sinLambda).coerceIn(-1.0, 1.0))
        val rightAscensionDeg = normalizeDegrees(atan2(cos(obliquity) * sinLambda, cosLambda) * RAD_TO_DEG)
        val gmstDeg = normalizeDegrees(280.46061837 + 360.98564736629 * daysSinceJ2000)

        return (declinationRad * RAD_TO_DEG) to wrapLongitude(rightAscensionDeg - gmstDeg)
    }

    /**
     * Sublunar geographic coordinates (latitude = lunar declination, longitude = Greenwich lunar meridian)
     * using Meeus low-precision lunar ephemeris with evection & variation (~0.25° accuracy, zero deps).
     */
    fun sublunarLatLon(epochMs: Long): Pair<Double, Double> {
        val d = epochMs / 86_400_000.0 - 10_957.5
        val meanSunLon = normalizeDegrees(280.460 + 0.9856474 * d)
        val meanLon = normalizeDegrees(218.316 + 13.176396 * d)
        val meanAnomaly = normalizeDegrees(134.963 + 13.064993 * d) * DEG_TO_RAD
        val meanDist = normalizeDegrees(93.272 + 13.229350 * d) * DEG_TO_RAD
        val elongation = normalizeDegrees(meanLon - meanSunLon) * DEG_TO_RAD

        val eclipticLon = normalizeDegrees(
            meanLon +
                6.289 * sin(meanAnomaly) +
                1.274 * sin(2.0 * elongation - meanAnomaly) +
                0.658 * sin(2.0 * elongation),
        ) * DEG_TO_RAD
        val eclipticLat = (5.128 * sin(meanDist)) * DEG_TO_RAD
        val obliquity = (23.439 - 0.0000004 * d) * DEG_TO_RAD

        val sinLat = sin(eclipticLat)
        val cosLat = cos(eclipticLat)
        val sinLon = sin(eclipticLon)
        val cosLon = cos(eclipticLon)
        val sinEps = sin(obliquity)
        val cosEps = cos(obliquity)

        val declinationRad = asin((sinLat * cosEps + cosLat * sinEps * sinLon).coerceIn(-1.0, 1.0))
        val rightAscensionDeg = normalizeDegrees(
            atan2(sinLon * cosEps - tan(eclipticLat) * sinEps, cosLon) * RAD_TO_DEG,
        )
        val gmstDeg = normalizeDegrees(280.46061837 + 360.98564736629 * d)
        return (declinationRad * RAD_TO_DEG) to wrapLongitude(rightAscensionDeg - gmstDeg)
    }

    /** Smooth 0..1 ramp for Earth day/night terminator shading when zooming far out to globe scale. */
    fun globeIlluminationStrength(eyeAltitudeMeters: Double): Float =
        smoothstep(TERMINATOR_NEAR_ALTITUDE_M, TERMINATOR_FAR_ALTITUDE_M, eyeAltitudeMeters)

    /** Smooth 0..1 ramp transitioning local sky atmosphere to cosmic starry space at orbital altitude. */
    fun spaceSkyBlend(eyeAltitudeMeters: Double): Float =
        smoothstep(SPACE_SKY_NEAR_ALTITUDE_M, SPACE_SKY_FAR_ALTITUDE_M, eyeAltitudeMeters)

    private fun smoothstep(edge0: Double, edge1: Double, x: Double): Float {
        if (edge1 <= edge0) return if (x >= edge1) 1f else 0f
        val t = ((x - edge0) / (edge1 - edge0)).coerceIn(0.0, 1.0)
        return (t * t * (3.0 - 2.0 * t)).toFloat()
    }

    private fun normalizeDegrees(deg: Double): Double {
        val m = deg % 360.0
        return if (m < 0.0) m + 360.0 else m
    }

    private fun wrapLongitude(deg: Double): Double {
        var lon = deg % 360.0
        if (lon > 180.0) lon -= 360.0
        if (lon < -180.0) lon += 360.0
        return lon
    }
}

/**
 * Native 3D globe sky & Earth solar illumination synced with `日月观星` (`modules/sky/skyScene.ts`):
 * - Near ground: daytime azure, directional sunrise/sunset glow, bright Sun disc + corona,
 *   accurate phased Moon + halo, and starry night sky without darkening close-up map imagery.
 * - Zoomed far out (globe scale): transitions smoothly to starry outer space with Earth's
 *   sunlit limb halo, sunlit hemisphere, warm sunrise/sunset terminator, and shadowed night side
 *   with NASA Black Marble 2016 glowing city lights.
 */
class ClearDaySkyLayer : AtmosphereLayer() {
    private val sunCartesian = Vec3()
    private val moonCartesian = Vec3()
    private var lastCelestialSampleMs = 0L

    init {
        // Ground terminator shading is managed explicitly in renderGround() with smooth altitude fade.
        groundFadeNearAltitude = ClearDaySkyPalette.TERMINATOR_NEAR_ALTITUDE_M
        groundFadeFarAltitude = ClearDaySkyPalette.TERMINATOR_FAR_ALTITUDE_M
    }

    private fun ensureCelestialVectors(rc: RenderContext) {
        val nowMs = System.currentTimeMillis()
        if (lastCelestialSampleMs == 0L || nowMs - lastCelestialSampleMs > 30_000L) {
            lastCelestialSampleMs = nowMs
            val (sunLatDeg, sunLonDeg) = ClearDaySkyPalette.subsolarLatLon(nowMs)
            rc.globe.geographicToCartesian(
                Angle.fromDegrees(sunLatDeg),
                Angle.fromDegrees(sunLonDeg),
                0.0,
                sunCartesian,
            )
            sunCartesian.normalize()

            val (moonLatDeg, moonLonDeg) = ClearDaySkyPalette.sublunarLatLon(nowMs)
            rc.globe.geographicToCartesian(
                Angle.fromDegrees(moonLatDeg),
                Angle.fromDegrees(moonLonDeg),
                0.0,
                moonCartesian,
            )
            moonCartesian.normalize()
        }
    }

    override fun renderSky(rc: RenderContext) {
        ensureCelestialVectors(rc)

        val eyeAltitude = (rc.cameraPoint.magnitude - rc.globe.equatorialRadius).coerceAtLeast(0.0)
        val spaceBlend = ClearDaySkyPalette.spaceSkyBlend(eyeAltitude)

        val pool = rc.getDrawablePool(ClearDaySkyDrawable.KEY)
        val drawable = ClearDaySkyDrawable.obtain(pool)
        val size = 128
        drawable.program = rc.getShaderProgram { ClearDaySkyProgram() }
        drawable.sunDirX = sunCartesian.x.toFloat()
        drawable.sunDirY = sunCartesian.y.toFloat()
        drawable.sunDirZ = sunCartesian.z.toFloat()
        drawable.moonDirX = moonCartesian.x.toFloat()
        drawable.moonDirY = moonCartesian.y.toFloat()
        drawable.moonDirZ = moonCartesian.z.toFloat()
        drawable.globeRadius = rc.globe.equatorialRadius.toFloat()
        drawable.spaceBlend = spaceBlend
        drawable.vertexPoints = rc.getBufferObject(VERTEX_POINTS_KEY) { BufferObject(GL_ARRAY_BUFFER, 0) }
        rc.offerGLBufferUpload(VERTEX_POINTS_KEY, 1) {
            NumericArray.Floats(assembleVertexPoints(rc, size, size, rc.atmosphereAltitude.toFloat()))
        }
        drawable.triStripElements = rc.getBufferObject(TRI_STRIP_ELEMENTS_KEY) {
            BufferObject(GL_ELEMENT_ARRAY_BUFFER, 0)
        }
        rc.offerGLBufferUpload(TRI_STRIP_ELEMENTS_KEY, 1) {
            NumericArray.Shorts(assembleTriStripElements(size, size))
        }
        rc.offerSurfaceDrawable(drawable, Double.POSITIVE_INFINITY)
    }

    override fun renderGround(rc: RenderContext) {
        if (rc.terrain.sector.isEmpty) return
        ensureCelestialVectors(rc)

        val eyeAltitude = (rc.cameraPoint.magnitude - rc.globe.equatorialRadius).coerceAtLeast(0.0)
        val strength = ClearDaySkyPalette.globeIlluminationStrength(eyeAltitude)
        if (strength <= 0.002f) return

        val pool = rc.getDrawablePool(EarthTerminatorDrawable.KEY)
        val drawable = EarthTerminatorDrawable.obtain(pool)
        drawable.program = rc.getShaderProgram { EarthTerminatorProgram() }
        drawable.sunDirX = sunCartesian.x.toFloat()
        drawable.sunDirY = sunCartesian.y.toFloat()
        drawable.sunDirZ = sunCartesian.z.toFloat()
        drawable.strength = strength
        drawable.nightTexture = rc.getTexture(nightImageSource, nightImageOptions)
        rc.offerSurfaceDrawable(drawable, Double.POSITIVE_INFINITY)
    }

    private companion object {
        val VERTEX_POINTS_KEY = ClearDaySkyLayer::class.simpleName + ".points"
        val TRI_STRIP_ELEMENTS_KEY = ClearDaySkyLayer::class.simpleName + ".triStripElements"
    }
}

private class ClearDaySkyDrawable : Drawable {
    var program: ClearDaySkyProgram? = null
    var vertexPoints: BufferObject? = null
    var triStripElements: BufferObject? = null
    var sunDirX = 0f
    var sunDirY = 1f
    var sunDirZ = 0f
    var moonDirX = 0f
    var moonDirY = -1f
    var moonDirZ = 0f
    var globeRadius = 6_378_137f
    var spaceBlend = 0f
    private var pool: Pool<ClearDaySkyDrawable>? = null

    companion object {
        val KEY = ClearDaySkyDrawable::class

        fun obtain(pool: Pool<ClearDaySkyDrawable>): ClearDaySkyDrawable {
            val drawable = pool.acquire() ?: ClearDaySkyDrawable()
            drawable.pool = pool
            return drawable
        }
    }

    override fun recycle() {
        program = null
        vertexPoints = null
        triStripElements = null
        pool?.release(this)
        pool = null
    }

    override fun draw(dc: DrawContext) {
        val skyProgram = program ?: return
        if (!skyProgram.useProgram(dc)) return
        if (vertexPoints?.bindBuffer(dc) != true) return
        val indices = triStripElements ?: return
        if (!indices.bindBuffer(dc)) return

        skyProgram.loadUniforms(
            dc.modelviewProjection,
            dc.eyePoint,
            sunDirX,
            sunDirY,
            sunDirZ,
            moonDirX,
            moonDirY,
            moonDirZ,
            globeRadius,
            spaceBlend,
        )
        dc.gl.vertexAttribPointer(0, 3, GL_FLOAT, false, 0, 0)
        try {
            // Match WorldWind's own sky dome state: draw the inner sphere without depth writes.
            dc.gl.depthMask(false)
            dc.gl.frontFace(GL_CW)
            dc.gl.drawElements(GL_TRIANGLE_STRIP, indices.byteCount / 2, GL_UNSIGNED_SHORT, 0)
        } finally {
            dc.gl.depthMask(true)
            dc.gl.frontFace(GL_CCW)
        }
    }
}

private class ClearDaySkyProgram : AbstractShaderProgram() {
    override var programSources = arrayOf(
        """
            #ifdef GL_ES
            precision highp float;
            #endif

            uniform mat4 mvpMatrix;
            uniform vec3 eyePoint;
            attribute vec4 vertexPoint;
            varying vec3 vViewRay;
            varying vec3 vLocalUp;
            varying vec3 vEyePoint;

            void main() {
                vViewRay = vertexPoint.xyz - eyePoint;
                vLocalUp = eyePoint;
                vEyePoint = eyePoint;
                gl_Position = mvpMatrix * vertexPoint;
            }
        """.trimIndent(),
        """
            #ifdef GL_ES
            precision highp float;
            #endif

            uniform vec3 uSunDir;
            uniform vec3 uMoonDir;
            uniform float uGlobeRadius;
            uniform float uSpaceBlend;
            varying vec3 vViewRay;
            varying vec3 vLocalUp;
            varying vec3 vEyePoint;

            const float RAD_TO_DEG = 57.2957795;
            const float SUN_RADIUS = 0.0155;
            const float MOON_RADIUS = 0.0145;

            float starHash(vec3 p) {
                vec3 q = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
                q *= 17.0;
                return fract(q.x * q.y * q.z * (q.x + q.y + q.z));
            }

            float lunarMaria(vec3 n) {
                float a = sin(n.x * 5.2 + n.y * 3.1) * cos(n.z * 4.4 - n.x * 2.3);
                float b = sin(n.y * 9.7 - n.z * 6.5) * cos(n.x * 7.8 + n.y * 5.1);
                return clamp(0.90 + 0.08 * a + 0.04 * b, 0.78, 1.04);
            }

            void main() {
                vec3 ray = normalize(vViewRay);
                vec3 localUp = normalize(vLocalUp);
                vec3 sun = normalize(uSunDir);
                vec3 moon = normalize(uMoonDir);

                // Exact same astronomical daylight & directional dusk model as SkyViewer (skyScene.ts)
                float sunSin = clamp(dot(localUp, sun), -1.0, 1.0);
                float sunAltDeg = asin(sunSin) * RAD_TO_DEG;
                float daylight = clamp((sunAltDeg + 12.0) / 18.0, 0.0, 1.0);

                // Stretch shallow tilted horizon band slightly so sky colors read clearly on 3D maps
                float rayUp = dot(ray, localUp);
                float elev = clamp(rayUp * 1.45, 0.0, 1.0);
                float sunAlign = clamp(0.45 + 0.55 * dot(ray, sun), 0.0, 1.0);
                float dusk = (1.0 - smoothstep(0.0, 0.24, abs(sunSin + 0.045))) * sunAlign;

                vec3 horizon = mix(vec3(0.018, 0.025, 0.044), vec3(0.72, 0.84, 0.92), daylight);
                horizon = mix(horizon, vec3(0.96, 0.51, 0.28), dusk);
                vec3 zenith = mix(vec3(0.003, 0.005, 0.014), vec3(0.15, 0.43, 0.72), daylight);
                vec3 atmoColor = mix(horizon, zenith, sqrt(elev));

                // Smoothly fade atmospheric dome into deep cosmic space when zoomed far out
                vec3 spaceColor = vec3(0.004, 0.007, 0.018);
                vec3 color = mix(atmoColor, spaceColor, uSpaceBlend);

                // Subtle starry dome at night and full starry cosmos when zoomed out into space
                float night = clamp((0.36 - daylight) / 0.36, 0.0, 1.0);
                float starVisibility = max(night * smoothstep(0.03, 0.20, elev), uSpaceBlend);
                if (starVisibility > 0.01) {
                    vec3 cell = floor(ray * 230.0);
                    float h = starHash(cell);
                    if (h > 0.9960) {
                        float brightness = smoothstep(0.9960, 0.9998, h) * starVisibility;
                        vec3 tint = mix(vec3(0.84, 0.90, 1.0), vec3(1.0, 0.93, 0.82), fract(h * 113.0));
                        color += tint * brightness * 0.92;
                    }
                }

                // Earth's sunlit atmospheric limb halo when viewing the 3D globe from space
                if (uSpaceBlend > 0.01) {
                    float tClosest = max(0.0, -dot(vEyePoint, ray));
                    vec3 closestPt = vEyePoint + ray * tClosest;
                    float closestDist = length(closestPt);
                    float limbAlt = closestDist - uGlobeRadius;
                    float limbFactor = exp(-max(0.0, limbAlt) / 95000.0) * smoothstep(-35000.0, 4000.0, limbAlt);
                    float limbSun = dot(normalize(closestPt), sun);
                    float sunlitLimb = smoothstep(-0.20, 0.26, limbSun);
                    float terminatorLimb = exp(-pow((limbSun + 0.03) / 0.14, 2.0));
                    vec3 limbColor = vec3(0.26, 0.60, 1.0) * sunlitLimb * 0.95
                        + vec3(1.0, 0.52, 0.20) * terminatorLimb * 0.55;
                    color += limbColor * limbFactor * uSpaceBlend;
                }

                // Horizon visibility mask (near ground: above horizon; in space: unoccluded by Earth via depth test)
                float aboveHorizon = mix(smoothstep(-0.05, 0.03, rayUp), 1.0, uSpaceBlend);

                // Sun corona glow + anti-aliased solar disc
                float sunGate = mix(smoothstep(-0.07, 0.03, sunSin), 1.0, uSpaceBlend) * aboveHorizon;
                float sd = length(ray - sun);
                if (sunGate > 0.01) {
                    float outerHalo = exp(-sd * 22.0) * 0.42 * sunGate;
                    float innerHalo = exp(-sd * 78.0) * 0.72 * sunGate;
                    vec3 glowTint = mix(vec3(1.0, 0.62, 0.30), vec3(1.0, 0.91, 0.70), max(daylight, uSpaceBlend));
                    color = mix(color, glowTint, clamp(outerHalo, 0.0, 0.85));
                    color += vec3(1.0, 0.95, 0.82) * innerHalo * 0.65;
                    float disc = (1.0 - smoothstep(SUN_RADIUS * 0.78, SUN_RADIUS, sd)) * sunGate;
                    color = mix(color, vec3(1.0, 0.98, 0.90), disc);
                }

                // Phased Moon disc + soft moonlight halo synced with real Sun-Moon geometry
                float moonSin = clamp(dot(localUp, moon), -1.0, 1.0);
                float moonGate = mix(smoothstep(-0.05, 0.03, moonSin), 1.0, uSpaceBlend) * aboveHorizon;
                float md = length(ray - moon);
                if (moonGate > 0.01) {
                    float illumFrac = clamp(0.5 * (1.0 - dot(sun, moon)), 0.0, 1.0);
                    // Moonlight halo stands out at night/space and stays gentle during bright midday
                    float moonContrast = mix(1.0, 0.38, daylight * (1.0 - uSpaceBlend));
                    float moonHalo = exp(-md * 42.0) * (0.12 + 0.36 * illumFrac) * moonGate * moonContrast;
                    color += vec3(0.74, 0.83, 0.98) * moonHalo;

                    float moonEdge = 1.0 - smoothstep(MOON_RADIUS * 0.86, MOON_RADIUS, md);
                    if (moonEdge > 0.001) {
                        vec3 local = (ray - moon * dot(ray, moon)) / MOON_RADIUS;
                        float r2 = dot(local, local);
                        float z = sqrt(max(0.0, 1.0 - r2));
                        vec3 surfNormal = local - z * moon;
                        float lit = dot(surfNormal, sun);
                        float phaseLit = smoothstep(-0.04, 0.14, lit);
                        float limbShade = 0.74 + 0.26 * z;
                        float maria = lunarMaria(surfNormal);
                        vec3 litMoon = vec3(0.95, 0.96, 0.92) * limbShade * maria;
                        vec3 darkMoon = mix(color, vec3(0.11, 0.14, 0.21), 0.35 + 0.35 * uSpaceBlend);
                        vec3 moonColor = mix(darkMoon, litMoon, phaseLit);
                        // In bright daylight the dark lunar limb blends seamlessly into the blue sky
                        float blendAlpha = moonEdge * moonGate * mix(phaseLit * 0.72, 1.0, max(1.0 - daylight * 0.85, uSpaceBlend));
                        color = mix(color, moonColor, clamp(blendAlpha, 0.0, 1.0));
                    }
                }

                gl_FragColor = vec4(color, 1.0);
            }
        """.trimIndent(),
    )
    override val attribBindings = arrayOf("vertexPoint")

    private var mvpMatrixId = KglUniformLocation.NONE
    private var eyePointId = KglUniformLocation.NONE
    private var sunDirId = KglUniformLocation.NONE
    private var moonDirId = KglUniformLocation.NONE
    private var globeRadiusId = KglUniformLocation.NONE
    private var spaceBlendId = KglUniformLocation.NONE
    private val matrixArray = FloatArray(16)
    private val vectorArray = FloatArray(3)
    private val sunArray = FloatArray(3)
    private val moonArray = FloatArray(3)

    override fun initProgram(dc: DrawContext) {
        super.initProgram(dc)
        mvpMatrixId = gl.getUniformLocation(program, "mvpMatrix")
        eyePointId = gl.getUniformLocation(program, "eyePoint")
        sunDirId = gl.getUniformLocation(program, "uSunDir")
        moonDirId = gl.getUniformLocation(program, "uMoonDir")
        globeRadiusId = gl.getUniformLocation(program, "uGlobeRadius")
        spaceBlendId = gl.getUniformLocation(program, "uSpaceBlend")
    }

    fun loadUniforms(
        matrix: Matrix4,
        eyePoint: Vec3,
        sunDirX: Float,
        sunDirY: Float,
        sunDirZ: Float,
        moonDirX: Float,
        moonDirY: Float,
        moonDirZ: Float,
        globeRadius: Float,
        spaceBlend: Float,
    ) {
        matrix.transposeToArray(matrixArray, 0)
        gl.uniformMatrix4fv(mvpMatrixId, 1, false, matrixArray, 0)
        eyePoint.toArray(vectorArray, 0)
        gl.uniform3fv(eyePointId, 1, vectorArray, 0)
        sunArray[0] = sunDirX
        sunArray[1] = sunDirY
        sunArray[2] = sunDirZ
        gl.uniform3fv(sunDirId, 1, sunArray, 0)
        moonArray[0] = moonDirX
        moonArray[1] = moonDirY
        moonArray[2] = moonDirZ
        gl.uniform3fv(moonDirId, 1, moonArray, 0)
        gl.uniform1f(globeRadiusId, globeRadius)
        gl.uniform1f(spaceBlendId, spaceBlend)
    }
}

/**
 * Renders physically smooth sunlit day-side, golden twilight terminator, and shadowed night-side
 * with WorldWind's bundled NASA Black Marble 2016 city lights across the 3D globe at orbital scale.
 */
private class EarthTerminatorDrawable : Drawable {
    var program: EarthTerminatorProgram? = null
    var nightTexture: Texture? = null
    var sunDirX = 0f
    var sunDirY = 1f
    var sunDirZ = 0f
    var strength = 0f
    private val mvpMatrix = Matrix4()
    private val texCoordMatrix = Matrix3()
    private val fullSphereSector = Sector().setFullSphere()
    private var pool: Pool<EarthTerminatorDrawable>? = null

    companion object {
        val KEY = EarthTerminatorDrawable::class

        fun obtain(pool: Pool<EarthTerminatorDrawable>): EarthTerminatorDrawable {
            val drawable = pool.acquire() ?: EarthTerminatorDrawable()
            drawable.pool = pool
            return drawable
        }
    }

    override fun recycle() {
        program = null
        nightTexture = null
        pool?.release(this)
        pool = null
    }

    override fun draw(dc: DrawContext) {
        val terminatorProgram = program ?: return
        if (strength <= 0.002f) return
        if (!terminatorProgram.useProgram(dc)) return

        terminatorProgram.loadFrame(dc.eyePoint, sunDirX, sunDirY, sunDirZ, strength)
        dc.gl.enableVertexAttribArray(1)
        dc.activeTextureUnit(GL_TEXTURE0)
        val hasNightTex = nightTexture?.bindTexture(dc) == true
        if (!hasNightTex) dc.defaultTexture.bindTexture(dc)

        try {
            val count = dc.drawableTerrainCount
            for (i in 0 until count) {
                val terrain = dc.getDrawableTerrain(i)
                if (!terrain.useVertexPointAttrib(dc, 0) || !terrain.useVertexTexCoordAttrib(dc, 1)) continue

                val origin = terrain.vertexOrigin
                terminatorProgram.loadVertexOrigin(origin)
                mvpMatrix.copy(dc.modelviewProjection).multiplyByTranslation(origin.x, origin.y, origin.z)
                terminatorProgram.loadMvpMatrix(mvpMatrix)

                if (hasNightTex) {
                    val tex = nightTexture!!
                    texCoordMatrix.copy(tex.coordTransform).multiplyByTileTransform(terrain.sector, fullSphereSector)
                    terminatorProgram.loadTexCoordMatrix(texCoordMatrix)
                }

                // Pass 1: Multiply terrain imagery by sunlit/shadowed day-night lighting
                terminatorProgram.loadPassMode(0)
                dc.gl.blendFunc(GL_DST_COLOR, GL_ZERO)
                terrain.drawTriangles(dc)

                // Pass 2: Add warm terminator glow, sunlit Fresnel atmosphere sheen, and night city lights
                terminatorProgram.loadPassMode(if (hasNightTex) 2 else 1)
                dc.gl.blendFunc(GL_ONE, GL_ONE)
                terrain.drawTriangles(dc)
            }
        } finally {
            dc.gl.blendFunc(GL_ONE, GL_ONE_MINUS_SRC_ALPHA)
            dc.gl.disableVertexAttribArray(1)
        }
    }
}

private class EarthTerminatorProgram : AbstractShaderProgram() {
    override var programSources = arrayOf(
        """
            #ifdef GL_ES
            precision highp float;
            #endif

            uniform mat4 mvpMatrix;
            uniform mat3 texCoordMatrix;
            uniform vec3 vertexOrigin;
            uniform vec3 eyePoint;
            uniform vec3 uSunDir;
            uniform float uStrength;
            attribute vec4 vertexPoint;
            attribute vec2 vertexTexCoord;

            varying vec3 vMultiply;
            varying vec3 vAdditive;
            varying float vNightMask;
            varying vec2 vTexCoord;

            void main() {
                vec3 worldPos = vertexPoint.xyz + vertexOrigin;
                vec3 normal = normalize(worldPos);
                vec3 sun = normalize(uSunDir);
                vec3 viewDir = normalize(eyePoint - worldPos);

                float ndotl = dot(normal, sun);
                float dayFactor = smoothstep(-0.14, 0.20, ndotl);
                float terminator = exp(-pow((ndotl + 0.02) / 0.13, 2.0));
                float fresnel = pow(clamp(1.0 - max(dot(normal, viewDir), 0.0), 0.0, 1.0), 2.8);

                // Sunlit hemisphere stays crisp & bright; night side deepens to readable indigo-navy shadow
                vec3 nightShade = vec3(0.14, 0.18, 0.28);
                vec3 dayShade = mix(vec3(0.98, 0.99, 1.0), vec3(1.06, 1.04, 1.0), clamp(ndotl, 0.0, 1.0));
                vec3 litMul = mix(nightShade, dayShade, dayFactor);
                litMul = mix(litMul, vec3(0.86, 0.62, 0.44), terminator * 0.22);
                vMultiply = mix(vec3(1.0), litMul, uStrength);

                // Additive sunset/sunrise terminator glow + sunlit atmospheric limb scattering
                vec3 twilightGlow = vec3(0.56, 0.23, 0.07) * terminator * 0.32;
                vec3 limbBlue = vec3(0.16, 0.42, 0.78) * fresnel * smoothstep(-0.10, 0.35, ndotl) * 0.46;
                vAdditive = (twilightGlow + limbBlue) * uStrength;

                vNightMask = smoothstep(0.06, -0.18, ndotl) * uStrength;
                vTexCoord = (texCoordMatrix * vec3(vertexTexCoord, 1.0)).st;
                gl_Position = mvpMatrix * vertexPoint;
            }
        """.trimIndent(),
        """
            #ifdef GL_ES
            precision highp float;
            #endif

            uniform int uPassMode;
            uniform sampler2D texSampler;
            varying vec3 vMultiply;
            varying vec3 vAdditive;
            varying float vNightMask;
            varying vec2 vTexCoord;

            void main() {
                if (uPassMode == 0) {
                    gl_FragColor = vec4(vMultiply, 1.0);
                } else if (uPassMode == 2) {
                    vec3 cityLights = texture2D(texSampler, vTexCoord).rgb * vec3(1.05, 0.92, 0.74);
                    gl_FragColor = vec4(vAdditive + cityLights * vNightMask * 0.92, 1.0);
                } else {
                    gl_FragColor = vec4(vAdditive, 1.0);
                }
            }
        """.trimIndent(),
    )
    override val attribBindings = arrayOf("vertexPoint", "vertexTexCoord")

    private var mvpMatrixId = KglUniformLocation.NONE
    private var texCoordMatrixId = KglUniformLocation.NONE
    private var vertexOriginId = KglUniformLocation.NONE
    private var eyePointId = KglUniformLocation.NONE
    private var sunDirId = KglUniformLocation.NONE
    private var strengthId = KglUniformLocation.NONE
    private var passModeId = KglUniformLocation.NONE
    private var texSamplerId = KglUniformLocation.NONE

    private val matrix4Array = FloatArray(16)
    private val matrix3Array = FloatArray(9)
    private val originArray = FloatArray(3)
    private val eyeArray = FloatArray(3)
    private val sunArray = FloatArray(3)

    override fun initProgram(dc: DrawContext) {
        super.initProgram(dc)
        mvpMatrixId = gl.getUniformLocation(program, "mvpMatrix")
        texCoordMatrixId = gl.getUniformLocation(program, "texCoordMatrix")
        vertexOriginId = gl.getUniformLocation(program, "vertexOrigin")
        eyePointId = gl.getUniformLocation(program, "eyePoint")
        sunDirId = gl.getUniformLocation(program, "uSunDir")
        strengthId = gl.getUniformLocation(program, "uStrength")
        passModeId = gl.getUniformLocation(program, "uPassMode")
        texSamplerId = gl.getUniformLocation(program, "texSampler")
    }

    fun loadFrame(eyePoint: Vec3, sunDirX: Float, sunDirY: Float, sunDirZ: Float, strength: Float) {
        gl.uniform1i(texSamplerId, 0)
        eyePoint.toArray(eyeArray, 0)
        gl.uniform3fv(eyePointId, 1, eyeArray, 0)
        sunArray[0] = sunDirX
        sunArray[1] = sunDirY
        sunArray[2] = sunDirZ
        gl.uniform3fv(sunDirId, 1, sunArray, 0)
        gl.uniform1f(strengthId, strength)
    }

    fun loadVertexOrigin(origin: Vec3) {
        origin.toArray(originArray, 0)
        gl.uniform3fv(vertexOriginId, 1, originArray, 0)
    }

    fun loadMvpMatrix(matrix: Matrix4) {
        matrix.transposeToArray(matrix4Array, 0)
        gl.uniformMatrix4fv(mvpMatrixId, 1, false, matrix4Array, 0)
    }

    fun loadTexCoordMatrix(matrix: Matrix3) {
        matrix.transposeToArray(matrix3Array, 0)
        gl.uniformMatrix3fv(texCoordMatrixId, 1, false, matrix3Array, 0)
    }

    fun loadPassMode(mode: Int) {
        gl.uniform1i(passModeId, mode)
    }
}
