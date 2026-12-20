#pragma once

#include <algorithm>
#include <cmath>

namespace shantu::vk {

struct MarkerMotionFrame {
    float liftCssPx = 0.f;
    float scale = 1.f;
    float sonarWidthScale = 1.f;
    float sonarAlpha = 0.f;
    bool active = false;
};

inline MarkerMotionFrame markerMotionFrame(float signedCssScale, double elapsedMs, bool sonar) {
    MarkerMotionFrame out;
    if (signedCssScale == 0.f) return out;
    const float cssScale = std::abs(signedCssScale);
    out.active = signedCssScale > 0.f;
    if (!out.active) {
        out.liftCssPx = 4.f * cssScale;
        out.scale = 1.03f;
        out.sonarWidthScale = 1.f;
        out.sonarAlpha = 0.65f;
        return out;
    }
    const double elapsed = std::max(0.0, elapsedMs);
    if (elapsed < 360.0) {
        const double t = elapsed / 360.0;
        double lift, scale;
        if (t <= .55) {
            const double u = t / .55;
            const double e = 1.0 - std::pow(1.0 - u, 3.0);
            lift = -3.0 + 9.0 * e;
            scale = .92 + .14 * e;
        } else {
            const double u = (t - .55) / .45;
            const double e = u * u * (3.0 - 2.0 * u);
            lift = 6.0 - 2.0 * e;
            scale = 1.06 - .03 * e;
        }
        out.liftCssPx = static_cast<float>(lift * cssScale);
        out.scale = static_cast<float>(scale);
    } else {
        const double phase = std::fmod(elapsed - 360.0, 2400.0) / 2400.0 * 6.283185307179586;
        const double wave = .5 - .5 * std::cos(phase);
        out.liftCssPx = static_cast<float>((4.0 + 2.5 * wave) * cssScale);
        out.scale = static_cast<float>(1.03 + .01 * wave);
    }
    if (sonar) {
        const double p = std::fmod(elapsed, 1500.0) / 1500.0;
        const double ease = 1.0 - std::pow(1.0 - p, 2.2);
        out.sonarWidthScale = static_cast<float>(.65 + 1.45 * ease);
        out.sonarAlpha = static_cast<float>(std::clamp(.90 * (1.0 - ease), 0.0, 1.0));
    }
    return out;
}

} // namespace shantu::vk
