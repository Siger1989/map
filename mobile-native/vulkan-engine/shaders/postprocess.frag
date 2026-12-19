#version 450

layout(location = 0) in vec2 vUv;
layout(location = 0) out vec4 outColor;

layout(set = 0, binding = 0) uniform sampler2D uHdrScene;

layout(push_constant) uniform PostPC {
    vec4 texelAndStrength; // xy = 1/width, 1/height, z = sharpenStrength (0..1), w = exposure
    vec4 preTransformRow0;
    vec4 preTransformRow1;
} pc;

// Subtle balanced Filmic / ACES-inspired tonemap that preserves natural satellite colors without muddying highlights
vec3 tonemapFilmic(vec3 x) {
    // Soft shoulder keeping midtones faithful to original cartography while taming HDR sun/bloom
    const float a = 2.51;
    const float b = 0.03;
    const float c = 2.43;
    const float d = 0.59;
    const float e = 0.14;
    vec3 aces = clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
    // Blend 65% ACES + 35% soft Reinhard so daytime map greens/whites stay crisp and vibrant
    vec3 reinhard = x / (vec3(1.0) + x * 0.45);
    return mix(reinhard, aces, 0.65);
}

vec3 linearToSrgb(vec3 c) {
    vec3 lo = c * 12.92;
    vec3 hi = 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055;
    return mix(lo, hi, step(vec3(0.0031308), c));
}

void main() {
    vec2 ts = pc.texelAndStrength.xy;
    float sharpen = clamp(pc.texelAndStrength.z, 0.0, 1.0);
    float exposure = max(pc.texelAndStrength.w, 0.25);

    vec3 center = texture(uHdrScene, vUv).rgb;

    // AMD FidelityFX CAS-inspired Contrast Adaptive Sharpening in linear space (crisp oblique imagery, zero halos!)
    if (sharpen > 0.01) {
        vec3 n = texture(uHdrScene, vUv + vec2(0.0, -ts.y)).rgb;
        vec3 s = texture(uHdrScene, vUv + vec2(0.0,  ts.y)).rgb;
        vec3 w = texture(uHdrScene, vUv + vec2(-ts.x, 0.0)).rgb;
        vec3 e = texture(uHdrScene, vUv + vec2( ts.x, 0.0)).rgb;

        vec3 minRgb = min(center, min(min(n, s), min(w, e)));
        vec3 maxRgb = max(center, max(max(n, s), max(w, e)));
        vec3 amp = clamp(min(minRgb, 2.0 - maxRgb) / max(maxRgb, vec3(1e-4)), 0.0, 1.0);
        amp = sqrt(amp);
        float peak = mix(-0.08, -0.175, sharpen);
        vec3 weight = amp * peak;
        vec3 sharpened = (center + (n + s + w + e) * weight) / max(vec3(1.0) + 4.0 * weight, vec3(0.25));
        center = max(sharpened, vec3(0.0));
    }

    vec3 mapped = tonemapFilmic(center * exposure);

    // Subtle natural vibrance boost (+8%) for crisp outdoor cartography
    float lum = dot(mapped, vec3(0.2126, 0.7152, 0.0722));
    mapped = mix(vec3(lum), mapped, 1.08);
    mapped = clamp(mapped, 0.0, 1.0);

    outColor = vec4(linearToSrgb(mapped), 1.0);
}
