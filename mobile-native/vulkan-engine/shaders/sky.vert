#version 450

// Fullscreen triangle for physical sky dome + sun/moon/stars + orbital limb.
layout(location = 0) out vec2 vUv;

void main() {
    vec2 pos = vec2((gl_VertexIndex == 1) ? 3.0 : -1.0,
                    (gl_VertexIndex == 2) ? 3.0 : -1.0);
    vUv = pos * 0.5 + 0.5;
    // Reversed-Z far plane is 0.0; draw sky at very back behind terrain.
    gl_Position = vec4(pos, 0.0, 1.0);
}
