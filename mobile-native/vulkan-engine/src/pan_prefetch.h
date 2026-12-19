#pragma once

#include <algorithm>
#include <cmath>

namespace shantu::vk {

// Predict only short, continuous camera pans. Big jumps, flight animation,
// zoom gestures and idle frames are handled by the normal visible-tile path.
inline double panPrefetchHorizon(double movedMeters, double frameSeconds, double rangeRatio = 1.0) {
    if (!std::isfinite(rangeRatio) || std::abs(rangeRatio - 1.0) > 0.005 ||
        !std::isfinite(movedMeters) || !std::isfinite(frameSeconds) ||
        movedMeters < 1.0 || movedMeters > 120.0 ||
        frameSeconds < 0.008 || frameSeconds > 0.12) return 0.0;
    const double speed = movedMeters / frameSeconds;
    if (speed < 12.0 || speed > 2200.0) return 0.0;
    return std::min(0.18, 120.0 / speed);
}

} // namespace shantu::vk
