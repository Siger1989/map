#version 450

// Screen-space miter-extruded 3D glowing polyline vertex
// inPosA: current vertex ECEF offset (RTE computed via double-split or world pos relative to tile/eye)
// Actually we upload RTE-ready ECEF coords (double-subtracted on CPU per frame/segment!)
// inPos: xyz = RTE meters, inNormalDir: xy = screen extrusion normal dir or tangent, z = side (-1/+1), w = widthPx
layout(location = 0) in vec3 inPos;
layout(location = 1) in vec3 inNextPos;
layout(location = 2) in vec4 inColor;
layout(location = 3) in vec2 inSideWidth; // x = side (-1..+1), y = halfWidthPx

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

layout(location = 0) out vec4 vColor;
layout(location = 1) out float vCross;

void main() {
    vec4 clipA = ubo.viewProjRte * vec4(inPos, 1.0);
    vec4 clipB = ubo.viewProjRte * vec4(inNextPos, 1.0);

    // Safe near-plane guard: prevent behind-camera endpoint from flipping NDC direction
    if (clipA.w <= 0.05 && clipB.w <= 0.05) {
        gl_Position = vec4(0.0, 0.0, 0.0, 0.0);
        vColor = vec4(0.0);
        vCross = 0.0;
        return;
    }
    if (clipA.w <= 0.05) {
        float t = (0.05 - clipA.w) / max(clipB.w - clipA.w, 1e-5);
        clipA = mix(clipA, clipB, clamp(t, 0.0, 1.0));
    }
    if (clipB.w <= 0.05) {
        float t = (0.05 - clipB.w) / max(clipA.w - clipB.w, 1e-5);
        clipB = mix(clipA, clipB, clamp(t, 0.0, 1.0));
    }

    vec2 vp = max(ubo.viewportAndMode.xy, vec2(1.0));
    vec2 ndcA = clipA.xy / max(clipA.w, 1e-5);
    vec2 ndcB = clipB.xy / max(clipB.w, 1e-5);
    vec2 dirPx = (ndcB - ndcA) * vp * 0.5;
    float len = length(dirPx);
    vec2 perpPx = (len > 1e-4) ? vec2(-dirPx.y / len, dirPx.x / len) : vec2(0.0, 1.0);

    vec2 offsetNdc = perpPx * (inSideWidth.x * inSideWidth.y) * (2.0 / vp);
    vec4 outClip = clipA;
    outClip.xy += offsetNdc * clipA.w;
    // Strong Reversed-Z positive depth bias so terrain-draped routes stay crisp above alpine ridges
    outClip.z += 0.00095 * outClip.w;

    vColor = inColor;
    vCross = inSideWidth.x;
    gl_Position = outClip;
}
