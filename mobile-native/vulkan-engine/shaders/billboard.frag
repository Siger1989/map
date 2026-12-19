#version 450

layout(location = 0) in vec2 vUv;
layout(location = 1) in vec4 vTint;

layout(location = 0) out vec4 outColor;

layout(set = 1, binding = 0) uniform sampler2D uSpriteTex;

void main() {
    vec4 tex = texture(uSpriteTex, vUv);
    vec4 col = tex * vTint;
    if (col.a < 0.01) discard;
    // Convert sRGB sprite texture into linear HDR space so ACES postprocess preserves exact UI badge look
    vec3 lin = pow(max(col.rgb, vec3(0.0)), vec3(2.2));
    outColor = vec4(lin, col.a);
}
