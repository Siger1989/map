// c++ -std=c++17 -Isrc tests/gps_arrow_rotation.cpp src/geo_camera.cpp -o gps-arrow-test
#include "geo_camera.h"

#include <cmath>
#include <cstdio>

using namespace shantu::vk;

constexpr int kWidth = 1256;
constexpr int kHeight = 2760;
constexpr double kGround = 480.0;

static bool matches(double expected, double actual, double tolerance = 0.006) {
    if (std::abs(std::remainder(actual - expected, 360.0)) <= tolerance) return true;
    std::fprintf(stderr, "expected %.5f degrees, got %.5f degrees\n", expected, actual);
    return false;
}

static double arrow(const GeoCamera& camera, double lat, double lon, double bearing) {
    const auto matrices = camera.computeMatrices([](double, double) { return kGround; });
    const Vec3d rte = geodeticToEcef(lat, lon, kGround + 4.0) - matrices.eyeEcef;
    return projectedBearingRotation(matrices, rte, lat, lon, bearing * kDegToRad, kWidth, kHeight) * kRadToDeg;
}

int main() {
    GeoCamera camera;
    camera.setViewport(kWidth, kHeight, 3.0);
    CameraState state{30.67, 104.06, 700.0, 0.0, 0.0, 0.0};
    camera.setState(state);
    bool ok = matches(0, arrow(camera, state.latitude, state.longitude, 0))
        && matches(90, arrow(camera, state.latitude, state.longitude, 90))
        && matches(-90, arrow(camera, state.latitude, state.longitude, 270));

    // Heading-up keeps the arrow up while turning the map. A camera-only turn
    // must also change an unchanged geographic arrow when browsing freely.
    for (const double heading : {45.0, 90.0, 200.0, 359.0}) {
        state.headingDeg = heading;
        camera.setState(state);
        ok = matches(0, arrow(camera, state.latitude, state.longitude, heading)) && ok;
        ok = matches(-heading, arrow(camera, state.latitude, state.longitude, 0)) && ok;
    }

    // Compare the GPU's projection-space angle to two nearby ground projections
    // off the center of a tilted portrait view. Subtracting camera bearing does
    // not reproduce this perspective result.
    state.headingDeg = 25.0;
    state.pitchDeg = 55.0;
    camera.setState(state);
    const auto elevation = [](double, double) { return kGround; };
    const double lat = state.latitude + 0.0005;
    const double lon = state.longitude + 0.0006;
    double x, y, fx, fy;
    const bool visible = camera.project(lat, lon, kGround + 4.0, elevation, x, y)
        && camera.project(lat + 0.000001, lon, kGround + 4.0, elevation, fx, fy);
    if (!visible) return 1;
    ok = matches(std::atan2(fx - x, y - fy) * kRadToDeg, arrow(camera, lat, lon, 0)) && ok;
    return ok ? 0 : 1;
}
