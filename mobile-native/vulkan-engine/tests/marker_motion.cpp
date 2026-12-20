#include "../src/marker_motion.h"
#include <cassert>
#include <cmath>

using shantu::vk::markerMotionFrame;

int main() {
    auto start = markerMotionFrame(2.f, 0.0, false);
    assert(start.active && std::abs(start.liftCssPx + 6.f) < .01f);
    auto bounce = markerMotionFrame(1.f, 198.0, false);
    assert(bounce.liftCssPx > 5.f && bounce.liftCssPx <= 6.f);
    auto hover = markerMotionFrame(1.f, 1560.0, false);
    assert(hover.liftCssPx >= 4.f && hover.liftCssPx <= 6.5f);
    auto sonar = markerMotionFrame(1.f, 750.0, true);
    assert(sonar.sonarWidthScale > 1.f && sonar.sonarAlpha < .5f);
    auto stopped = markerMotionFrame(-1.f, 0.0, true);
    assert(!stopped.active && stopped.liftCssPx == 4.f && stopped.sonarAlpha == .65f);
    auto ordinary = markerMotionFrame(0.f, 200.0, true);
    assert(!ordinary.active && ordinary.sonarAlpha == 0.f);
}
