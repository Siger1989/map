#version 450

// Static 65x65 CDLOD grid + 1-ring stitched skirt vertex attributes:
// inGrid.xy in [0, 1] normalized tile coordinates; inGrid.z = 1.0 for skirt vertices else 0.0
layout(location = 0) in vec3 inGrid;

layout(set = 0, binding = 0) uniform SceneUBO {
    mat4 viewProjRte;
    mat4 invViewProjRte;
    vec4 eyeEcefHi;        // xyz = camera ECEF high, w = eyeAltitudeMeters
    vec4 eyeEcefLo;        // xyz = camera ECEF low,  w = globeRadiusMeters
    vec4 sunDirAndElev;    // xyz = sun dir, w = local sun elev sine
    vec4 moonDirAndPhase;  // xyz = moon dir, w = spaceBlend
    vec4 localUpAndTime;   // xyz = zenith, w = elapsed sec
    vec4 viewportAndMode;  // xy = viewport px, z = terrainEnabled, w = outdoorMode
    vec4 contourParams;    // x = contourEnabled, y = intervalMeters, z = elevColorEnabled, w = elevColorOpacity
    vec4 visualParams;     // x = reliefStrength, y = fogStrength, z = sharpenStrength, w = elevPaletteMode
} ubo;

// Set 1: Per-tile textures
// binding 0: primary imagery (RGBA8_UNORM + mipmaps + AF8X)
// binding 1: ancestor fallback imagery (for smooth 180ms cross-fade)
// binding 2: overlay label texture (e.g. Tianditu cia/cva)
// binding 3: DEM R32_SFLOAT texture (NEAREST sampler -> manual Bicubic in shader!)
layout(set = 1, binding = 3) uniform sampler2D uDemTex;

// Push constants for per-tile fast instanced geometry transform (128 bytes max in Vulkan 1.0 guaranteed!)
layout(push_constant) uniform TilePC {
    vec4 mercBounds;    // x=x0, y=y0 (north/top), z=x1, w=y1 (south/bottom) in WebMercator [0,1]
    vec4 imgUvRect;     // xy=offset, zw=scale for primary imagery
    vec4 parentUvRect;  // xy=offset, zw=scale for parent fallback
    vec4 demUvRect;     // xy=offset, zw=scale for DEM texture
    vec4 labelUvRect;   // xy=offset, zw=scale for label overlay
    vec4 tileParams;    // x=fadeAlpha(0..1), y=labelOpacity(0..1), z=skirtDropMeters, w=hasImagery(0/1)
    vec4 demParams;     // x=demTexSize(e.g.256), y=tileMetersPerPixel, z=tileZoom, w=hasDem(0/1)
    vec4 centerRteArc; // xyz relative to eye, w longitude span in radians (0 for globe path)
} pc;

layout(location = 0) out vec2 vTileUv;
layout(location = 1) out vec3 vWorldNormal;
layout(location = 2) out vec3 vWorldEast;
layout(location = 3) out vec3 vWorldNorth;
layout(location = 4) out float vElevation;
layout(location = 5) out float vViewDist;
layout(location = 6) out vec3 vUnitSpherePos;

const float PI = 3.14159265358979323846;
const float WGS84_A = 6378137.0;
const float WGS84_E2 = 0.0066943799901413165;

// Manual bilinear fetch from R32_SFLOAT using texelFetch (100% Mali/Adreno spec guaranteed!)
float sampleDemBilinear(vec2 uv, float texSize) {
    if (pc.demParams.w < 0.5) return 0.0;
    vec2 px = clamp(uv, 0.0, 1.0) * (texSize - 1.0);
    ivec2 p0 = ivec2(floor(px));
    ivec2 p1 = min(p0 + ivec2(1, 1), ivec2(int(texSize) - 1));
    vec2 f = fract(px);
    float h00 = texelFetch(uDemTex, ivec2(p0.x, p0.y), 0).r;
    float h10 = texelFetch(uDemTex, ivec2(p1.x, p0.y), 0).r;
    float h01 = texelFetch(uDemTex, ivec2(p0.x, p1.y), 0).r;
    float h11 = texelFetch(uDemTex, ivec2(p1.x, p1.y), 0).r;
    // Guard NaN/nodata (-32768)
    h00 = (h00 > -12000.0 && h00 < 12000.0) ? h00 : 0.0;
    h10 = (h10 > -12000.0 && h10 < 12000.0) ? h10 : 0.0;
    h01 = (h01 > -12000.0 && h01 < 12000.0) ? h01 : 0.0;
    h11 = (h11 > -12000.0 && h11 < 12000.0) ? h11 : 0.0;
    return mix(mix(h00, h10, f.x), mix(h01, h11, f.x), f.y);
}

void main() {
    vec2 uv = inGrid.xy;
    float isSkirt = inGrid.z;

    bool local = pc.centerRteArc.w > 0.0;
    float sinLat, cosLat, sinLon, cosLon;
    if (local) {
        // In close views the CPU sends the center basis instead of bounds.
        sinLat = pc.mercBounds.x; cosLat = pc.mercBounds.y;
        sinLon = pc.mercBounds.z; cosLon = pc.mercBounds.w;
    } else {
        float mx = mix(pc.mercBounds.x, pc.mercBounds.z, uv.x);
        float my = mix(pc.mercBounds.y, pc.mercBounds.w, uv.y);

        // Web Mercator -> Geodetic Lat/Lon (radians) with watertight North & South Pole caps!
        // Web Mercator stops at +-85.0511 deg; smoothly stretch the outermost 2 rows of polar tiles
        // to exact +-90.0 deg so the Arctic & Antarctic caps seal seamlessly with zero open holes.
        float lon = (mx * 2.0 - 1.0) * PI;
        float mercY = PI * (1.0 - 2.0 * my);
        float lat = atan(sinh(mercY));

        if (pc.mercBounds.y < 1e-5 && uv.y < 0.068) {
            float tPole = smoothstep(0.0, 0.064, uv.y);
            lat = mix(PI * 0.5, lat, tPole);
            if (uv.y < 0.002) isSkirt = 0.0;
        } else if (pc.mercBounds.w > 1.0 - 1e-5 && uv.y > 0.932) {
            float tPole = smoothstep(1.0, 0.936, uv.y);
            lat = mix(-PI * 0.5, lat, tPole);
            if (uv.y > 0.998) isSkirt = 0.0;
        }

        sinLat = sin(lat);
        cosLat = cos(lat);
        sinLon = sin(lon);
        cosLon = cos(lon);
    }

    float elev = 0.0;
    if (ubo.viewportAndMode.z > 0.5 && pc.demParams.w > 0.5) {
        vec2 demUv = pc.demUvRect.xy + uv * pc.demUvRect.zw;
        elev = sampleDemBilinear(demUv, pc.demParams.x);
    }

    float displacedAlt = elev - isSkirt * pc.tileParams.z;

    float d = 1.0 - WGS84_E2 * sinLat * sinLat;
    float N = WGS84_A / sqrt(d);
    vec3 surfNormal = vec3(cosLat * cosLon, cosLat * sinLon, sinLat);
    vec3 worldEast  = vec3(-sinLon, cosLon, 0.0);
    vec3 worldNorth = vec3(-sinLat * cosLon, -sinLat * sinLon, cosLat);
    vec3 rtePos;
    if (local) {
        // Second-order WGS84 expansion about the Mercator tile center.
        // Account for curvature in both axes, including across shared edges.
        vec2 delta = (uv - vec2(0.5)) * pc.centerRteArc.w;
        float dl = delta.x;
        float dp = -delta.y * cosLat * (1.0 + 0.5 * sinLat * delta.y);
        float M = N * (1.0 - WGS84_E2) / d;
        float dM = 3.0 * M * WGS84_E2 * sinLat * cosLat / d;
        float east = (N * cosLat - M * sinLat * dp) * dl;
        float north = M * dp + 0.5 * (dM * dp * dp + N * sinLat * cosLat * dl * dl);
        float up = -0.5 * (M * dp * dp + N * cosLat * cosLat * dl * dl);
        rtePos = pc.centerRteArc.xyz + east * worldEast + north * worldNorth + up * surfNormal;
        surfNormal = normalize(surfNormal + cosLat * dl * worldEast + dp * worldNorth);
        worldEast = normalize(worldEast - dl * vec3(cosLon, sinLon, 0.0));
        worldNorth = cross(surfNormal, worldEast);
        rtePos += displacedAlt * surfNormal;
    } else {
        vec3 posEcef = vec3(
            (N + displacedAlt) * cosLat * cosLon,
            (N + displacedAlt) * cosLat * sinLon,
            (N * (1.0 - WGS84_E2) + displacedAlt) * sinLat
        );
        rtePos = (posEcef - ubo.eyeEcefHi.xyz) - ubo.eyeEcefLo.xyz;
    }

    vTileUv = uv;
    vWorldNormal = surfNormal;
    vWorldEast = worldEast;
    vWorldNorth = worldNorth;
    vElevation = elev;
    vViewDist = length(rtePos);
    vUnitSpherePos = surfNormal;

    gl_Position = ubo.viewProjRte * vec4(rtePos, 1.0);
}
