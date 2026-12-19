#include "tile_system.h"
#include <algorithm>
#include <cmath>
#include <queue>

namespace shantu::vk {

void TileSystem::setLimits(int maxImageryZoom, int maxDemZoom, bool imageryEnabled, bool labelsEnabled, bool demEnabled) {
    maxImageryZoom_ = std::clamp(maxImageryZoom, 1, 20);
    maxDemZoom_ = std::clamp(maxDemZoom, 0, 14);
    imageryEnabled_ = imageryEnabled;
    labelsEnabled_ = labelsEnabled;
    demEnabled_ = demEnabled;
}

int TileSystem::previewLevel(int targetZ, int focusZ, int residentZ, bool onScreen) {
    if (!onScreen || targetZ < 9) return -1;
    // A cold landing needs a handful of broad ancestors first. Requesting
    // every intermediate level immediately would starve actual detail.
    const int overview = std::max(6, std::min(targetZ - 3, focusZ - 4));
    if (residentZ < overview) return overview;
    // Bridge a remaining 3+ level gap. A single bridge tile can cover
    // several detail requests while their downloads finish independently.
    const int bridge = std::min(targetZ - 1, focusZ - 2);
    return targetZ - residentZ >= 3 && bridge > residentZ ? bridge : -1;
}

Vec4f TileSystem::computeSubUvRect(const TileKey& child, const TileKey& ancestor) {
    int dz = child.z - ancestor.z;
    if (dz <= 0) return {0.f, 0.f, 1.f, 1.f};
    double scale = 1.0 / static_cast<double>(1 << dz);
    int dx = child.x - (ancestor.x << dz);
    int dy = child.y - (ancestor.y << dz);
    return {
        static_cast<float>(dx * scale),
        static_cast<float>(dy * scale),
        static_cast<float>(scale),
        static_cast<float>(scale)
    };
}

void TileSystem::putCpuDemTile(const TileKey& key, int32_t size, std::vector<float>&& heights, uint64_t frameIndex) {
    if (size < 2 || static_cast<int32_t>(heights.size()) < size * size) return;
    std::lock_guard<std::mutex> lock(demMutex_);
    cpuDemCache_[key] = DemCpuTile{size, std::move(heights), frameIndex};
    if (cpuDemCache_.size() > 360) {
        auto oldest = cpuDemCache_.begin();
        for (auto it = cpuDemCache_.begin(); it != cpuDemCache_.end(); ++it) {
            if (it->second.lastUsedFrame < oldest->second.lastUsedFrame) oldest = it;
        }
        if (oldest != cpuDemCache_.end() && !(oldest->first == key)) {
            cpuDemCache_.erase(oldest);
        }
    }
}

bool TileSystem::hasCpuDemTile(const TileKey& key) const {
    std::lock_guard<std::mutex> lock(demMutex_);
    return cpuDemCache_.find(key) != cpuDemCache_.end();
}

void TileSystem::clearCpuDem() {
    std::lock_guard<std::mutex> lock(demMutex_);
    cpuDemCache_.clear();
}

double TileSystem::sampleElevationMeters(double latDeg, double lonDeg) const {
    if (!demEnabled_) return 0.0;
    double mx = std::clamp(lonToMercX(wrapLon(lonDeg)), 0.0, 0.9999999);
    double my = std::clamp(latToMercY(latDeg), 0.0, 0.9999999);

    std::lock_guard<std::mutex> lock(demMutex_);
    if (cpuDemCache_.empty()) return 0.0;

    for (int z = maxDemZoom_; z >= 0; --z) {
        int n = 1 << z;
        int tx = std::clamp(static_cast<int>(std::floor(mx * n)), 0, n - 1);
        int ty = std::clamp(static_cast<int>(std::floor(my * n)), 0, n - 1);
        auto it = cpuDemCache_.find(TileKey{z, tx, ty});
        if (it == cpuDemCache_.end()) continue;

        const auto& tile = it->second;
        double u = (mx * n - tx) * (tile.size - 1);
        double v = (my * n - ty) * (tile.size - 1);
        int x0 = std::clamp(static_cast<int>(std::floor(u)), 0, tile.size - 1);
        int y0 = std::clamp(static_cast<int>(std::floor(v)), 0, tile.size - 1);
        int x1 = std::min(x0 + 1, tile.size - 1);
        int y1 = std::min(y0 + 1, tile.size - 1);
        double fx = u - x0;
        double fy = v - y0;

        auto safeH = [&](int x, int y) -> double {
            float val = tile.heights[y * tile.size + x];
            return (std::isfinite(val) && val > -12000.f && val < 12000.f) ? static_cast<double>(val) : 0.0;
        };
        double h00 = safeH(x0, y0);
        double h10 = safeH(x1, y0);
        double h01 = safeH(x0, y1);
        double h11 = safeH(x1, y1);
        return (h00 * (1.0 - fx) + h10 * fx) * (1.0 - fy) + (h01 * (1.0 - fx) + h11 * fx) * fy;
    }
    return 0.0;
}

namespace {

struct CandidateNode {
    VisibleTile tile;
    double projectedPx = 0.0;
    double splitScore = 0.0;
    bool canSplit = false;

    bool operator<(const CandidateNode& o) const {
        return splitScore < o.splitScore; // max-heap: largest screen error split first!
    }
};

} // namespace

std::vector<VisibleTile> TileSystem::selectVisibleTiles(
    const CameraMatrices& cam,
    int viewportWidth,
    int viewportHeight,
    double density,
    double qualityScale) const {
    const double fovRad = 45.0 * kDegToRad;
    const double focalPx = static_cast<double>(std::max(1, viewportHeight)) / (2.0 * std::tan(fovRad * 0.5));
    // projectedPx is in physical pixels. Keep the source texel target independent
    // of display density: a 256 px source tile should cover no more than 256 screen px.
    const double splitThresholdPx = 256.0 / std::clamp(qualityScale, 0.85, 1.15);
    const int absMaxZoom = std::clamp(std::max(imageryEnabled_ ? maxImageryZoom_ : 0, demEnabled_ ? maxDemZoom_ : 0), 2, 19);
    constexpr size_t kMaxVisibleTiles = 140;

    // LookAt point in Web Mercator for rock-solid center-tile containment & priority
    double lookLat = 0.0, lookLon = 0.0, lookAlt = 0.0;
    ecefToGeodetic(cam.lookAtEcef, lookLat, lookLon, lookAlt);
    const double lookMx = lonToMercX(wrapLon(lookLon));
    const double lookMy = latToMercY(lookLat);
    double eyeLat = 0.0, eyeLon = 0.0, eyeAlt = 0.0;
    ecefToGeodetic(cam.eyeEcef, eyeLat, eyeLon, eyeAlt);
    const double eyeMx = lonToMercX(wrapLon(eyeLon));
    const double eyeMy = latToMercY(eyeLat);

    double rangeM = std::max(length(cam.eyeEcef - cam.lookAtEcef), 25.0);
    // Exact focalPx-calibrated zoom matching both portrait & landscape screens cleanly
    // without over-splitting an isolated +1/+2 zoom island in the center of the viewport!
    double exactZoom = std::log2(std::max(
        1.0,
        (kWorldCircumference * std::max(std::cos(lookLat * kDegToRad), 0.12) * focalPx) /
            (rangeM * splitThresholdPx)));
    // Allow tilted foreground tiles (+1 zoom closer than lookAt center) to split cleanly without stalling
    // In high quality mode retain a small sampling margin at the focal point.
    // Keep the existing screen-wide budget and cap at the actual source limit.
    const bool fineImagery = imageryEnabled_ && qualityScale > 1.0;
    const double centerTargetPx = fineImagery ? 172.0 : splitThresholdPx;
    const int maxZoom = std::clamp(static_cast<int>(std::ceil(exactZoom + (fineImagery ? 0.50 : 0.35))), 2, absMaxZoom);

    // Keep one requested raster label level across the view. Limit magnification
    // to 1.25x instead of 2.5x (at most one extra zoom, unchanged on 1x displays).
    const double labelSpan = 256.0 * std::clamp(density, 1.0, 1.25);
    const double centerWidth = kWorldCircumference * std::max(std::cos(lookLat * kDegToRad), 0.12);
    const int labelZoom = std::clamp(static_cast<int>(std::round(std::log2(
        centerWidth * focalPx / (rangeM * labelSpan)))), 1, maxImageryZoom_);

    // In a near-vertical view every point on flat ground has the same
    // camera-space depth. Slant distance would lower the zoom at the edges,
    // leaving rectangular strips of a different capture even after loading.
    const bool overhead = imageryEnabled_ && rangeM < 80000.0 &&
        dot(normalize(cam.eyeEcef - cam.lookAtEcef), cam.localUp) > 0.985;
    auto evaluateNode = [&](const TileKey& key, CandidateNode& node) -> bool {
        double invN = 1.0 / static_cast<double>(1 << key.z);
        double mx0 = key.x * invN;
        double my0 = key.y * invN;
        double mx1 = (key.x + 1) * invN;
        double my1 = (key.y + 1) * invN;

        bool containsLookAt = (lookMx >= mx0 && lookMx <= mx1 && lookMy >= my0 && lookMy <= my1);
        bool containsEye = (eyeMx >= mx0 && eyeMx <= mx1 && eyeMy >= my0 && eyeMy <= my1);

        double midMx = 0.5 * (mx0 + mx1);
        double midMy = 0.5 * (my0 + my1);
        double cLat = mercYToLat(midMy);
        double cLon = mercXToLon(midMx);
        double latN = (my0 < 1e-5) ? 90.0 : mercYToLat(my0);
        double latS = (my1 > 1.0 - 1e-5) ? -90.0 : mercYToLat(my1);
        double lonW = mercXToLon(mx0);
        double lonE = mercXToLon(mx1);
        bool touchesPole = (my0 < 1e-5 || my1 > 1.0 - 1e-5);

        double cElev = (key.z >= 5) ? sampleElevationMeters(cLat, cLon) : 0.0;

        // 5-point bounding geometry (4 corners + center; polar tiles include exact +-90 deg pole apex)
        Vec3d pts[5] = {
            geodeticToEcef(cLat, cLon, cElev),
            geodeticToEcef(latN, lonW, cElev),
            geodeticToEcef(latN, lonE, cElev),
            geodeticToEcef(latS, lonW, cElev),
            geodeticToEcef(latS, lonE, cElev),
        };
        Vec3d centerEcef = (pts[0] + pts[1] + pts[2] + pts[3] + pts[4]) * 0.2;
        double maxR = 0.0;
        double minEyeDist = 1e18;
        for (const auto& p : pts) {
            maxR = std::max(maxR, length(p - centerEcef));
            minEyeDist = std::min(minEyeDist, length(cam.eyeEcef - p));
        }
        // Generous curvature sagitta margin for low-zoom full-globe tiles + 10 km Himalayan mountain margin
        double radius = maxR + (key.z <= 4 ? 1500000.0 * invN : 10500.0);
        Vec3d centerRte = centerEcef - cam.eyeEcef;

        // Horizon backface culling (generous -0.28 margin so steep alpine slopes NEVER clip out!)
        if (key.z >= 2 && !containsLookAt && !containsEye) {
            bool anyFront = false;
            for (const auto& p : pts) {
                Vec3d toEye = cam.eyeEcef - p;
                double d = length(toEye);
                if (d < radius * 1.45 || dot(normalize(p), toEye / std::max(d, 1.0)) > -0.28) {
                    anyFront = true;
                    break;
                }
            }
            if (!anyFront) return false;
        }

        // Exact frustum culling: sphere test for all zooms, generous 9-point NDC AABB only for z >= 5 & non-polar
        if (!containsLookAt && !containsEye) {
            if (!GeoCamera::isSphereVisible(cam, centerRte, radius)) return false;
            if (key.z >= 5 && !touchesPole) {
                const double* M = cam.viewProjRte.m;
                bool anyInFront = false;
                bool allLeft = true, allRight = true, allTop = true, allBottom = true;
                double uSamples[3] = {mx0, midMx, mx1};
                double vSamples[3] = {my0, midMy, my1};
                for (int iy = 0; iy < 3; ++iy) {
                    double la = mercYToLat(vSamples[iy]);
                    for (int ix = 0; ix < 3; ++ix) {
                        double lo = mercXToLon(uSamples[ix]);
                        for (int ih = 0; ih < 2; ++ih) {
                            double h = (ih == 0) ? -500.0 : 9200.0;
                            Vec3d rte = geodeticToEcef(la, lo, h) - cam.eyeEcef;
                            double cw = M[3]*rte.x + M[7]*rte.y + M[11]*rte.z + M[15];
                            // Clip in homogeneous coordinates. A tile whose elevation
                            // bounds straddle the eye plane can still cross the frustum.
                            // Dividing by negative w reverses the side tests.
                            anyInFront |= cw > 1e-4;
                            double x = M[0]*rte.x + M[4]*rte.y + M[8]*rte.z + M[12];
                            double y = M[1]*rte.x + M[5]*rte.y + M[9]*rte.z + M[13];
                            if (x >= -1.28 * cw) allLeft = false;
                            if (x <=  1.28 * cw) allRight = false;
                            if (y >= -1.28 * cw) allTop = false;
                            if (y <=  1.28 * cw) allBottom = false;
                        }
                    }
                }
                if (!anyInFront || allLeft || allRight || allTop || allBottom) return false;
            }
        }

        double tileWidthMeters = kWorldCircumference * std::cos(cLat * kDegToRad) * invN;
        double effectiveDist = containsLookAt ? std::min(minEyeDist, length(cam.eyeEcef - cam.lookAtEcef)) : std::max(minEyeDist, 15.0);
        effectiveDist = std::max(effectiveDist, 15.0);
        const bool levelView = overhead && key.z >= 9;
        double projectedPx = levelView
            ? centerWidth * invN * focalPx / rangeM
            : (tileWidthMeters / effectiveDist) * focalPx;

        // Screen-center distance for download prioritization & split tie-breaking
        const double* M = cam.viewProjRte.m;
        double cx = M[0]*centerRte.x + M[4]*centerRte.y + M[8]*centerRte.z + M[12];
        double cy = M[1]*centerRte.x + M[5]*centerRte.y + M[9]*centerRte.z + M[13];
        double cw = M[3]*centerRte.x + M[7]*centerRte.y + M[11]*centerRte.z + M[15];
        double ndcDist = containsLookAt ? 0.0 : ((cw > 1e-4) ? std::hypot(cx / cw, cy / cw) : 3.5);

        double mpp = tileWidthMeters / 256.0;
        // Smaller values are more urgent. A bounded priority also keeps
        // background seam repairs behind the visible foreground.
        float prio = containsLookAt ? -1.0f
            : static_cast<float>(ndcDist * 1000.0 + effectiveDist * 0.0001);

        // Conservative visibility retains terrain up to 9200 m. Do not let
        // those safety-margin requests compete with pixels on the actual screen.
        // This is ordering only: steep terrain still gets its tile and DEM.
        if (!containsLookAt && key.z >= 9) {
            bool left = true, right = true, above = true, below = true;
            for (const auto& p : pts) {
                const auto q = p - cam.eyeEcef;
                const double w = M[3]*q.x + M[7]*q.y + M[11]*q.z + M[15];
                const double x = M[0]*q.x + M[4]*q.y + M[8]*q.z + M[12];
                const double y = M[1]*q.x + M[5]*q.y + M[9]*q.z + M[13];
                left &= x < -1.04*w; right &= x > 1.04*w;
                above &= y < -1.04*w; below &= y > 1.04*w;
            }
            if (left || right || above || below) prio += kSafetyMarginPriority;
        }

        const int shift = std::max(0, key.z - labelZoom);
        const TileKey label{key.z - shift, key.x >> shift, key.y >> shift};
        node.tile = VisibleTile{key, mx0, my0, mx1, my1, cLat, cLon, mpp, prio, label};
        node.projectedPx = projectedPx;
        // Preserve peripheral coverage but spend the fixed refinement budget
        // first on detail in the viewport, including the near edge when tilted.
        const double outside = cw > 1e-4
            ? std::max(0.0, std::max(std::abs(cx), std::abs(cy)) / cw - 1.0) : 4.0;
        const double penalty = containsLookAt ? 1.0
            : 1.0 + 0.22 * std::min(ndcDist, 2.0) + 1.5 * std::min(outside, 4.0);
        // Refine a whole visible level before the safety margin. The fixed
        // leaf budget and center reservation still apply on dense displays.
        const double threshold = levelView ? centerTargetPx : centerTargetPx + (splitThresholdPx - centerTargetPx)
            * std::clamp((ndcDist - 0.30) / 0.36, 0.0, 1.0);
        node.splitScore = key.z < 2 ? 1e12 - key.z * 1e8 : projectedPx * (splitThresholdPx / threshold) / penalty;
        if (levelView && prio >= kSafetyMarginPriority) node.splitScore *= 0.25;
        // Reserve the center path before spending remaining slots on near-edge
        // terrain. Limit this priority to the level needed at the look-at point.
        if (containsLookAt && key.z >= 2 && tileWidthMeters * focalPx > rangeM * centerTargetPx)
            node.splitScore = 1e10 - key.z * 1e6;
        node.canSplit = (key.z < maxZoom) && (key.z < 2 || projectedPx > threshold);
        return true;
    };

    // Unified Full-Globe Spherical Quadtree (z=1..19):
    // ALWAYS seed from the 4 full-Earth z=1 tiles so the curved WGS84 globe NEVER truncates
    // into a flat rectangular patch at regional or close 3D zooms!
    std::priority_queue<CandidateNode> pq;
    std::vector<VisibleTile> out;
    out.reserve(kMaxVisibleTiles);

    for (int y = 0; y < 2; ++y) {
        for (int x = 0; x < 2; ++x) {
            CandidateNode rootNode;
            if (evaluateNode(TileKey{1, x, y}, rootNode)) {
                pq.push(rootNode);
            }
        }
    }

    while (!pq.empty()) {
        CandidateNode top = pq.top();
        pq.pop();

        // Only split if we have room in the visible tile budget for up to 4 children
        if (top.canSplit && (pq.size() + out.size() + 4 <= kMaxVisibleTiles)) {
            int cz = top.tile.key.z + 1;
            int cx = top.tile.key.x * 2;
            int cy = top.tile.key.y * 2;
            for (int dy = 0; dy < 2; ++dy) {
                for (int dx = 0; dx < 2; ++dx) {
                    CandidateNode child;
                    if (evaluateNode(TileKey{cz, cx + dx, cy + dy}, child)) {
                        pq.push(child);
                    }
                }
            }
        } else {
            out.push_back(top.tile);
        }
    }

    // Sort front-to-back by screenPriority (reduces GPU overdraw & requests center tiles first!)
    std::sort(out.begin(), out.end(), [](const VisibleTile& a, const VisibleTile& b) {
        return a.screenPriority < b.screenPriority;
    });
    return out;
}

void TileSystem::subdivideNode(
    const TileKey&, const CameraMatrices&, int, int, double, std::vector<VisibleTile>&) const {
    // Replaced by Best-First Priority-Queue subdivision in selectVisibleTiles().
}

} // namespace shantu::vk
