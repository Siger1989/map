// Standalone C++17 regression for low-zoom provider and seam selection.
#include "imagery_policy.h"
#include <cassert>
#include <cstdio>
using namespace shantu::vk;

int main() {
    int samples = 0;
    for (int z = 1; z <= 19; ++z) {
        const int side = 1 << z;
        for (int x : {0, side/2-1, side/2, side-1})
            for (int y : {0, side/2-1, side/2, side-1}) {
                const TileKey t{z,x,y};
                auto a = providerRoot(t);
                assert(a.z == 1 && a.x == (x >= side/2) && a.y == (y >= side/2));
                assert(providerRoot(a) == a);
                assert(!needsProviderRoot(false, 4, z, false));
                assert(!needsProviderRoot(true, 4, z, true));
                assert(!needsProviderRoot(true, 18, z, false));
                assert(needsProviderRoot(true, 7, z, false) == (z > 1));
                ++samples;
            }
        for (int adjacent = -1; adjacent <= z; ++adjacent)
            for (int bound = 0; bound < z; ++bound) {
                bool valid = adjacent >= 1 && z - adjacent == 1 && bound == adjacent;
                assert(useBorderParent(z, adjacent, bound) == valid);
                ++samples;
            }
    }
    std::printf("%d overview / seam checks passed\n", samples);
}
