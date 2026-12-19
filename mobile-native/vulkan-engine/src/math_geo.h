#pragma once

#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>

namespace shantu::vk {

inline constexpr double kPi = 3.14159265358979323846;
inline constexpr double kDegToRad = kPi / 180.0;
inline constexpr double kRadToDeg = 180.0 / kPi;
inline constexpr double kWgs84A = 6378137.0;
inline constexpr double kWgs84F = 1.0 / 298.257223563;
inline constexpr double kWgs84E2 = kWgs84F * (2.0 - kWgs84F);
inline constexpr double kWorldCircumference = 40075016.68557849;
inline constexpr double kMaxMercatorLat = 85.05112877980659;

struct Vec2f {
    float x = 0.f, y = 0.f;
};

struct Vec3f {
    float x = 0.f, y = 0.f, z = 0.f;
};

struct Vec4f {
    float x = 0.f, y = 0.f, z = 0.f, w = 0.f;
};

struct Vec3d {
    double x = 0.0, y = 0.0, z = 0.0;

    Vec3d operator+(const Vec3d& o) const { return {x + o.x, y + o.y, z + o.z}; }
    Vec3d operator-(const Vec3d& o) const { return {x - o.x, y - o.y, z - o.z}; }
    Vec3d operator*(double s) const { return {x * s, y * s, z * s}; }
    Vec3d operator/(double s) const { return {x / s, y / s, z / s}; }
};

inline double dot(const Vec3d& a, const Vec3d& b) {
    return a.x * b.x + a.y * b.y + a.z * b.z;
}

inline Vec3d cross(const Vec3d& a, const Vec3d& b) {
    return {
        a.y * b.z - a.z * b.y,
        a.z * b.x - a.x * b.z,
        a.x * b.y - a.y * b.x,
    };
}

inline double length(const Vec3d& v) {
    return std::sqrt(dot(v, v));
}

inline Vec3d normalize(const Vec3d& v) {
    double l = length(v);
    if (l <= 1e-12) return {0.0, 0.0, 1.0};
    return v / l;
}

// Column-major 4x4 matrix (matches GLSL mat4)
struct Mat4f {
    float m[16] = {
        1,0,0,0,
        0,1,0,0,
        0,0,1,0,
        0,0,0,1
    };
};

struct Mat4d {
    double m[16] = {
        1,0,0,0,
        0,1,0,0,
        0,0,1,0,
        0,0,0,1
    };
};

inline Mat4d mul(const Mat4d& a, const Mat4d& b) {
    Mat4d r{};
    for (int col = 0; col < 4; ++col) {
        for (int row = 0; row < 4; ++row) {
            double s = 0.0;
            for (int k = 0; k < 4; ++k) {
                s += a.m[k * 4 + row] * b.m[col * 4 + k];
            }
            r.m[col * 4 + row] = s;
        }
    }
    return r;
}

inline Mat4f toFloat(const Mat4d& d) {
    Mat4f f{};
    for (int i = 0; i < 16; ++i) f.m[i] = static_cast<float>(d.m[i]);
    return f;
}

inline bool invertMat4d(const Mat4d& src, Mat4d& dst) {
    const double* m = src.m;
    double inv[16];
    inv[0] = m[5]*m[10]*m[15] - m[5]*m[11]*m[14] - m[9]*m[6]*m[15] + m[9]*m[7]*m[14] + m[13]*m[6]*m[11] - m[13]*m[7]*m[10];
    inv[4] = -m[4]*m[10]*m[15] + m[4]*m[11]*m[14] + m[8]*m[6]*m[15] - m[8]*m[7]*m[14] - m[12]*m[6]*m[11] + m[12]*m[7]*m[10];
    inv[8] = m[4]*m[9]*m[15] - m[4]*m[11]*m[13] - m[8]*m[5]*m[15] + m[8]*m[7]*m[13] + m[12]*m[5]*m[11] - m[12]*m[7]*m[9];
    inv[12] = -m[4]*m[9]*m[14] + m[4]*m[10]*m[13] + m[8]*m[5]*m[14] - m[8]*m[6]*m[13] - m[12]*m[5]*m[10] + m[12]*m[6]*m[9];

    inv[1] = -m[1]*m[10]*m[15] + m[1]*m[11]*m[14] + m[9]*m[2]*m[15] - m[9]*m[3]*m[14] - m[13]*m[2]*m[11] + m[13]*m[3]*m[10];
    inv[5] = m[0]*m[10]*m[15] - m[0]*m[11]*m[14] - m[8]*m[2]*m[15] + m[8]*m[3]*m[14] + m[12]*m[2]*m[11] - m[12]*m[3]*m[10];
    inv[9] = -m[0]*m[9]*m[15] + m[0]*m[11]*m[13] + m[8]*m[1]*m[15] - m[8]*m[3]*m[13] - m[12]*m[1]*m[11] + m[12]*m[3]*m[9];
    inv[13] = m[0]*m[9]*m[14] - m[0]*m[10]*m[13] - m[8]*m[1]*m[14] + m[8]*m[2]*m[13] + m[12]*m[1]*m[10] - m[12]*m[2]*m[9];

    inv[2] = m[1]*m[6]*m[15] - m[1]*m[7]*m[14] - m[5]*m[2]*m[15] + m[5]*m[3]*m[14] + m[13]*m[2]*m[7] - m[13]*m[3]*m[6];
    inv[6] = -m[0]*m[6]*m[15] + m[0]*m[7]*m[14] + m[4]*m[2]*m[15] - m[4]*m[3]*m[14] - m[12]*m[2]*m[7] + m[12]*m[3]*m[6];
    inv[10] = m[0]*m[5]*m[15] - m[0]*m[7]*m[13] - m[4]*m[1]*m[15] + m[4]*m[3]*m[13] + m[12]*m[1]*m[7] - m[12]*m[3]*m[5];
    inv[14] = -m[0]*m[5]*m[14] + m[0]*m[6]*m[13] + m[4]*m[1]*m[14] - m[4]*m[2]*m[13] - m[12]*m[1]*m[6] + m[12]*m[2]*m[5];

    inv[3] = -m[1]*m[6]*m[11] + m[1]*m[7]*m[10] + m[5]*m[2]*m[11] - m[5]*m[3]*m[10] - m[9]*m[2]*m[7] + m[9]*m[3]*m[6];
    inv[7] = m[0]*m[6]*m[11] - m[0]*m[7]*m[10] - m[4]*m[2]*m[11] + m[4]*m[3]*m[10] + m[8]*m[2]*m[7] - m[8]*m[3]*m[6];
    inv[11] = -m[0]*m[5]*m[11] + m[0]*m[7]*m[9] + m[4]*m[1]*m[11] - m[4]*m[3]*m[9] - m[8]*m[1]*m[7] + m[8]*m[3]*m[5];
    inv[15] = m[0]*m[5]*m[10] - m[0]*m[6]*m[9] - m[4]*m[1]*m[10] + m[4]*m[2]*m[9] + m[8]*m[1]*m[6] - m[8]*m[2]*m[5];

    double det = m[0]*inv[0] + m[1]*inv[4] + m[2]*inv[8] + m[3]*inv[12];
    if (std::abs(det) < 1e-18) return false;
    double invDet = 1.0 / det;
    for (int i = 0; i < 16; ++i) dst.m[i] = inv[i] * invDet;
    return true;
}

inline Vec3d geodeticToEcef(double latDeg, double lonDeg, double altMeters) {
    double lat = latDeg * kDegToRad;
    double lon = lonDeg * kDegToRad;
    double sLat = std::sin(lat), cLat = std::cos(lat);
    double sLon = std::sin(lon), cLon = std::cos(lon);
    double N = kWgs84A / std::sqrt(std::max(1.0 - kWgs84E2 * sLat * sLat, 1e-12));
    return {
        (N + altMeters) * cLat * cLon,
        (N + altMeters) * cLat * sLon,
        (N * (1.0 - kWgs84E2) + altMeters) * sLat
    };
}

inline void ecefToGeodetic(const Vec3d& p, double& latDeg, double& lonDeg, double& altMeters) {
    double lon = std::atan2(p.y, p.x);
    double r = std::sqrt(p.x * p.x + p.y * p.y);
    double lat = std::atan2(p.z, r * (1.0 - kWgs84E2));
    for (int i = 0; i < 5; ++i) {
        double s = std::sin(lat);
        double N = kWgs84A / std::sqrt(std::max(1.0 - kWgs84E2 * s * s, 1e-12));
        lat = std::atan2(p.z + kWgs84E2 * N * s, r);
    }
    double s = std::sin(lat), c = std::cos(lat);
    double N = kWgs84A / std::sqrt(std::max(1.0 - kWgs84E2 * s * s, 1e-12));
    altMeters = (std::abs(c) > 1e-6) ? (r / c - N) : (std::abs(p.z) / std::max(std::abs(s), 1e-6) - N * (1.0 - kWgs84E2));
    latDeg = lat * kRadToDeg;
    lonDeg = lon * kRadToDeg;
}

inline double lonToMercX(double lonDeg) {
    return (lonDeg + 180.0) / 360.0;
}

inline double latToMercY(double latDeg) {
    double clamped = std::clamp(latDeg, -kMaxMercatorLat, kMaxMercatorLat);
    double rad = clamped * kDegToRad;
    return 0.5 - std::log(std::tan(rad) + 1.0 / std::cos(rad)) / (2.0 * kPi);
}

inline double mercXToLon(double mx) {
    return mx * 360.0 - 180.0;
}

inline double mercYToLat(double my) {
    double n = kPi * (1.0 - 2.0 * my);
    return std::atan(std::sinh(n)) * kRadToDeg;
}

inline void splitDoubleToFloatPair(double v, float& hi, float& lo) {
    hi = static_cast<float>(v);
    lo = static_cast<float>(v - static_cast<double>(hi));
}

inline double wrapLon(double lon) {
    double m = std::fmod(lon + 180.0, 360.0);
    if (m < 0.0) m += 360.0;
    return m - 180.0;
}

inline double wrapHeading(double deg) {
    double m = std::fmod(deg, 360.0);
    if (m < 0.0) m += 360.0;
    return m;
}

} // namespace shantu::vk
