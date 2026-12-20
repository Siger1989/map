#pragma once
#include "tile_system.h"

namespace shantu::vk {
// At orbital scale an individual coarse tile can span a large part of the
// visible hemisphere. Fill uncovered areas with the selected provider's
// shared roots, not a neighboring tile from a different satellite mosaic.
inline bool needsProviderRoot(bool tdt, int focusZ, int requestZ, bool hasProvider) {
    return tdt && focusZ <= 9 && requestZ > 1 && !hasProvider;
}

inline TileKey providerRoot(const TileKey& k) {
    if (k.z <= 1) return k;
    return {1, k.x >> (k.z - 1), k.y >> (k.z - 1)};
}

// Never draw an interpolation band against an unrelated distant overview.
inline bool useBorderParent(int currentZ, int neighborZ, int boundZ) {
    return neighborZ > 0 && neighborZ + 1 == currentZ && boundZ == neighborZ;
}
} // namespace shantu::vk
