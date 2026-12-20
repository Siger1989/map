#version 450

layout(location = 0) in vec4 vColor;
layout(location = 1) in float vCross;

layout(location = 0) out vec4 outColor;

void main() {
    // Continuous exponential radial-glow ribbon synced with Shantu's Neo glow line aesthetic
    float d = clamp(abs(vCross), 0.0, 1.0);
    float outerBloom = exp(-d * d * 4.2) * (1.0 - smoothstep(0.68, 1.0, d));
    float innerBody  = exp(-d * d * 15.0);
    float hotCore    = 1.0 - smoothstep(0.04, 0.24, d);

    vec3 baseLin = pow(max(vColor.rgb, vec3(0.0)), vec3(2.2));
    vec3 coreLin = mix(baseLin, vec3(1.18, 1.15, 0.98), 0.80);
    vec3 finalRgb = mix(baseLin, coreLin, clamp(innerBody * 0.45 + hotCore * 0.78, 0.0, 1.0));
    float alpha = clamp(vColor.a * clamp(outerBloom * 0.62 + innerBody * 0.68 + hotCore * 0.62, 0.0, 1.0), 0.0, 1.0);
    if (alpha < 0.004) discard;
    outColor = vec4(finalRgb, alpha);
}
