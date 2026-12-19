#pragma once

#include <algorithm>
#include <cmath>

namespace shantu::vk {

// One clock for each short batch of uploads. Newly arriving neighbors can join
// without delaying an earlier batch. No dependency on the last missing tile.
inline float tileReveal(double now, double uploaded, int levelGap) {
    if (levelGap <= 0 || now - uploaded >= 0.36) return 1.0f;
    // Replace a distant overview immediately; never hold the first preview
    // behind an almost uniform globe texture just to align it with detail.
    if (levelGap >= 4)
        return static_cast<float>(std::clamp((now - uploaded) / 0.11, 0.0, 1.0));
    constexpr double interval = 0.080;
    const double start = std::ceil(uploaded / interval) * interval;
    const double duration = levelGap == 1 ? 0.20 : 0.27;
    return static_cast<float>(std::clamp((now - start) / duration, 0.0, 1.0));
}

} // namespace shantu::vk
