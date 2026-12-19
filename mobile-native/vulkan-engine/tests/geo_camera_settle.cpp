// Standalone C++17 regression test. Build from vulkan-engine/ with
// c++ -std=c++17 -Isrc tests/geo_camera_settle.cpp src/geo_camera.cpp -o camera-test
#include "geo_camera.h"

#include <cmath>
#include <cstdio>

using namespace shantu::vk;

static bool testFling(int fps, double latitude, double range, double heightChange) {
    GeoCamera camera;
    camera.setViewport(2760, 1181, 3.0);
    CameraState state;
    state.latitude = latitude;
    state.rangeMeters = range;
    camera.setState(state);
    double ground = 1000.0;
    const auto elevation = [&](double, double) { return ground; };
    const double dt = 1.0 / fps;
    camera.updateSmoothedElevation(dt, elevation);
    camera.onTouchDown(1, 50, 300, 0, 0, elevation);
    ground += heightChange;
    for (int i = 1; i <= 10; ++i) {
        camera.onTouchMove(1, 50 + 1800.0 * i / fps, 300, 0, 0, dt, elevation);
        if (camera.updateSmoothedElevation(dt, elevation)) return false;
        const auto held = camera.state();
        const auto target = camera.computeMatrices(elevation).lookAtEcef;
        if (length(target - geodeticToEcef(held.latitude, held.longitude, 1000.0)) > 1e-5) return false;
    }
    camera.onTouchUp(0);
    double previousError = std::abs(heightChange);
    int ninetyPercentFrame = 0;
    for (int frame = 1; frame <= 3 * fps; ++frame) {
        camera.tick(dt);
        camera.updateSmoothedElevation(dt, elevation);
        const auto current = camera.state();
        const auto target = camera.computeMatrices(elevation).lookAtEcef;
        const double error = length(target - geodeticToEcef(current.latitude, current.longitude, ground));
        if (!std::isfinite(error) || error > previousError + 1e-5) return false;
        // A moderate terrain step must not keep shifting the view a second after release.
        if (range == 3000.0 && frame == fps && error > 1.0) return false;
        if (ninetyPercentFrame == 0 && error <= std::abs(heightChange) * 0.1) ninetyPercentFrame = frame;
        previousError = error;
    }
    if (range == 3000.0 && std::abs(heightChange) >= 50.0 &&
        (ninetyPercentFrame == 0 || static_cast<double>(ninetyPercentFrame) / fps > 0.596 + 1.0 / fps)) return false;
    return previousError <= 0.35;
}

// Measure coast independently of height changes and the sampling frame rate.
// At latitude zero, a 10 px move per input sample is below the speed clamp.
static bool testCoast(int fps, int direction) {
    GeoCamera c;
    CameraState state;
    state.latitude = 0;
    state.longitude = direction > 0 ? -179.999 : 179.999;
    state.rangeMeters = 3000;
    c.setState(state);
    c.setViewport(2760, 1181, 3);
    const auto flat = [](double, double) { return 0.0; };
    c.onTouchDown(1, 500, 300, 0, 0, flat);
    for (int i = 1; i <= 10; ++i)
        c.onTouchMove(1, 500 + direction * 10 * i, 300, 0, 0, 1.0/60, flat);
    const auto start = c.state();
    c.onTouchUp(0);
    const double releasePxPerSec = 600.0 * (1.0 - std::pow(0.55, 10));
    const double oldDistance = releasePxPerSec / (60.0 * (1.0 - std::exp(-8.5/60.0)));
    const double mpp = 2.0 * state.rangeMeters * std::tan(22.5 * kDegToRad) / 1181;
    double distance = 0.0, lastStep = 1e6;
    for (int i = 0; i < fps; ++i) {
        c.tick(1.0 / fps);
        const double next = -direction * wrapLon(c.state().longitude - start.longitude) * kDegToRad * kWgs84A / mpp;
        const double step = next - distance;
        if (step < -1e-5 || step > lastStep + 1e-5) return false;
        lastStep = step;
        distance = next;
    }
    return std::abs(distance - oldDistance) < 0.01 && !c.tick(1.0 / fps);
}

// A two-finger gesture must cancel an active fling. Rotating around the
// center or changing pitch must not move the geographic target or zoom.
static bool testOrbit(int fps, int sign, bool tilt) {
    GeoCamera c;
    CameraState initial;
    initial.latitude = 30;
    initial.longitude = 103;
    initial.pitchDeg = 43;
    initial.headingDeg = 353;
    initial.rangeMeters = 3000;
    c.setState(initial);
    c.setViewport(2760, 1180, 3);
    const auto flat = [](double, double) { return 0.0; };
    c.onTouchDown(1, 1300, 590, 0, 0, flat);
    c.onTouchMove(1, 1310, 590, 0, 0, 1.0/60, flat);
    c.onTouchUp(0);
    if (!c.tick(1.0/fps)) return false;
    const auto start = c.state();
    c.onTouchDown(2, 1030, 590, 1730, 590, flat);
    for (int i = 1; i <= fps; ++i) {
        const double t = sign * double(i) / fps;
        const double a = tilt ? 0.0 : 55.0 * kDegToRad * t;
        const float dx = float(350 * std::cos(a)), dy = float(350 * std::sin(a));
        const float y = tilt ? float(590 - 145 * t) : 590.f;
        c.onTouchMove(2, 1380-dx, y-dy, 1380+dx, y+dy, 1.0/fps, flat);
        const auto cur = c.state();
        if (std::abs(cur.latitude - start.latitude) > 1e-7 ||
            std::abs(cur.longitude - start.longitude) > 1e-7 ||
            std::abs(cur.rangeMeters - start.rangeMeters) > 0.02) return false;
    }
    c.onTouchUp(0);
    if (c.tick(1.0/fps)) return false;
    const double pitch = sign * (c.state().pitchDeg - start.pitchDeg);
    const double angle = sign * wrapLon(start.headingDeg - c.state().headingDeg);
    return tilt ? (pitch > 13 && pitch < 19 && std::abs(angle) < 1e-5)
                : (angle > 47 && angle < 55.1 && std::abs(pitch) < 1e-5);
}

int main() {
    int count = 0;
    for (int fps : {30, 60, 120}) {
        if (!testCoast(fps, 1) || !testCoast(fps, -1)) {
            std::fprintf(stderr, "Coast distance mismatch at %d fps\n", fps);
            return 1;
        }
        count += 2;
        for (int sign : {-1, 1}) {
            for (bool tilt : {false, true}) {
                if (!testOrbit(fps, sign, tilt)) {
                    std::fprintf(stderr, "Orbit failed at %d fps, sign=%d tilt=%d\n", fps, sign, tilt);
                    return 1;
                }
                ++count;
            }
        }
        for (double latitude : {0.0, 30.0, 75.0}) {
            for (double range : {500.0, 3000.0, 100000.0}) {
                for (double delta : {-300.0, 50.0, 500.0}) {
                    if (!testFling(fps, latitude, range, delta)) {
                        std::fprintf(stderr, "Failed fps=%d lat=%g range=%g delta=%g\n", fps, latitude, range, delta);
                        return 1;
                    }
                    ++count;
                }
            }
        }
    }
    std::printf("PASS %d camera cases\n", count);
}
