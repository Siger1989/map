#version 450

layout(location = 0) in vec2 vUv;
layout(location = 0) out vec4 outColor;

layout(set = 0, binding = 0) uniform SceneUBO {
    mat4 viewProjRte;      // View-Projection in Relative-To-Eye (camera at origin)
    mat4 invViewProjRte;   // Inverse of viewProjRte for ray reconstruction
    vec4 eyeEcefHi;        // xyz = double-split high ECEF meters, w = eyeAltitudeMeters
    vec4 eyeEcefLo;        // xyz = double-split low ECEF meters,  w = globeRadiusMeters
    vec4 sunDirAndElev;    // xyz = world unit sun dir, w = local sun elevation sine
    vec4 moonDirAndPhase;  // xyz = world unit moon dir, w = spaceBlend (0..1)
    vec4 localUpAndTime;   // xyz = local zenith unit vector, w = elapsed seconds
    vec4 viewportAndMode;  // xy = width/height px, z = terrainFlags, w = outdoorMode
    vec4 contourParams;    // x = enabled, y = intervalMeters, z = elevColorEnabled, w = elevColorOpacity
    vec4 visualParams;     // x = reliefStrength, y = fogStrength, z = sharpenStrength, w = elevPaletteMode
} ubo;

float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
}

void main() {
    vec2 ndc = vUv * 2.0 - 1.0;
    // Reconstruct world-space ray direction from Reversed-Z invViewProjRte
    vec4 nearClip = ubo.invViewProjRte * vec4(ndc, 1.0, 1.0);
    vec4 farClip  = ubo.invViewProjRte * vec4(ndc, 0.001, 1.0);
    vec3 rayDir = normalize(farClip.xyz / farClip.w - nearClip.xyz / nearClip.w);

    vec3 localUp = normalize(ubo.localUpAndTime.xyz);
    vec3 sunDir  = normalize(ubo.sunDirAndElev.xyz);
    vec3 moonDir = normalize(ubo.moonDirAndPhase.xyz);
    float spaceBlend = clamp(ubo.moonDirAndPhase.w, 0.0, 1.0);
    float outdoorMode = ubo.viewportAndMode.w;

    if (outdoorMode > 0.5) {
        // Outdoor dark contour mode: crisp obsidian twilight backdrop
        float h = clamp(dot(rayDir, localUp) * 0.5 + 0.5, 0.0, 1.0);
        vec3 darkSky = mix(vec3(0.035, 0.045, 0.058), vec3(0.012, 0.016, 0.024), smoothstep(0.35, 0.9, h));
        outColor = vec4(darkSky, 1.0);
        return;
    }

    float viewElev = dot(rayDir, localUp);
    float sunElev  = dot(sunDir, localUp);
    float sunCos   = dot(rayDir, sunDir);
    float moonCos  = dot(rayDir, moonDir);

    // Day / Golden-hour / Night factors synced with ClearDaySkyPalette
    float dayFactor    = smoothstep(-0.08, 0.24, sunElev);
    float twilightPeak = exp(-pow((sunElev - 0.03) / 0.14, 2.0));
    float nightFactor  = 1.0 - smoothstep(-0.18, 0.06, sunElev);

    // Physical-inspired Rayleigh + Mie sky gradient (linear HDR)
    vec3 dayZenith   = vec3(0.055, 0.215, 0.540);
    vec3 dayHorizon  = vec3(0.460, 0.675, 0.875);
    vec3 duskZenith  = vec3(0.045, 0.085, 0.220);
    vec3 duskHorizon = vec3(0.880, 0.410, 0.165);
    vec3 nightZenith = vec3(0.004, 0.008, 0.020);
    vec3 nightHoriz  = vec3(0.014, 0.025, 0.052);

    vec3 zenithCol  = mix(nightZenith, dayZenith, dayFactor);
    zenithCol       = mix(zenithCol, duskZenith, twilightPeak * 0.55);
    vec3 horizonCol = mix(nightHoriz, dayHorizon, dayFactor);
    horizonCol      = mix(horizonCol, duskHorizon, twilightPeak * 0.72);

    // Horizon air-mass falloff
    float horizonT = pow(1.0 - clamp(viewElev, 0.0, 1.0), 3.2);
    vec3 skyCol = mix(zenithCol, horizonCol, horizonT);

    // Directional Mie forward scatter around sun (warm golden/amber glow)
    float miePhase = pow(max(sunCos, 0.0), 8.0) * 0.35 + pow(max(sunCos, 0.0), 64.0) * 0.85;
    vec3 sunScatterCol = mix(vec3(1.25, 0.52, 0.18), vec3(1.15, 0.96, 0.80), smoothstep(0.0, 0.32, sunElev));
    float sunVis = smoothstep(-0.06, 0.05, sunElev);
    skyCol += sunScatterCol * miePhase * (0.28 + 0.65 * twilightPeak) * sunVis;

    // Crisp HDR solar disc + corona
    float sunDisc   = smoothstep(0.99945, 0.99985, sunCos) * 4.5;
    float sunCorona = pow(max(sunCos, 0.0), 280.0) * 1.4;
    skyCol += sunScatterCol * (sunDisc + sunCorona) * mix(sunVis, 1.0, spaceBlend);

    // Phased Moon disc + subtle halo
    float moonVis = max(nightFactor, spaceBlend * 0.9) * smoothstep(-0.04, 0.05, dot(moonDir, localUp) + spaceBlend);
    float moonCosClamped = clamp(moonCos, -1.0, 1.0);
    float moonRadiusCos = 0.99955;
    if (moonCosClamped > moonRadiusCos && moonVis > 0.01) {
        // Compute sphere normal on moon disc for accurate crescent/gibbous phase
        vec3 mRight = normalize(cross(abs(moonDir.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), moonDir));
        vec3 mUp    = cross(moonDir, mRight);
        float angScale = sqrt(max(1.0 - moonRadiusCos * moonRadiusCos, 1e-7));
        vec2 mDisk = vec2(dot(rayDir, mRight), dot(rayDir, mUp)) / angScale;
        float r2 = dot(mDisk, mDisk);
        if (r2 <= 1.0) {
            float mz = sqrt(max(1.0 - r2, 0.0));
            vec3 mNormal = normalize(mDisk.x * mRight + mDisk.y * mUp - mz * moonDir);
            float phaseLit = smoothstep(-0.08, 0.14, dot(mNormal, sunDir));
            float maria = 0.82 + 0.18 * sin(mDisk.x * 7.5 + mDisk.y * 5.2) * cos(mDisk.y * 9.0 - mDisk.x * 4.0);
            vec3 moonSurf = vec3(0.92, 0.94, 0.98) * maria * (0.06 + 0.94 * phaseLit);
            float edgeAA = smoothstep(1.0, 0.88, r2);
            skyCol = mix(skyCol, moonSurf * 1.35, edgeAA * moonVis);
        }
    }
    skyCol += vec3(0.32, 0.42, 0.62) * pow(max(moonCos, 0.0), 180.0) * 0.45 * moonVis;

    // Deep-space transition & crisp multi-scale starfield
    vec3 spaceCol = vec3(0.0025, 0.004, 0.009);
    skyCol = mix(skyCol, spaceCol, spaceBlend);

    float starStrength = max(nightFactor * smoothstep(0.04, 0.35, viewElev), spaceBlend);
    if (starStrength > 0.02) {
        vec3 starCoord = rayDir * 260.0;
        vec3 starCell = floor(starCoord);
        vec3 starFrac = fract(starCoord) - 0.5;
        float h1 = hash31(starCell);
        if (h1 > 0.988) {
            vec3 jitter = vec3(hash31(starCell + 1.7), hash31(starCell + 3.1), hash31(starCell + 7.3)) - 0.5;
            float dist = length(starFrac - jitter * 0.45);
            float pin = smoothstep(0.24, 0.03, dist);
            float mag = smoothstep(0.988, 1.0, h1);
            vec3 starTint = mix(vec3(0.75, 0.87, 1.0), vec3(1.0, 0.92, 0.78), fract(h1 * 97.3));
            skyCol += starTint * (pin * mag * 1.45) * starStrength;
        }
    }

    // Spherical Earth sunlit blue atmospheric rim glow visible from regional high-altitude to orbit
    float limbVis = smoothstep(25000.0, 260000.0, ubo.eyeEcefHi.w);
    if (limbVis > 0.01) {
        vec3 eyePos = ubo.eyeEcefHi.xyz + ubo.eyeEcefLo.xyz;
        float R = ubo.eyeEcefLo.w;
        float b = dot(eyePos, rayDir);
        float closestDistSq = dot(eyePos, eyePos) - b * b;
        if (b < 0.0 && closestDistSq > R * R * 0.985) {
            float altKm = (sqrt(max(closestDistSq, 0.0)) - R) * 0.001;
            float scaleKm = mix(38.0, 78.0, spaceBlend);
            float limbGlow = exp(-max(altKm, 0.0) / scaleKm) * smoothstep(-30.0, 6.0, altKm);
            vec3 closestPt = normalize(eyePos - rayDir * b);
            float limbSun = smoothstep(-0.22, 0.45, dot(closestPt, sunDir));
            skyCol += vec3(0.18, 0.54, 1.05) * limbGlow * (0.16 + 0.84 * limbSun) * limbVis * 1.15;
        }
    }

    // Inline Filmic ACES tonemap + linear-to-sRGB (single-pass direct swapchain, zero HDR offscreen copy!)
    const float a = 2.51, b_tm = 0.03, c_tm = 2.43, d_tm = 0.59, e_tm = 0.14;
    vec3 x = skyCol * 1.04;
    vec3 aces = clamp((x * (a * x + b_tm)) / (x * (c_tm * x + d_tm) + e_tm), 0.0, 1.0);
    vec3 reinhard = x / (vec3(1.0) + x * 0.45);
    vec3 mapped = mix(reinhard, aces, 0.65);
    float lum = dot(mapped, vec3(0.2126, 0.7152, 0.0722));
    mapped = clamp(mix(vec3(lum), mapped, 1.06), 0.0, 1.0);
    vec3 srgb = mix(mapped * 12.92, 1.055 * pow(max(mapped, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), mapped));
    outColor = vec4(srgb, 1.0);
}
