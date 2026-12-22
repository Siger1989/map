#pragma once

#include "math_geo.h"
#include <functional>

namespace shantu::vk {

struct CameraState {
    double latitude = 30.67;
    double longitude = 104.06;
    double rangeMeters = 120000.0;
    double headingDeg = 0.0;
    double pitchDeg = 35.0;
    double rollDeg = 0.0;
};

struct FrustumPlane {
    Vec3d normal;
    double d = 0.0;
};

struct CameraMatrices {
    Mat4d viewRte;
    Mat4d projVulkanRevZ;
    Mat4d viewProjRte;
    Mat4d invViewProjRte;
    Mat4d worldWindCompatibleMvp; // Standard GL/WW-compatible ECEF MVP for React ProjectionFrame
    Vec3d eyeEcef;
    Vec3d lookAtEcef;
    Vec3d localUp;
    double eyeAltitudeMeters = 0.0;
    double nearPlane = 1.0;
    double farPlane = 1e8;
    std::array<FrustumPlane, 5> planes; // left, right, bottom, top, near (infinite far in Reversed-Z)
};

using ElevationQueryFn = std::function<double(double latDeg, double lonDeg)>;

// Screen clockwise rotation for a north-pointing icon at the supplied camera-relative position.
double projectedBearingRotation(const CameraMatrices& camera, const Vec3d& rte,
    double latDeg, double lonDeg, double bearingRad, int widthPx, int heightPx);

class GeoCamera {
public:
    void setViewport(int widthPx, int heightPx, double density);
    void setState(const CameraState& s);
    CameraState state() const { return state_; }
    int width() const { return widthPx_; }
    int height() const { return heightPx_; }
    double density() const { return density_; }

    // Matches NativeReactMapHost rangeToZoom / zoomToRange exactly (45 deg vertical FOV)
    double currentZoom() const;
    double rangeToZoom(double rangeMeters, double latDeg) const;
    double zoomToRange(double zoom, double latDeg) const;

    void zoomBy(double deltaZoom);
    void resetNorth();

    // Update fling inertia & smooth animations; returns true if camera moved
    bool tick(double dtSeconds);

    // Smoothly track terrain elevation under target WITHOUT rollercoaster bobbing during mountain pan!
    // Returns true if elevation is still easing toward terrain height.
    bool updateSmoothedElevation(double dtSeconds, const ElevationQueryFn& elevFn);
    bool isDragging() const { return dragging_; }

    // Multi-touch gesture entry points (screen pixels)
    void onTouchDown(int pointerCount, float x0, float y0, float x1, float y1, const ElevationQueryFn& elevFn);
    void onTouchMove(int pointerCount, float x0, float y0, float x1, float y1, double dtSeconds, const ElevationQueryFn& elevFn);
    void onTouchUp(int remainingPointers);
    void cancelGestures();

    CameraMatrices computeMatrices(const ElevationQueryFn& elevFn) const;

    // Project geodetic (lat, lon, alt) to screen pixel coordinates (top-left origin)
    bool project(double latDeg, double lonDeg, double altMeters, const ElevationQueryFn& elevFn, double& outX, double& outY) const;

    // Unproject screen pixel (top-left origin) to geodetic lat/lon via ray-ellipsoid + DEM refinement
    bool unproject(double screenX, double screenY, const ElevationQueryFn& elevFn, double& outLat, double& outLon, double& outAlt) const;

    // Sphere bounding test in RTE space against frustum
    static bool isSphereVisible(const CameraMatrices& m, const Vec3d& centerRte, double radius);

private:
    CameraState state_{};
    int widthPx_ = 1080;
    int heightPx_ = 2340;
    double density_ = 3.0;
    double fovYDeg_ = 45.0;

    // Gesture tracking
    enum class TwoFingerMode { Undecided, Tilt, ZoomRotate };
    bool dragging_ = false;
    int lastPointerCount_ = 0;
    TwoFingerMode twoFingerMode_ = TwoFingerMode::Undecided;
    float lastX0_ = 0.f, lastY0_ = 0.f;
    float lastX1_ = 0.f, lastY1_ = 0.f;
    float lastMidX_ = 0.f, lastMidY_ = 0.f;
    float lastSpan_ = 0.f;
    float lastAngle_ = 0.f;
    float startMidX_ = 0.f, startMidY_ = 0.f;
    float startY0_ = 0.f, startY1_ = 0.f;
    float startSpan_ = 0.f;
    float startAngle_ = 0.f;
    bool rotationUnlocked_ = false;

    // Fling velocity in lat/lon degrees per second
    double coastRemaining_ = 0.0;
    double velLatDeg_ = 0.0;
    double velLonDeg_ = 0.0;

    // Low-pass filtered target elevation (frozen during active mountain pan to eliminate bobbing!)
    double smoothedTargetElev_ = 0.0;
    bool hasSmoothedElev_ = false;
};

} // namespace shantu::vk
