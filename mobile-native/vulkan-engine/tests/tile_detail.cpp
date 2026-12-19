// Standalone C++17 regression test, run from vulkan-engine/:
// c++ -std=c++17 -Isrc tests/tile_detail.cpp src/tile_system.cpp src/geo_camera.cpp -o tile-detail
#include "tile_system.h"
#include <algorithm>
#include <cmath>
#include <cstdio>

using namespace shantu::vk;

static const VisibleTile* at(const std::vector<VisibleTile>& leaves, double lat, double lon) {
    const double x = lonToMercX(wrapLon(lon)), y = latToMercY(lat);
    for (const auto& t : leaves)
        if (x >= t.mercX0 && x < t.mercX1 && y >= t.mercY0 && y < t.mercY1) return &t;
    return nullptr;
}

static bool check(int w, int h, double pitch, double range, int maxZoom, double height) {
    CameraState state;
    state.latitude = 30.67;
    state.longitude = 104.06;
    state.rangeMeters = range;
    state.pitchDeg = pitch;
    state.headingDeg = 31;
    GeoCamera camera;
    camera.setState(state);
    auto elevation = [height](double, double) { return height; };
    TileSystem tiles;
    tiles.setLimits(maxZoom, 12, true, true, height > 0);
    if (height > 0) tiles.putCpuDemTile({0,0,0}, 2, std::vector<float>(4, float(height)), 1);
    std::vector<VisibleTile> reference;
    for (double density : {1.0, 3.5}) {
        camera.setViewport(w, h, density);
        const auto v = tiles.selectVisibleTiles(camera.computeMatrices(elevation), w, h, density, 1.08);
        if (v.empty() || v.size() > 140) return false;
        for (const auto& t : v) {
            const int shift = t.key.z - t.labelKey.z;
            if (t.key.z > maxZoom || t.labelKey.z < 1 || shift < 0 ||
                t.labelKey.x != (t.key.x >> shift) || t.labelKey.y != (t.key.y >> shift))
                return false;
        }
        const auto* focalTile = at(v, state.latitude, state.longitude);
        if (!focalTile) return false;
        // Request ordering must privilege the tile containing the actual
        // look-at point, even if that tile's own geographic center is offset.
        for (const auto& tile : v) {
            if (tile.key == focalTile->key) continue;
            if (tile.screenPriority < focalTile->screenPriority) {
                std::printf("Focal tile not first priority ");
                return false;
            }
        }
        if (density > 3.0 && pitch == 0 && range == 8000 && maxZoom == 18 &&
            focalTile->labelKey.z >= focalTile->key.z) return false;
        if (reference.empty()) reference = v;
        else if (v.size() != reference.size() ||
                 !std::equal(v.begin(), v.end(), reference.begin(),
                    [](const auto& a, const auto& b) { return a.key == b.key; })) return false;
    }
    const auto* center = at(reference, state.latitude, state.longitude);
    if (!center) return false;
    const double focal = h / (2.0 * std::tan(22.5 * kDegToRad));
    const double screenPx = center->metersPerPixel * 256.0 * focal / range;
    if (center->key.z < maxZoom && screenPx > 172.5) {
        std::printf("Center z=%d projected=%.1f ", center->key.z, screenPx);
        return false;
    }
    // Test frustum coverage, including tiles straddling the camera plane.
    for (int iy = 0; iy < 9; ++iy) for (int ix = 0; ix < 13; ++ix) {
        double lat, lon, alt;
        if (camera.unproject(w*(ix+.5)/13, h*(iy+.5)/9, elevation, lat, lon, alt) &&
            !at(reference, lat, lon)) {
            std::printf("Hole at %d,%d ", ix, iy);
            return false;
        }
    }
    return true;
}

int main() {
    int count = 0, failures = 0;
    for (int w : {1080, 2760}) for (double pitch : {0., 35., 58., 78.})
        for (double range : {800., 1800., 3000., 8000., 55000.})
            for (int zoom : {14, 18}) for (double height : {0., 4500.}) {
                if (!check(w, w == 1080 ? 2400 : 1181, pitch, range, zoom, height)) {
                    std::printf("w=%d pitch=%.0f range=%.0f cap=%d elevation=%.0f\n",
                        w,pitch,range,zoom,height);
                    ++failures;
                }
                ++count;
            }
    std::printf("%d cases, %d failures\n", count, failures);
    return failures ? 1 : 0;
}
