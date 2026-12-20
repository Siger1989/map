#version 450

layout(location = 0) in vec2 vTileUv;
layout(location = 1) in vec3 vWorldNormal;
layout(location = 2) in vec3 vWorldEast;
layout(location = 3) in vec3 vWorldNorth;
layout(location = 4) in float vElevation;
layout(location = 5) in float vViewDist;
layout(location = 6) in vec3 vUnitSpherePos;

layout(location = 0) out vec4 outColor;

layout(set = 0, binding = 0) uniform SceneUBO {
    mat4 viewProjRte;
    mat4 invViewProjRte;
    vec4 eyeEcefHi;
    vec4 eyeEcefLo;
    vec4 sunDirAndElev;
    vec4 moonDirAndPhase;
    vec4 localUpAndTime;
    vec4 viewportAndMode;  // xy=px, z=terrainEnabled, w=outdoorMode
    vec4 contourParams;    // x=contourEnabled, y=intervalMeters, z=elevColorEnabled, w=elevColorOpacity
    vec4 visualParams;     // x=reliefStrength, y=fogStrength, z=sharpenStrength, w=elevPaletteMode
} ubo;

layout(set = 0, binding = 1) uniform sampler2D uNightLightsTex;

layout(set = 1, binding = 0) uniform sampler2D uImageryTex;
layout(set = 1, binding = 1) uniform sampler2D uParentTex;
layout(set = 1, binding = 2) uniform sampler2D uLabelTex;
layout(set = 1, binding = 3) uniform sampler2D uDemTex;

layout(push_constant) uniform TilePC {
    vec4 mercBounds;
    vec4 imgUvRect;
    vec4 parentUvRect;
    vec4 demUvRect;
    vec4 labelUvRect;
    vec4 tileParams;    // x=fadeAlpha, y=labelOpacity, z=skirtDrop, w=hasImagery
    vec4 demParams;     // x=demTexSize, y=tileMetersPerPixel, z=featherEdgeMask(0..15: W=1,N=2,E=4,S=8), w=hasDem
    vec4 centerRteArc; // xyz relative to eye, w longitude span in radians (0 for globe path)
} pc;

const float PI = 3.14159265358979323846;

float fetchDemSafe(ivec2 coord, int maxIdx) {
    ivec2 c = clamp(coord, ivec2(0), ivec2(maxIdx));
    float h = texelFetch(uDemTex, c, 0).r;
    return (h > -12000.0 && h < 12000.0) ? h : 0.0;
}

// One bilinear cell with a one-sample halo. Use a real final cell even
// at uv=1 so edge derivatives use the last two distinct height samples.
vec4 sampleDemSmooth(vec2 uv, float texSize) {
    int maxIdx = int(texSize) - 1;
    vec2 px = clamp(uv, 0.0, 1.0) * float(maxIdx);
    ivec2 c0 = min(ivec2(floor(px)), ivec2(max(0, maxIdx - 1)));
    vec2 f = px - vec2(c0);
    float h00 = fetchDemSafe(c0, maxIdx);
    float h10 = fetchDemSafe(c0 + ivec2(1, 0), maxIdx);
    float h01 = fetchDemSafe(c0 + ivec2(0, 1), maxIdx);
    float h11 = fetchDemSafe(c0 + ivec2(1, 1), maxIdx);
    float hBilin = mix(mix(h00, h10, f.x), mix(h01, h11, f.x), f.y);

    // Interpolate gradients and concavity evaluated at the four surrounding
    // samples. The 12 unique fetches eliminate nearest-cell lighting steps.
    float l0 = fetchDemSafe(c0 + ivec2(-1, 0), maxIdx);
    float l1 = fetchDemSafe(c0 + ivec2(-1, 1), maxIdx);
    float r0 = fetchDemSafe(c0 + ivec2( 2, 0), maxIdx);
    float r1 = fetchDemSafe(c0 + ivec2( 2, 1), maxIdx);
    float u0 = fetchDemSafe(c0 + ivec2( 0,-1), maxIdx);
    float u1 = fetchDemSafe(c0 + ivec2( 1,-1), maxIdx);
    float d0 = fetchDemSafe(c0 + ivec2( 0, 2), maxIdx);
    float d1 = fetchDemSafe(c0 + ivec2( 1, 2), maxIdx);
    float sx0 = c0.x == 0 ? 1.0 : 0.5;
    float sx1 = c0.x + 1 == maxIdx ? 1.0 : 0.5;
    float sy0 = c0.y == 0 ? 1.0 : 0.5;
    float sy1 = c0.y + 1 == maxIdx ? 1.0 : 0.5;
    vec3 s00 = vec3((h10-l0)*sx0, (h01-u0)*sy0, 0.25*(l0+h10+u0+h01)-h00);
    vec3 s10 = vec3((r0-h00)*sx1, (h11-u1)*sy0, 0.25*(h00+r0+u1+h11)-h10);
    vec3 s01 = vec3((h11-l1)*sx0, (d0-h00)*sy1, 0.25*(l1+h11+h00+d0)-h01);
    vec3 s11 = vec3((r1-h01)*sx1, (d1-h10)*sy1, 0.25*(h01+r1+h10+d1)-h11);
    vec3 spatial = mix(mix(s00, s10, f.x), mix(s01, s11, f.x), f.y);
    return vec4(hBilin, spatial);
}

float smootherstep01(float x) {
    float t = clamp(x, 0.0, 1.0);
    return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
}

// Procedural subtle rocky micro-detail hash for crisp steep cliffs up close
float microHash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

float microNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = microHash(i);
    float b = microHash(i + vec2(1.0, 0.0));
    float c = microHash(i + vec2(0.0, 1.0));
    float d = microHash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

// Classic & Alpine Natural elevation color palettes matching Shantu's elevationColors.ts
vec3 sampleElevationPalette(float h, float naturalMode) {
    if (naturalMode > 0.5) {
        // Low-saturation Swiss/alpine natural relief
        if (h < 0.0)    return mix(vec3(0.04, 0.10, 0.12), vec3(0.08, 0.18, 0.16), clamp((h + 500.0) / 500.0, 0.0, 1.0));
        if (h < 400.0)  return mix(vec3(0.08, 0.18, 0.16), vec3(0.14, 0.27, 0.18), h / 400.0);
        if (h < 900.0)  return mix(vec3(0.14, 0.27, 0.18), vec3(0.24, 0.34, 0.21), (h - 400.0) / 500.0);
        if (h < 1500.0) return mix(vec3(0.24, 0.34, 0.21), vec3(0.36, 0.39, 0.25), (h - 900.0) / 600.0);
        if (h < 2200.0) return mix(vec3(0.36, 0.39, 0.25), vec3(0.47, 0.41, 0.28), (h - 1500.0) / 700.0);
        if (h < 3000.0) return mix(vec3(0.47, 0.41, 0.28), vec3(0.51, 0.39, 0.30), (h - 2200.0) / 800.0);
        if (h < 3800.0) return mix(vec3(0.51, 0.39, 0.30), vec3(0.44, 0.38, 0.35), (h - 3000.0) / 800.0);
        if (h < 4500.0) return mix(vec3(0.44, 0.38, 0.35), vec3(0.54, 0.58, 0.62), (h - 3800.0) / 700.0);
        if (h < 5300.0) return mix(vec3(0.54, 0.58, 0.62), vec3(0.76, 0.81, 0.86), (h - 4500.0) / 800.0);
        return mix(vec3(0.76, 0.81, 0.86), vec3(0.95, 0.97, 0.99), clamp((h - 5300.0) / 1500.0, 0.0, 1.0));
    } else {
        // Classic Shantu 25m quantized hypsometric bands
        float b = floor(h / 25.0) * 25.0;
        if (b < 0.0)    return mix(vec3(0.01, 0.14, 0.10), vec3(0.02, 0.28, 0.20), clamp((b + 500.0) / 500.0, 0.0, 1.0));
        if (b < 500.0)  return mix(vec3(0.02, 0.28, 0.20), vec3(0.11, 0.54, 0.10), b / 500.0);
        if (b < 1000.0) return mix(vec3(0.11, 0.54, 0.10), vec3(0.50, 0.74, 0.05), (b - 500.0) / 500.0);
        if (b < 1500.0) return mix(vec3(0.50, 0.74, 0.05), vec3(0.98, 0.76, 0.06), (b - 1000.0) / 500.0);
        if (b < 2000.0) return mix(vec3(0.98, 0.76, 0.06), vec3(0.98, 0.42, 0.04), (b - 1500.0) / 500.0);
        if (b < 2500.0) return mix(vec3(0.98, 0.42, 0.04), vec3(0.84, 0.14, 0.03), (b - 2000.0) / 500.0);
        if (b < 3000.0) return mix(vec3(0.84, 0.14, 0.03), vec3(0.68, 0.03, 0.09), (b - 2500.0) / 500.0);
        if (b < 3500.0) return mix(vec3(0.68, 0.03, 0.09), vec3(0.44, 0.04, 0.20), (b - 3000.0) / 500.0);
        if (b < 4500.0) return mix(vec3(0.44, 0.04, 0.20), vec3(0.14, 0.16, 0.48), (b - 3500.0) / 1000.0);
        if (b < 6000.0) return mix(vec3(0.14, 0.16, 0.48), vec3(0.90, 0.92, 0.98), (b - 4500.0) / 1500.0);
        return vec3(0.82, 0.89, 0.95);
    }
}

vec3 srgbToLinear(vec3 c) {
    // Decode the sRGB toe correctly so shadow detail survives the round trip.
    return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c));
}

// A magnified 256 px sheet needs a continuous reconstruction filter.
// Use the usual anisotropic sampler for minification and oblique views.
// Group the two inner Catmull-Rom weights into one linear fetch per axis.
vec4 sampleRaster(sampler2D tex, vec2 uv) {
    vec2 size = vec2(textureSize(tex, 0));
    vec2 p = uv * size;
    float footprint = max(length(dFdx(p)), length(dFdy(p)));
    vec4 linearColor = texture(tex, uv);
    if (footprint >= 0.87) return linearColor;

    vec2 base = floor(p - 0.5) + 0.5;
    vec2 f = p - base;
    vec2 w0 = -0.5 * f * (1.0 - f) * (1.0 - f);
    vec2 w3 = -0.5 * f * f * (1.0 - f);
    vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f));
    vec2 middle = 1.0 - w0 - w3;
    vec2 a = (base - 1.0) / size;
    vec2 b = (base + w2 / middle) / size;
    vec2 c = (base + 2.0) / size;
    vec4 top = w0.x * textureLod(tex, a, 0.0)
             + middle.x * textureLod(tex, vec2(b.x,a.y), 0.0)
             + w3.x * textureLod(tex, vec2(c.x,a.y), 0.0);
    vec4 mid = w0.x * textureLod(tex, vec2(a.x,b.y), 0.0)
             + middle.x * textureLod(tex, b, 0.0)
             + w3.x * textureLod(tex, vec2(c.x,b.y), 0.0);
    vec4 bot = w0.x * textureLod(tex, vec2(a.x,c.y), 0.0)
             + middle.x * textureLod(tex, vec2(b.x,c.y), 0.0)
             + w3.x * textureLod(tex, c, 0.0);
    vec4 cubic = w0.y * top + middle.y * mid + w3.y * bot;
    // Bound ringing around roof edges, strokes and transparent glyphs.
    vec4 radius = min(vec4(0.085), min(linearColor, 1.0 - linearColor));
    cubic = clamp(cubic, linearColor - radius, linearColor + radius);
    return mix(cubic, linearColor, smoothstep(0.50, 0.87, footprint));
}

void main() {
    float outdoorMode = ubo.viewportAndMode.w;
    float terrainEnabled = ubo.viewportAndMode.z;
    float hasDem = pc.demParams.w;
    float hasImagery = pc.tileParams.w;

    // 1. Continuous DEM normal & valley concavity (skip fragment DEM fetch beyond 95 km where slopes are sub-pixel!)
    float elev = vElevation;
    vec3 surfNormal = normalize(vWorldNormal);
    float valleyAo = 1.0;
    float slopeMag = 0.0;

    if (hasDem > 0.5 && vViewDist < 95000.0) {
        vec2 demUv = pc.demUvRect.xy + vTileUv * pc.demUvRect.zw;
        vec4 demInfo = sampleDemSmooth(demUv, pc.demParams.x);
        // Smoothly interpolate height with vertex elevation to avoid any texel stairstepping
        elev = mix(vElevation, demInfo.x, 0.35);

        // Convert dH/dTexel to dH/dMeter (note: Mercator Y increases South, so North is -dhdy)
        float mpp = max(pc.demParams.y, 0.25);
        float dzEast  = demInfo.y / mpp;
        float dzNorth = -demInfo.z / mpp;
        slopeMag = sqrt(dzEast * dzEast + dzNorth * dzNorth);

        // Subtle procedural micro-rock normal only on steep close cliffs (< 8 km)
        float detailFade = (1.0 - smoothstep(900.0, 8500.0, vViewDist)) * smoothstep(0.32, 0.85, slopeMag);
        if (detailFade > 0.02) {
            vec2 microUv = mix(pc.mercBounds.xy, pc.mercBounds.zw, vTileUv) * 65536.0;
            float n0 = microNoise(microUv);
            float nx = microNoise(microUv + vec2(0.18, 0.0)) - n0;
            float ny = microNoise(microUv + vec2(0.0, 0.18)) - n0;
            dzEast  += nx * 0.38 * detailFade;
            dzNorth += ny * 0.38 * detailFade;
        }

        vec3 east  = normalize(vWorldEast);
        vec3 north = normalize(vWorldNorth);
        vec3 up    = normalize(vWorldNormal);
        surfNormal = normalize(up - dzEast * east - dzNorth * north);

        // Soft valley ambient occlusion from 4-neighbor DEM concavity
        float concavNorm = clamp(demInfo.w / max(mpp * 2.5, 3.0), -0.6, 1.5);
        valleyAo = clamp(1.0 - max(concavNorm, 0.0) * 0.36, 0.64, 1.0);
    }

    // 2. Blend only across the actual seam and during a texture transition.
    vec3 albedo;
    if (outdoorMode > 0.5) {
        albedo = vec3(0.022, 0.028, 0.036);
    } else if (hasImagery > 0.5) {
        vec2 uv0 = pc.imgUvRect.xy + vTileUv * pc.imgUvRect.zw;
        vec2 uvP = pc.parentUvRect.xy + vTileUv * pc.parentUvRect.zw;
        vec4 curTex = sampleRaster(uImageryTex, uv0);
        vec4 parTex = texture(uParentTex, uvP);

        float edgeAlpha = 1.0;
        int fMask = int(pc.demParams.z + 0.5);
        if (fMask > 0) {
            // Exact 8-neighbor 3x3 tensor-product C1 seamless feathering:
            // Bitmask: W=1, N=2, E=4, S=8, NW=16, NE=32, SW=64, SE=128 (1 = neighbor is coarser/missing).
            // Guarantees bit-exact continuity across EVERY shared edge AND every concave L-corner!
            float hasW  = ((fMask &   1) != 0) ? 0.0 : 1.0;
            float hasN  = ((fMask &   2) != 0) ? 0.0 : 1.0;
            float hasE  = ((fMask &   4) != 0) ? 0.0 : 1.0;
            float hasS  = ((fMask &   8) != 0) ? 0.0 : 1.0;
            float hasNW = ((fMask &  16) != 0) ? 0.0 : 1.0;
            float hasNE = ((fMask &  32) != 0) ? 0.0 : 1.0;
            float hasSW = ((fMask &  64) != 0) ? 0.0 : 1.0;
            float hasSE = ((fMask & 128) != 0) ? 0.0 : 1.0;

            float cNW = min(hasW, min(hasN, hasNW));
            float cNE = min(hasE, min(hasN, hasNE));
            float cSW = min(hasW, min(hasS, hasSW));
            float cSE = min(hasE, min(hasS, hasSE));

            // Only an exact, adjacent provider level may be bound here.
            // Keep local detail narrow; diffuse differing captures more gently
            // across the oblique middle distance and toward the horizon.
            float nearBand = min(0.125, 2.0 / float(textureSize(uImageryTex, 0).x));
            float settledBand = mix(nearBand, 0.09, smoothstep(1400.0, 9000.0, vViewDist));
            float band = mix(0.18, settledBand, smootherstep01(pc.tileParams.x));
            float sxW = smootherstep01((band - uv0.x) / band);
            float sxE = smootherstep01((uv0.x - (1.0 - band)) / band);
            float sxC = max(0.0, 1.0 - sxW - sxE);

            float syN = smootherstep01((band - uv0.y) / band);
            float syS = smootherstep01((uv0.y - (1.0 - band)) / band);
            float syC = max(0.0, 1.0 - syN - syS);

            float rowN = sxW * cNW + sxC * hasN + sxE * cNE;
            float rowC = sxW * hasW + sxC * 1.0 + sxE * hasE;
            float rowS = sxW * cSW + sxC * hasS + sxE * cSE;
            edgeAlpha = syN * rowN + syC * rowC + syS * rowS;
        }
        float temporalT = smootherstep01(pc.tileParams.x);
        vec3 srgbCol = mix(parTex.rgb, curTex.rgb, temporalT * edgeAlpha);
        albedo = srgbToLinear(srgbCol);
    } else {
        // Built-in rich alpine slate-teal terrain base
        albedo = srgbToLinear(vec3(0.125, 0.231, 0.247));
    }

    // 3. GPU Elevation Color Overlay (instant LUT, zero CPU bitmap generation!)
    if (ubo.contourParams.z > 0.5 && hasDem > 0.5 && outdoorMode < 0.5) {
        vec3 elevCol = sampleElevationPalette(elev, ubo.visualParams.w);
        albedo = mix(albedo, elevCol, clamp(ubo.contourParams.w, 0.0, 1.0));
    }

    // 4. Real-time Dual-Light 3D Terrain Shading (sculptural relief without darkening flat maps)
    vec3 sunDir  = normalize(ubo.sunDirAndElev.xyz);
    vec3 localUp = normalize(vWorldNormal);

    // Use a balanced cartographic sun vector when real sun is below horizon so daytime browsing stays legible
    float realSunAlt = dot(sunDir, localUp);
    vec3 nwCartoLight = normalize(-0.48 * normalize(vWorldEast) + 0.48 * normalize(vWorldNorth) + 0.73 * localUp);
    vec3 lightDir = normalize(mix(nwCartoLight, sunDir, smoothstep(0.08, 0.38, realSunAlt) * 0.72));

    float ndl = dot(surfNormal, lightDir);
    float flatNdl = dot(localUp, lightDir);
    float reliefDiff = ndl - flatNdl;

    float reliefAmt = (terrainEnabled > 0.5 && hasDem > 0.5) ? ubo.visualParams.x : 0.0;
    // Slight directional warm sun + cool blue sky bounce on shadow slopes!
    float litGain = clamp(1.0 + reliefDiff * (0.72 * reliefAmt), 0.58, 1.28);
    vec3 shadowTint = mix(vec3(0.84, 0.90, 1.06), vec3(1.04, 1.01, 0.96), smoothstep(-0.32, 0.28, reliefDiff));
    vec3 litColor = albedo * litGain * shadowTint * mix(1.0, valleyAo, reliefAmt);

    // Subtle ridge rim sheen on high-slope sunlit crests
    float ridgeSheen = smoothstep(0.45, 1.4, slopeMag) * max(reliefDiff, 0.0) * 0.14 * reliefAmt;
    litColor += vec3(1.0, 0.95, 0.86) * ridgeSheen;

    // The satellite image already contains shadows and highlights. Preserve
    // those details on steep faces instead of applying a second full shadow.
    bool photo = hasImagery > 0.5 && outdoorMode < 0.5;
    float photoWeight = photo ? 1.0 - smoothstep(95000.0, 220000.0, vViewDist) : 0.0;
    litColor = mix(litColor, albedo, 0.60 * photoWeight);

    // 5. Pure GPU Analytical Anti-Aliased Contours (fwidth -> zero CPU lag, razor sharp at any zoom!)
    if ((ubo.contourParams.x > 0.5 || outdoorMode > 0.5) && hasDem > 0.5) {
        float interval = max(ubo.contourParams.y, 10.0);
        float majorInterval = interval * 5.0;
        float df = max(fwidth(elev), 0.001);

        float minorCoord = abs(fract(elev / interval + 0.5) - 0.5) * interval;
        float majorCoord = abs(fract(elev / majorInterval + 0.5) - 0.5) * majorInterval;

        // Crisp 1.0px minor lines and 1.85px major index contours
        float minorLine = 1.0 - smoothstep(df * 0.55, df * 1.45, minorCoord);
        float majorLine = 1.0 - smoothstep(df * 0.95, df * 2.15, majorCoord);

        // Fade contours gently when zoomed far out so distant mountains don't shimmer
        float densityFade = 1.0 - smoothstep(interval * 0.18, interval * 0.85, df);
        minorLine *= densityFade * (outdoorMode > 0.5 ? 0.55 : 0.38);
        majorLine *= densityFade * (outdoorMode > 0.5 ? 0.92 : 0.82);

        vec3 contourRgb;
        if (outdoorMode > 0.5) {
            contourRgb = srgbToLinear(vec3(0.784, 0.914, 0.471)); // #c8e978 outdoor chartreuse
        } else if (ubo.contourParams.z > 0.5) {
            float lum = dot(litColor, vec3(0.2126, 0.7152, 0.0722));
            contourRgb = (lum > 0.24) ? vec3(0.02, 0.02, 0.03) : vec3(0.96, 0.97, 0.99);
        } else {
            contourRgb = mix(vec3(0.86, 0.74, 0.52), vec3(1.0, 0.90, 0.68), majorLine);
        }

        float lineAlpha = max(minorLine, majorLine);
        litColor = mix(litColor, contourRgb, lineAlpha);
    }

    // 6. Physical Aerial Perspective Fog (low-altitude mountain haze + high-altitude spherical Rayleigh limb!)
    float spaceBlend = clamp(ubo.moonDirAndPhase.w, 0.0, 1.0);
    float eyeAlt = max(ubo.eyeEcefHi.w, 100.0);
    if (ubo.visualParams.y > 0.01 && outdoorMode < 0.5) {
        // Real lower-troposphere haze thins out naturally as camera climbs into stratosphere (>25 km)
        float lowAltFogWeight = (1.0 - smoothstep(22000.0, 150000.0, eyeAlt)) * (1.0 - spaceBlend);
        float fogDistScale = max(eyeAlt * 14.5, 24000.0);
        float distFactor = 1.0 - exp(-pow(vViewDist / fogDistScale, 1.55));
        float heightClear = exp(-max(elev, 0.0) / 5400.0);
        float fogAlpha = clamp(distFactor * (0.40 + 0.60 * heightClear) * ubo.visualParams.y * lowAltFogWeight, 0.0, 0.68);

        float dayFactor = smoothstep(-0.08, 0.24, ubo.sunDirAndElev.w);
        float twilight  = exp(-pow((ubo.sunDirAndElev.w - 0.03) / 0.14, 2.0));
        vec3 fogColor = mix(vec3(0.018, 0.032, 0.064), vec3(0.44, 0.64, 0.85), dayFactor);
        fogColor = mix(fogColor, vec3(0.80, 0.44, 0.24), twilight * 0.55);
        litColor = mix(litColor, fogColor, fogAlpha);

        // Spherical Earth grazing-angle Rayleigh scattering along the curved horizon (visible from 25 km to orbit!)
        float highAltWeight = smoothstep(20000.0, 180000.0, eyeAlt);
        if (highAltWeight > 0.01) {
            vec3 eyePos = ubo.eyeEcefHi.xyz + ubo.eyeEcefLo.xyz;
            vec3 surfPos = normalize(vUnitSpherePos) * ubo.eyeEcefLo.w;
            vec3 toEyeDir = normalize(eyePos - surfPos);
            float ndv = clamp(dot(normalize(vUnitSpherePos), toEyeDir), 0.0, 1.0);
            float limbScatter = pow(1.0 - ndv, 3.6) * highAltWeight;
            float limbDay = smoothstep(-0.18, 0.35, dot(normalize(vUnitSpherePos), sunDir));
            vec3 atmoTint = mix(vec3(0.06, 0.16, 0.38), vec3(0.26, 0.58, 0.98), limbDay);
            litColor = mix(litColor, atmoTint, clamp(limbScatter * 0.62, 0.0, 0.62));
        }
    }

    // 7. Orbital Earth Day/Night Terminator + Bundled NASA Black Marble 2016 Glowing City Lights!
    float termStrength = smoothstep(180000.0, 1200000.0, ubo.eyeEcefHi.w);
    if (termStrength > 0.002 && outdoorMode < 0.5) {
        vec3 uPos = normalize(vUnitSpherePos);
        float globeSun = dot(uPos, sunDir);
        float dayMask = smoothstep(-0.18, 0.16, globeSun);
        float nightMask = (1.0 - smoothstep(-0.18, 0.06, globeSun)) * termStrength;
        float duskBand = exp(-pow((globeSun + 0.01) / 0.085, 2.0));

        // Readable deep indigo-navy night hemisphere matching ClearDaySkyLayer
        vec3 nightSide = litColor * vec3(0.14, 0.18, 0.28);
        vec3 termColor = mix(nightSide, litColor, dayMask) + vec3(0.58, 0.25, 0.08) * duskBand * 0.28;

        // Equirectangular sample of NASA Black Marble 2016 city lights
        float lonRad = atan(uPos.y, uPos.x);
        float latRad = asin(clamp(uPos.z, -1.0, 1.0));
        vec2 nightUv = vec2(lonRad / (2.0 * PI) + 0.5, 0.5 - latRad / PI);
        vec3 cityRaw = texture(uNightLightsTex, nightUv).rgb;
        // Boost sparkling warm amber-gold urban clusters in linear HDR space
        vec3 cityGlow = srgbToLinear(cityRaw) * vec3(1.45, 1.12, 0.72) * 1.85;
        termColor += cityGlow * nightMask;

        litColor = mix(litColor, termColor, termStrength * 0.85);
    }

    // 8. Inline Filmic ACES tonemap + 8% natural vibrance + linear-to-sRGB (single-pass direct swapchain!)
    const float a_tm = 2.51, b_tm = 0.03, c_tm = 2.43, d_tm = 0.59, e_tm = 0.14;
    vec3 tx = litColor * 1.04;
    vec3 aces = clamp((tx * (a_tm * tx + b_tm)) / (tx * (c_tm * tx + d_tm) + e_tm), 0.0, 1.0);
    vec3 reinhard = tx / (vec3(1.0) + tx * 0.45);
    vec3 mapped = mix(reinhard, aces, 0.65);
    float lum = dot(mapped, vec3(0.2126, 0.7152, 0.0722));
    mapped = clamp(mix(vec3(lum), mapped, 1.08), 0.0, 1.0);
    // Filmic tone mapping is for the globe and procedural terrain. Near the
    // ground keep the original contrast of encoded photos, roads and labels.
    mapped = mix(mapped, clamp(litColor, 0.0, 1.0), 0.90 * photoWeight);
    vec3 srgb = mix(mapped * 12.92, 1.055 * pow(max(mapped, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), mapped));
    // Android copyPixelsToBuffer supplies premultiplied sRGB to the UNORM
    // label texture. Composite once in display space, after terrain lighting
    // and fog. Treating these filtered glyph edges as straight alpha darkens
    // the outline twice, particularly on small place names.
    if (pc.tileParams.y > 0.01 && outdoorMode < 0.5) {
        vec2 luv = pc.labelUvRect.xy + vTileUv * pc.labelUvRect.zw;
        vec4 lbl = sampleRaster(uLabelTex, luv);
        lbl.rgb = min(lbl.rgb, vec3(lbl.a));
        float opacity = clamp(pc.tileParams.y, 0.0, 1.0);
        srgb = srgb * (1.0 - lbl.a * opacity) + lbl.rgb * opacity;
    }
    outColor = vec4(srgb, 1.0);
}
