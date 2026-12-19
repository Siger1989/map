#version 450

// Screen-space textured billboard anchored to a 3D RTE point (markers, photos, GPS arrow)
layout(location = 0) out vec2 vUv;
layout(location = 1) out vec4 vTint;

layout(set = 0, binding = 0) uniform SceneUBO {
    mat4 viewProjRte;
    mat4 invViewProjRte;
    vec4 eyeEcefHi;
    vec4 eyeEcefLo;
    vec4 sunDirAndElev;
    vec4 moonDirAndPhase;
    vec4 localUpAndTime;
    vec4 viewportAndMode;  // xy = width/height px
    vec4 contourParams;
    vec4 visualParams;
} ubo;

layout(push_constant) uniform BillboardPC {
    vec4 rtePosAndRot;     // xyz = RTE meters, w = rotation radians
    vec4 sizeAndAnchor;    // xy = width/height px, zw = anchor fraction (0.5, 1.0 = bottom-center)
    vec4 tintColor;        // rgba tint
} pc;

const vec2 QUAD_CORNERS[6] = vec2[](
    vec2(0.0, 0.0), vec2(1.0, 0.0), vec2(1.0, 1.0),
    vec2(0.0, 0.0), vec2(1.0, 1.0), vec2(0.0, 1.0)
);

void main() {
    vec2 corner = QUAD_CORNERS[gl_VertexIndex % 6];
    vec4 clip = ubo.viewProjRte * vec4(pc.rtePosAndRot.xyz, 1.0);
    if (clip.w <= 0.0) {
        gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        vUv = corner;
        vTint = vec4(0.0);
        return;
    }

    vec2 vp = max(ubo.viewportAndMode.xy, vec2(1.0));
    vec2 localPx = (corner - pc.sizeAndAnchor.zw) * pc.sizeAndAnchor.xy;

    float c = cos(pc.rtePosAndRot.w);
    float s = sin(pc.rtePosAndRot.w);
    vec2 rotPx = vec2(localPx.x * c - localPx.y * s, localPx.x * s + localPx.y * c);

    vec2 offsetNdc = rotPx * (2.0 / vp);
    vec4 outClip = clip;
    outClip.xy += offsetNdc * clip.w;
    // Place billboards slightly in front so pins are cleanly visible above ground
    outClip.z = min(outClip.z + 0.0003 * outClip.w, outClip.w * 0.9999);

    vUv = corner;
    vTint = pc.tintColor;
    gl_Position = outClip;
}
