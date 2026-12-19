#version 450

// Fullscreen triangle for HDR -> ACES Filmic -> CAS Sharpen -> Swapchain present
layout(location = 0) out vec2 vUv;

layout(push_constant) uniform PostPC {
    vec4 texelAndStrength; // xy = 1/width, 1/height, z = sharpenStrength, w = exposure
    vec4 preTransformRow0; // xy = row0 of 2x2 Android Surface preTransform rotation
    vec4 preTransformRow1; // xy = row1 of 2x2 Android Surface preTransform rotation
} pc;

void main() {
    vec2 pos = vec2((gl_VertexIndex == 1) ? 3.0 : -1.0,
                    (gl_VertexIndex == 2) ? 3.0 : -1.0);
    vUv = pos * 0.5 + 0.5;
    // Apply Android swapchain preTransform rotation in NDC space if needed
    vec2 rotPos = vec2(
        dot(pc.preTransformRow0.xy, pos),
        dot(pc.preTransformRow1.xy, pos)
    );
    gl_Position = vec4(rotPos, 0.0, 1.0);
}
