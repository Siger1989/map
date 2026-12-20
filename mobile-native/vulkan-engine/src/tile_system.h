#pragma once

#include "geo_camera.h"
#include <cstdint>
#include <mutex>
#include <unordered_map>
#include <vector>

namespace shantu::vk {

enum class TileKind : uint8_t {
    Imagery = 0,
    Label = 1,
    Dem = 2,
    Overview = 3, // packaged images are not network cache entries
};

struct TileKey {
    int32_t z = 0;
    int32_t x = 0;
    int32_t y = 0;

    bool operator==(const TileKey& o) const { return z == o.z && x == o.x && y == o.y; }
};

struct TileKeyHash {
    size_t operator()(const TileKey& k) const {
        uint64_t h = (static_cast<uint64_t>(k.z & 0x3F) << 50) ^
                     (static_cast<uint64_t>(k.x & 0x1FFFFFF) << 25) ^
                     static_cast<uint64_t>(k.y & 0x1FFFFFF);
        h ^= h >> 33;
        h *= 0xff51afd7ed558ccdULL;
        h ^= h >> 33;
        return static_cast<size_t>(h);
    }
};

struct TileRequest {
    TileKind kind;
    int32_t z;
    int32_t x;
    int32_t y;
    float priority; // lower = more urgent (closer to center)
};

struct VisibleTile {
    TileKey key;
    double mercX0, mercY0, mercX1, mercY1;
    double centerLat, centerLon;
    double metersPerPixel;
    float screenPriority;
    TileKey labelKey; // Display-sized text, independent of imagery refinement.
};

struct DemCpuTile {
    int32_t size = 0;
    std::vector<float> heights; // row-major size*size in meters
    uint64_t lastUsedFrame = 0;
};

class TileSystem {
public:
    void setLimits(int maxImageryZoom, int maxDemZoom, bool imageryEnabled, bool labelsEnabled, bool demEnabled);

    // Select visible quadtree leaves. LOD is measured in physical pixels and is
    // independent of display density; qualityScale adjusts the 256 px source target.
    std::vector<VisibleTile> selectVisibleTiles(const CameraMatrices& cam, int viewportWidth, int viewportHeight, double density, double qualityScale) const;

    // Return a shared fallback strictly between resident and requested detail.
    // A negative result means only the original full-resolution request is needed.
    static int previewLevel(int targetZ, int focusZ, int residentZ, bool onScreen);
    static constexpr float kSafetyMarginPriority = 5000.0f;

    // CPU-side Float32 DEM cache for instant elevation queries & ray-terrain picking
    void putCpuDemTile(const TileKey& key, int32_t size, std::vector<float>&& heights, uint64_t frameIndex);
    bool hasCpuDemTile(const TileKey& key) const;
    double sampleElevationMeters(double latDeg, double lonDeg) const;
    void clearCpuDem();

    // Helper: compute UV sub-rect (offset.xy, scale.zw) mapping childKey inside ancestorKey
    static Vec4f computeSubUvRect(const TileKey& child, const TileKey& ancestor);

    int maxImageryZoom() const { return maxImageryZoom_; }
    int maxDemZoom() const { return maxDemZoom_; }
    bool imageryEnabled() const { return imageryEnabled_; }
    bool labelsEnabled() const { return labelsEnabled_; }
    bool demEnabled() const { return demEnabled_; }

private:
    void subdivideNode(
        const TileKey& key,
        const CameraMatrices& cam,
        int vpW,
        int vpH,
        double qualityScale,
        std::vector<VisibleTile>& out) const;

    int maxImageryZoom_ = 18;
    int maxDemZoom_ = 12;
    bool imageryEnabled_ = true;
    bool labelsEnabled_ = false;
    bool demEnabled_ = true;

    mutable std::mutex demMutex_;
    std::unordered_map<TileKey, DemCpuTile, TileKeyHash> cpuDemCache_;
};

} // namespace shantu::vk
