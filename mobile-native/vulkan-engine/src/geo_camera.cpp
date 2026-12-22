#include "geo_camera.h"
#include <algorithm>
#include <cmath>

namespace shantu::vk {

namespace {
// Integrate a quadratic velocity curve exactly. Its initial speed and total
// travel match the previous 60 Hz exponential integrator, without accumulating
// a different distance at 30 or 120 Hz. Velocity and acceleration end at zero.
const double kTravelSeconds = (1.0 / 60.0) / -std::expm1(-8.5 / 60.0);
const double kCoastSeconds = 3.0 * kTravelSeconds;
}

void GeoCamera::setViewport(int widthPx, int heightPx, double density) {
    widthPx_ = std::max(1, widthPx);
    heightPx_ = std::max(1, heightPx);
    density_ = (density > 0.25 && density < 8.0) ? density : 3.0;
}

void GeoCamera::setState(const CameraState& s) {
    double prevLat = state_.latitude;
    double prevLon = state_.longitude;
    state_.latitude = std::clamp(s.latitude, -89.5, 89.5);
    state_.longitude = wrapLon(s.longitude);
    state_.rangeMeters = std::clamp(s.rangeMeters, 25.0, 32000000.0);
    state_.headingDeg = wrapHeading(s.headingDeg);
    state_.pitchDeg = std::clamp(s.pitchDeg, 0.0, 82.0);
    state_.rollDeg = s.rollDeg;
    velLatDeg_ = 0.0;
    velLonDeg_ = 0.0;
    // Only reset smoothed elevation when teleporting far away (search/favorite/city jump)
    if (std::abs(state_.latitude - prevLat) > 0.08 || std::abs(state_.longitude - prevLon) > 0.08) {
        hasSmoothedElev_ = false;
    }
}

bool GeoCamera::updateSmoothedElevation(double dtSeconds, const ElevationQueryFn& elevFn) {
    if (!elevFn) return false;
    // Once the finger is up, sample the fling's landing point. This
    // lets the anchor height start easing immediately without following ridges
    // under the moving camera or changing the fling's travel distance.
    double targetLat = state_.latitude;
    double targetLon = state_.longitude;
    if (!dragging_ && dtSeconds > 0.0) {
        targetLat = std::clamp(targetLat + velLatDeg_ * coastRemaining_ / 3.0, -89.5, 89.5);
        targetLon = wrapLon(targetLon + velLonDeg_ * coastRemaining_ / 3.0);
    }
    double rawElev = elevFn(targetLat, targetLon);
    if (!std::isfinite(rawElev)) rawElev = 0.0;
    if (!hasSmoothedElev_) {
        smoothedTargetElev_ = rawElev;
        hasSmoothedElev_ = true;
        return false;
    }
    // Freeze height while the finger is down; after release ease to predicted
    // landing terrain while the unchanged horizontal fling continues.
    if (dragging_) return false;
    double diff = rawElev - smoothedTargetElev_;
    if (std::abs(diff) < 0.35) {
        smoothedTargetElev_ = rawElev;
        return false;
    }
    double safeDt = std::clamp(dtSeconds, 0.004, 0.05);
    // A pixel-relative deadband avoids visible low-speed jumps while allowing
    // the main correction to settle concurrently with the fling.
    const double viewHeightM = std::max(1.0, 2.0 * state_.rangeMeters * std::tan(fovYDeg_ * 0.5 * kDegToRad));
    const double remainingPx = std::abs(diff) / viewHeightM * static_cast<double>(heightPx_);
    if (remainingPx < 0.25) {
        smoothedTargetElev_ = rawElev;
        return false;
    }
    // Ease large height steps gently; converge faster as the error shrinks.
    const double rate = std::clamp(2.5 * state_.rangeMeters / std::abs(diff), 5.0, 19.0);
    double alpha = 1.0 - std::exp(-rate * safeDt);
    smoothedTargetElev_ += diff * alpha;
    return true;
}

double GeoCamera::rangeToZoom(double rangeMeters, double latDeg) const {
    if (!std::isfinite(rangeMeters) || rangeMeters <= 0.0) return 1.0;
    double heightCss = std::max(1.0, static_cast<double>(heightPx_) / density_);
    double numerator = kWorldCircumference * std::cos(latDeg * kDegToRad) * heightCss;
    double denom = 512.0 * rangeMeters * 2.0 * std::tan(fovYDeg_ * 0.5 * kDegToRad);
    double z = std::log(std::max(numerator / std::max(denom, 1e-6), 1e-6)) / std::log(2.0);
    return std::clamp(z, 0.0, 22.0);
}

double GeoCamera::zoomToRange(double zoom, double latDeg) const {
    double heightCss = std::max(1.0, static_cast<double>(heightPx_) / density_);
    double span = kWorldCircumference * std::cos(latDeg * kDegToRad) * heightCss / (512.0 * std::pow(2.0, std::clamp(zoom, 0.0, 22.0)));
    return std::clamp(span / (2.0 * std::tan(fovYDeg_ * 0.5 * kDegToRad)), 25.0, 32000000.0);
}

double GeoCamera::currentZoom() const {
    return rangeToZoom(state_.rangeMeters, state_.latitude);
}

void GeoCamera::zoomBy(double deltaZoom) {
    velLatDeg_ = 0.0;
    velLonDeg_ = 0.0;
    double factor = std::pow(2.0, -deltaZoom);
    state_.rangeMeters = std::clamp(state_.rangeMeters * factor, 25.0, 32000000.0);
}

void GeoCamera::resetNorth() {
    state_.headingDeg = 0.0;
}

void GeoCamera::cancelGestures() {
    dragging_ = false;
    lastPointerCount_ = 0;
    velLatDeg_ = 0.0;
    velLonDeg_ = 0.0;
}

bool GeoCamera::tick(double dtSeconds) {
    if (dragging_ || dtSeconds <= 0.0) return false;
    if (coastRemaining_ <= 0.0 || (velLatDeg_ == 0.0 && velLonDeg_ == 0.0)) return false;
    const double next = std::max(0.0, coastRemaining_ - std::min(dtSeconds, 0.05));
    const double ratio = next / coastRemaining_;
    const double scale = ratio * ratio;
    const double integral = (coastRemaining_ - next * scale) / 3.0;
    state_.latitude = std::clamp(state_.latitude + velLatDeg_ * integral, -89.5, 89.5);
    state_.longitude = wrapLon(state_.longitude + velLonDeg_ * integral);
    velLatDeg_ *= scale;
    velLonDeg_ *= scale;
    coastRemaining_ = next;
    return true;
}

void GeoCamera::onTouchDown(int pointerCount, float x0, float y0, float x1, float y1, const ElevationQueryFn&) {
    dragging_ = true;
    coastRemaining_ = 0.0;
    velLatDeg_ = 0.0;
    velLonDeg_ = 0.0;
    lastPointerCount_ = pointerCount;
    twoFingerMode_ = TwoFingerMode::Undecided;
    rotationUnlocked_ = false;
    lastX0_ = x0; lastY0_ = y0;
    lastX1_ = x1; lastY1_ = y1;
    if (pointerCount >= 2) {
        startY0_ = y0;
        startY1_ = y1;
        lastMidX_ = startMidX_ = 0.5f * (x0 + x1);
        lastMidY_ = startMidY_ = 0.5f * (y0 + y1);
        lastSpan_ = startSpan_ = std::max(1.0f, std::hypot(x1 - x0, y1 - y0));
        lastAngle_ = startAngle_ = std::atan2(y1 - y0, x1 - x0);
    }
}

void GeoCamera::onTouchMove(int pointerCount, float x0, float y0, float x1, float y1, double dtSeconds, const ElevationQueryFn& elevFn) {
    if (!dragging_) {
        onTouchDown(pointerCount, x0, y0, x1, y1, elevFn);
        return;
    }
    if (pointerCount != lastPointerCount_) {
        onTouchDown(pointerCount, x0, y0, x1, y1, elevFn);
        return;
    }
    double safeDt = std::clamp(dtSeconds, 0.004, 0.06);

    if (pointerCount == 1) {
        // Rock-steady tangent-plane geodesic pan (immune to jagged DEM-cliff ray jumps when tilted!)
        // Scales oblique forward motion smoothly by 1/cos(pitch) capped at 2.35x so dragging at ANY
        // 3D pitch angle (0..82 deg) feels glued to your finger with zero drifting or wild flying.
        double dx = static_cast<double>(x0 - lastX0_);
        double dy = static_cast<double>(y0 - lastY0_);
        double metersPerPx = (2.0 * state_.rangeMeters * std::tan(fovYDeg_ * 0.5 * kDegToRad)) /
                             static_cast<double>(std::max(1, heightPx_));
        double pitchBoost = 1.0 / std::max(std::cos(state_.pitchDeg * kDegToRad), 0.425);
        double rightM = -dx * metersPerPx;
        double fwdM   =  dy * metersPerPx * pitchBoost;

        double hRad = state_.headingDeg * kDegToRad;
        // heading 0 = North, 90 = East -> right = (cosH East, -sinH North), fwd = (sinH East, cosH North)
        double eastM  = rightM * std::cos(hRad) + fwdM * std::sin(hRad);
        double northM = -rightM * std::sin(hRad) + fwdM * std::cos(hRad);

        double cosLat = std::max(std::cos(state_.latitude * kDegToRad), 0.08);
        double dLat = (northM / kWgs84A) * kRadToDeg;
        double dLon = (eastM / (kWgs84A * cosLat)) * kRadToDeg;

        // Clamp single-frame step to prevent multi-touch transition spikes
        double maxStepDeg = std::clamp((metersPerPx * 400.0 / kWgs84A) * kRadToDeg, 0.002, 22.0);
        dLat = std::clamp(dLat, -maxStepDeg, maxStepDeg);
        dLon = std::clamp(dLon, -maxStepDeg * 1.5, maxStepDeg * 1.5);

        state_.latitude = std::clamp(state_.latitude + dLat, -89.5, 89.5);
        state_.longitude = wrapLon(state_.longitude + dLon);

        // Smooth, tightly bounded fling velocity (zero if finger paused >45ms before lifting)
        if (dtSeconds > 0.045) {
            velLatDeg_ = 0.0;
            velLonDeg_ = 0.0;
        } else {
            double maxFlingDegPerSec = std::clamp((metersPerPx * static_cast<double>(heightPx_) * 1.6 / kWgs84A) * kRadToDeg, 0.02, 110.0);
            double instLat = std::clamp(dLat / safeDt, -maxFlingDegPerSec, maxFlingDegPerSec);
            double instLon = std::clamp(dLon / safeDt, -maxFlingDegPerSec * 1.4, maxFlingDegPerSec * 1.4);
            velLatDeg_ = velLatDeg_ * 0.55 + instLat * 0.45;
            velLonDeg_ = velLonDeg_ * 0.55 + instLon * 0.45;
        }
        lastX0_ = x0; lastY0_ = y0;
    } else if (pointerCount >= 2) {
        float midX = 0.5f * (x0 + x1);
        float midY = 0.5f * (y0 + y1);
        float span = std::max(1.0f, std::hypot(x1 - x0, y1 - y0));
        float angle = std::atan2(y1 - y0, x1 - x0);

        float dSpanRatio = span / std::max(lastSpan_, 1.0f);
        float dAngle = angle - lastAngle_;
        while (dAngle > static_cast<float>(kPi)) dAngle -= static_cast<float>(2.0 * kPi);
        while (dAngle < static_cast<float>(-kPi)) dAngle += static_cast<float>(2.0 * kPi);

        float dMidY = midY - lastMidY_;
        float dMidX = midX - lastMidX_;
        float dp = std::max(1.0f, static_cast<float>(density_));

        float totalMidY = midY - startMidY_;
        float totalMidX = midX - startMidX_;
        float totalY0 = y0 - startY0_;
        float totalY1 = y1 - startY1_;
        float totalSpanDelta = std::abs(span - startSpan_);
        float totalAng = angle - startAngle_;
        while (totalAng > static_cast<float>(kPi)) totalAng -= static_cast<float>(2.0 * kPi);
        while (totalAng < static_cast<float>(-kPi)) totalAng += static_cast<float>(2.0 * kPi);

        // Pinch-first two-finger gesture classifier (DPI-scaled, NEVER locks out pinch zoom!):
        // - Any noticeable pinch spread/squeeze (>= 6dp) or rotation (>= 7 deg) enters ZoomRotate immediately.
        // - Parallel 2-finger Tilt ONLY activates when BOTH fingers move strongly in the SAME vertical
        //   direction (>= 10dp each), side-by-side, with virtually zero span change (< 28% of vertical move).
        // - Even if Tilt activates, a subsequent deliberate pinch (>= 18dp span change) immediately switches to ZoomRotate!
        if (twoFingerMode_ == TwoFingerMode::Undecided) {
            bool strongPinchOrTwist = (totalSpanDelta >= 6.0f * dp) || (std::abs(totalAng) >= 0.12f);
            bool bothMovedSameY = (totalY0 * totalY1 > 0.0f) &&
                                  (std::min(std::abs(totalY0), std::abs(totalY1)) >= 10.0f * dp);
            bool sideBySide = std::abs(x1 - x0) >= std::abs(y1 - y0) * 0.55f;
            bool parallelTilt = bothMovedSameY && sideBySide &&
                                (std::abs(totalMidY) > std::abs(totalMidX) * 1.6f) &&
                                (totalSpanDelta < std::min(12.0f * dp, std::abs(totalMidY) * 0.28f)) &&
                                (std::abs(totalAng) < 0.14f);
            if (strongPinchOrTwist) {
                twoFingerMode_ = TwoFingerMode::ZoomRotate;
            } else if (parallelTilt) {
                twoFingerMode_ = TwoFingerMode::Tilt;
            }
        } else if (twoFingerMode_ == TwoFingerMode::Tilt) {
            if (totalSpanDelta >= 18.0f * dp) {
                twoFingerMode_ = TwoFingerMode::ZoomRotate;
            }
        }

        if (twoFingerMode_ == TwoFingerMode::Tilt) {
            double pitchDelta = -static_cast<double>(dMidY) * (150.0 / std::max(400.0, static_cast<double>(heightPx_)));
            state_.pitchDeg = std::clamp(state_.pitchDeg + pitchDelta, 0.0, 82.0);
        } else {
            // Instant responsive OvitalMap-style midpoint-anchored pinch-zoom!
            // Keeps the exact mountain peak between your two fingers glued under your fingertips as you zoom.
            if (dSpanRatio > 0.25f && dSpanRatio < 4.0f) {
                double oldRange = state_.rangeMeters;
                double newRange = std::clamp(oldRange / static_cast<double>(dSpanRatio), 25.0, 32000000.0);
                double rangeScale = newRange / std::max(oldRange, 1.0);
                double anchorShiftPxX = (static_cast<double>(midX) - 0.5 * static_cast<double>(widthPx_)) * (1.0 - rangeScale);
                double anchorShiftPxY = (static_cast<double>(midY) - 0.5 * static_cast<double>(heightPx_)) * (1.0 - rangeScale);
                double metersPerPx = (2.0 * oldRange * std::tan(fovYDeg_ * 0.5 * kDegToRad)) / std::max(1, heightPx_);
                double pitchBoost = 1.0 / std::max(std::cos(state_.pitchDeg * kDegToRad), 0.45);
                double hRad = state_.headingDeg * kDegToRad;
                double rightM = anchorShiftPxX * metersPerPx;
                double fwdM   = -anchorShiftPxY * metersPerPx * pitchBoost;
                double eastM  = rightM * std::cos(hRad) + fwdM * std::sin(hRad);
                double northM = -rightM * std::sin(hRad) + fwdM * std::cos(hRad);
                state_.rangeMeters = newRange;
                state_.latitude = std::clamp(state_.latitude + (northM / kWgs84A) * kRadToDeg, -89.5, 89.5);
                state_.longitude = wrapLon(state_.longitude + (eastM / std::max(kWgs84A * std::cos(state_.latitude * kDegToRad), 10000.0)) * kRadToDeg);
            }
            if (twoFingerMode_ == TwoFingerMode::ZoomRotate) {
                // Rotation with 5-deg deadzone so pure pinch-zoom never accidentally twists North!
                if (!rotationUnlocked_ && std::abs(totalAng) > 0.085f) {
                    rotationUnlocked_ = true;
                }
                if (rotationUnlocked_) {
                    state_.headingDeg = wrapHeading(state_.headingDeg - static_cast<double>(dAngle) * kRadToDeg);
                }
                // Midpoint pan (pitch-compensated just like 1-finger pan so tilted pinch feels rock-solid!)
                double metersPerPx = (2.0 * state_.rangeMeters * std::tan(fovYDeg_ * 0.5 * kDegToRad)) / std::max(1, heightPx_);
                double pitchBoost = 1.0 / std::max(std::cos(state_.pitchDeg * kDegToRad), 0.45);
                double hRad = state_.headingDeg * kDegToRad;
                double rightM = -static_cast<double>(dMidX) * metersPerPx;
                double fwdM   =  static_cast<double>(dMidY) * metersPerPx * pitchBoost;
                double eastM  = rightM * std::cos(hRad) + fwdM * std::sin(hRad);
                double northM = -rightM * std::sin(hRad) + fwdM * std::cos(hRad);
                state_.latitude = std::clamp(state_.latitude + (northM / kWgs84A) * kRadToDeg, -89.5, 89.5);
                state_.longitude = wrapLon(state_.longitude + (eastM / std::max(kWgs84A * std::cos(state_.latitude * kDegToRad), 10000.0)) * kRadToDeg);
            }
        }

        velLatDeg_ = 0.0;
        velLonDeg_ = 0.0;
        lastX0_ = x0; lastY0_ = y0;
        lastX1_ = x1; lastY1_ = y1;
        lastMidX_ = midX; lastMidY_ = midY;
        lastSpan_ = span;
        lastAngle_ = angle;
    }
}

void GeoCamera::onTouchUp(int remainingPointers) {
    if (remainingPointers <= 0) {
        if (dragging_) coastRemaining_ = kCoastSeconds;
        dragging_ = false;
        lastPointerCount_ = 0;
    } else {
        lastPointerCount_ = remainingPointers;
        velLatDeg_ = 0.0;
        velLonDeg_ = 0.0;
    }
}

CameraMatrices GeoCamera::computeMatrices(const ElevationQueryFn& elevFn) const {
    CameraMatrices out{};

    double targetElev = hasSmoothedElev_
        ? smoothedTargetElev_
        : (elevFn ? elevFn(state_.latitude, state_.longitude) : 0.0);
    if (!std::isfinite(targetElev)) targetElev = 0.0;

    Vec3d targetEcef = geodeticToEcef(state_.latitude, state_.longitude, targetElev);

    double latRad = state_.latitude * kDegToRad;
    double lonRad = state_.longitude * kDegToRad;
    Vec3d up = {std::cos(latRad) * std::cos(lonRad), std::cos(latRad) * std::sin(lonRad), std::sin(latRad)};
    Vec3d east = {-std::sin(lonRad), std::cos(lonRad), 0.0};
    Vec3d north = {-std::sin(latRad) * std::cos(lonRad), -std::sin(latRad) * std::sin(lonRad), std::cos(latRad)};

    double hRad = state_.headingDeg * kDegToRad;
    double pRad = state_.pitchDeg * kDegToRad;

    // Forward along tangent plane in heading direction (0=North, 90=East)
    Vec3d fwdHorizon = normalize(north * std::cos(hRad) + east * std::sin(hRad));
    Vec3d right = normalize(cross(fwdHorizon, up));

    // Camera looks toward target from behind along -fwdHorizon tilted up by (90 - pitch)
    // pitch=0 => straight down from +up; pitch=82 => looking nearly horizontally along fwdHorizon
    Vec3d offsetDir = normalize(up * std::cos(pRad) - fwdHorizon * std::sin(pRad));
    Vec3d eyeEcef = targetEcef + offsetDir * state_.rangeMeters;

    // Prevent camera from clipping underground on steep mountains
    double eyeLat = 0, eyeLon = 0, eyeAlt = 0;
    ecefToGeodetic(eyeEcef, eyeLat, eyeLon, eyeAlt);
    double groundAtEye = elevFn ? elevFn(eyeLat, eyeLon) : 0.0;
    if (!std::isfinite(groundAtEye)) groundAtEye = 0.0;
    double minEyeAlt = groundAtEye + std::max(18.0, state_.rangeMeters * 0.02);
    if (eyeAlt < minEyeAlt) {
        eyeEcef = geodeticToEcef(eyeLat, eyeLon, minEyeAlt);
        eyeAlt = minEyeAlt;
    }

    Vec3d viewFwd = normalize(targetEcef - eyeEcef);
    // 'right' (cross(fwdHorizon, up)) is strictly orthogonal to both 'up' and 'fwdHorizon',
    // hence orthogonal to viewFwd at EVERY pitch from 0 deg (top-down) to 82 deg with zero gimbal lock!
    Vec3d viewRight = right;
    Vec3d viewUp = normalize(cross(viewRight, viewFwd));

    // View matrix in RTE space (eye at origin!)
    // Column-major: rows are viewRight, viewUp, -viewFwd
    Mat4d viewRte{};
    viewRte.m[0] = viewRight.x;  viewRte.m[4] = viewRight.y;  viewRte.m[8]  = viewRight.z;  viewRte.m[12] = 0.0;
    viewRte.m[1] = viewUp.x;     viewRte.m[5] = viewUp.y;     viewRte.m[9]  = viewUp.z;     viewRte.m[13] = 0.0;
    viewRte.m[2] = -viewFwd.x;   viewRte.m[6] = -viewFwd.y;   viewRte.m[10] = -viewFwd.z;   viewRte.m[14] = 0.0;
    viewRte.m[3] = 0.0;          viewRte.m[7] = 0.0;          viewRte.m[11] = 0.0;          viewRte.m[15] = 1.0;

    // Infinite Reversed-Z Perspective Projection for Vulkan (Y-down clip space, Z in [1..0])
    double aspect = static_cast<double>(widthPx_) / static_cast<double>(heightPx_);
    double f = 1.0 / std::tan(fovYDeg_ * 0.5 * kDegToRad);
    double nearP = std::clamp(std::max(eyeAlt - groundAtEye, state_.rangeMeters * 0.1) * 0.008, 1.5, 50000.0);

    Mat4d projVk{};
    for (int i = 0; i < 16; ++i) projVk.m[i] = 0.0;
    projVk.m[0] = f / aspect;
    projVk.m[5] = -f; // Vulkan clip-space Y points downward
    projVk.m[10] = 0.0;
    projVk.m[11] = -1.0;
    projVk.m[14] = nearP; // z_ndc = near / (-z_view) => near maps to 1.0, infinity maps to 0.0!

    out.viewRte = viewRte;
    out.projVulkanRevZ = projVk;
    out.viewProjRte = mul(projVk, viewRte);
    invertMat4d(out.viewProjRte, out.invViewProjRte);
    out.eyeEcef = eyeEcef;
    out.lookAtEcef = targetEcef;
    out.localUp = normalize(eyeEcef);
    out.eyeAltitudeMeters = std::max(eyeAlt, 0.0);
    out.nearPlane = nearP;
    out.farPlane = 1e8;

    // Also compute OpenGL/WorldWind-style finite MVP (Y-up, Z in [-1, 1], world ECEF) for React ProjectionFrame
    double farGl = std::max(nearP * 2000.0, eyeAlt + 2.5 * kWgs84A);
    Mat4d projGl{};
    for (int i = 0; i < 16; ++i) projGl.m[i] = 0.0;
    projGl.m[0] = f / aspect;
    projGl.m[5] = f;
    projGl.m[10] = -(farGl + nearP) / (farGl - nearP);
    projGl.m[11] = -1.0;
    projGl.m[14] = -(2.0 * farGl * nearP) / (farGl - nearP);

    Mat4d viewWorld = viewRte;
    viewWorld.m[12] = -dot(viewRight, eyeEcef);
    viewWorld.m[13] = -dot(viewUp, eyeEcef);
    viewWorld.m[14] = dot(viewFwd, eyeEcef);
    out.worldWindCompatibleMvp = mul(projGl, viewWorld);

    // Extract 5 frustum planes from Vulkan Reversed-Z viewProjRte (row-based)
    const double* M = out.viewProjRte.m;
    auto row = [&](int r) -> std::array<double, 4> {
        return {M[r], M[4 + r], M[8 + r], M[12 + r]};
    };
    auto r0 = row(0), r1 = row(1), r2 = row(2), r3 = row(3);
    auto makePlane = [](double a, double b, double c, double d) -> FrustumPlane {
        double l = std::sqrt(a * a + b * b + c * c);
        if (l < 1e-12) return {{0, 0, 1}, 0};
        return {{a / l, b / l, c / l}, d / l};
    };
    // Left: r3 + r0 >= 0; Right: r3 - r0 >= 0; Bottom/Top: r3 +- r1 >= 0; Near (Rev-Z z <= w): r3 - r2 >= 0
    out.planes[0] = makePlane(r3[0] + r0[0], r3[1] + r0[1], r3[2] + r0[2], r3[3] + r0[3]);
    out.planes[1] = makePlane(r3[0] - r0[0], r3[1] - r0[1], r3[2] - r0[2], r3[3] - r0[3]);
    out.planes[2] = makePlane(r3[0] + r1[0], r3[1] + r1[1], r3[2] + r1[2], r3[3] + r1[3]);
    out.planes[3] = makePlane(r3[0] - r1[0], r3[1] - r1[1], r3[2] - r1[2], r3[3] - r1[3]);
    out.planes[4] = makePlane(r3[0] - r2[0], r3[1] - r2[1], r3[2] - r2[2], r3[3] - r2[3]);

    return out;
}

bool GeoCamera::isSphereVisible(const CameraMatrices& m, const Vec3d& centerRte, double radius) {
    for (const auto& p : m.planes) {
        if (dot(p.normal, centerRte) + p.d < -radius) return false;
    }
    return true;
}

double projectedBearingRotation(const CameraMatrices& camera, const Vec3d& rte,
    double latDeg, double lonDeg, double bearingRad, int widthPx, int heightPx) {
    const double lat = latDeg * kDegToRad;
    const double lon = lonDeg * kDegToRad;
    const Vec3d east = {-std::sin(lon), std::cos(lon), 0.0};
    const Vec3d north = {-std::sin(lat) * std::cos(lon), -std::sin(lat) * std::sin(lon), std::cos(lat)};
    const Vec3d forward = north * std::cos(bearingRad) + east * std::sin(bearingRad);
    const double* m = camera.viewProjRte.m;
    const auto projectRow = [m](const Vec3d& p, int row) {
        return m[row] * p.x + m[row + 4] * p.y + m[row + 8] * p.z;
    };
    const double w = projectRow(rte, 3) + m[15];
    if (w <= 1e-6) return 0.0;
    // Differentiate the perspective divide along the local direction of travel.
    const double dw = projectRow(forward, 3);
    const double dx = (projectRow(forward, 0) * w - (projectRow(rte, 0) + m[12]) * dw) * widthPx;
    const double dy = (projectRow(forward, 1) * w - (projectRow(rte, 1) + m[13]) * dw) * heightPx;
    return std::hypot(dx, dy) > w * 1e-9 ? std::atan2(dx, -dy) : 0.0;
}

bool GeoCamera::project(double latDeg, double lonDeg, double altMeters, const ElevationQueryFn& elevFn, double& outX, double& outY) const {
    auto m = computeMatrices(elevFn);
    Vec3d world = geodeticToEcef(latDeg, lonDeg, altMeters);
    Vec3d rte = world - m.eyeEcef;
    const double* M = m.viewProjRte.m;
    double cx = M[0]*rte.x + M[4]*rte.y + M[8]*rte.z + M[12];
    double cy = M[1]*rte.x + M[5]*rte.y + M[9]*rte.z + M[13];
    double cw = M[3]*rte.x + M[7]*rte.y + M[11]*rte.z + M[15];
    if (cw <= 1e-6) return false;
    double ndcX = cx / cw;
    double ndcY = cy / cw;
    // Vulkan NDC Y is already top=-1, bottom=+1!
    outX = (ndcX * 0.5 + 0.5) * static_cast<double>(widthPx_);
    outY = (ndcY * 0.5 + 0.5) * static_cast<double>(heightPx_);
    return true;
}

bool GeoCamera::unproject(double screenX, double screenY, const ElevationQueryFn& elevFn, double& outLat, double& outLon, double& outAlt) const {
    auto m = computeMatrices(elevFn);
    double ndcX = (screenX / static_cast<double>(widthPx_)) * 2.0 - 1.0;
    double ndcY = (screenY / static_cast<double>(heightPx_)) * 2.0 - 1.0;

    auto unprojClip = [&](double z) -> Vec3d {
        const double* I = m.invViewProjRte.m;
        double x = I[0]*ndcX + I[4]*ndcY + I[8]*z + I[12];
        double y = I[1]*ndcX + I[5]*ndcY + I[9]*z + I[13];
        double zv = I[2]*ndcX + I[6]*ndcY + I[10]*z + I[14];
        double w = I[3]*ndcX + I[7]*ndcY + I[11]*z + I[15];
        if (std::abs(w) < 1e-12) return {0, 0, 0};
        return {x / w, y / w, zv / w};
    };

    Vec3d pNear = unprojClip(1.0);
    Vec3d pFar = unprojClip(0.01);
    Vec3d rayDir = normalize(pFar - pNear);

    // Ray-ellipsoid intersection against WGS84 + max mountain shell (9000m) then step/bisect against DEM
    auto intersectEllipsoid = [&](double altOffset, double& tNear) -> bool {
        double rx = kWgs84A + altOffset;
        double rz = kWgs84A * (1.0 - kWgs84F) + altOffset;
        Vec3d o = {m.eyeEcef.x / rx, m.eyeEcef.y / rx, m.eyeEcef.z / rz};
        Vec3d d = {rayDir.x / rx, rayDir.y / rx, rayDir.z / rz};
        double a = dot(d, d);
        double b = 2.0 * dot(o, d);
        double c = dot(o, o) - 1.0;
        double disc = b * b - 4.0 * a * c;
        if (disc < 0.0) return false;
        double sq = std::sqrt(disc);
        double t0 = (-b - sq) / (2.0 * a);
        double t1 = (-b + sq) / (2.0 * a);
        tNear = (t0 > 0.0) ? t0 : t1;
        return tNear > 0.0;
    };

    double tSea = 0.0;
    if (!intersectEllipsoid(0.0, tSea)) return false;

    if (!elevFn || m.eyeAltitudeMeters > 150000.0) {
        Vec3d hit = m.eyeEcef + rayDir * tSea;
        ecefToGeodetic(hit, outLat, outLon, outAlt);
        outAlt = elevFn ? elevFn(outLat, outLon) : 0.0;
        return true;
    }

    // Ray-march between +9000m shell and sea level for accurate 3D mountain picking!
    double tHigh = 0.0;
    // Below the mountain shell the forward intersection is its exit on
    // the other side of Earth. Start at the eye, never at the far exit.
    double tStart = m.eyeAltitudeMeters > 9000.0 && intersectEllipsoid(9000.0, tHigh)
        ? std::clamp(tHigh, 0.0, tSea) : 0.0;
    double tEnd = tSea + 4000.0;
    constexpr int kSteps = 40;
    double prevT = tStart;
    double prevDiff = 1.0;
    bool hitFound = false;

    for (int i = 0; i <= kSteps; ++i) {
        double t = tStart + (tEnd - tStart) * (static_cast<double>(i) / kSteps);
        Vec3d p = m.eyeEcef + rayDir * t;
        double lat = 0, lon = 0, alt = 0;
        ecefToGeodetic(p, lat, lon, alt);
        double demH = elevFn(lat, lon);
        if (!std::isfinite(demH)) demH = 0.0;
        double diff = alt - demH;
        if (i > 0 && diff <= 0.0 && prevDiff > 0.0) {
            // Binary search refinement (8 iterations -> sub-meter accuracy!)
            double lo = prevT, hi = t;
            for (int it = 0; it < 8; ++it) {
                double mid = 0.5 * (lo + hi);
                Vec3d pm = m.eyeEcef + rayDir * mid;
                ecefToGeodetic(pm, lat, lon, alt);
                double dh = elevFn(lat, lon);
                if (!std::isfinite(dh)) dh = 0.0;
                if (alt - dh > 0.0) lo = mid; else hi = mid;
            }
            Vec3d pf = m.eyeEcef + rayDir * hi;
            ecefToGeodetic(pf, outLat, outLon, outAlt);
            hitFound = true;
            break;
        }
        prevT = t;
        prevDiff = diff;
    }

    if (!hitFound) {
        Vec3d hit = m.eyeEcef + rayDir * tSea;
        ecefToGeodetic(hit, outLat, outLon, outAlt);
        outAlt = elevFn(outLat, outLon);
    }
    return true;
}

} // namespace shantu::vk
