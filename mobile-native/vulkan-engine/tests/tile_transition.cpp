// c++ -std=c++17 -Isrc tests/tile_transition.cpp -o tile-transition
#include "tile_transition.h"
#include <cassert>
#include <cstdio>

int main() {
    using shantu::vk::tileReveal;
    assert(tileReveal(1.2, 1.05, 2) == tileReveal(1.2, 1.11, 2));
    assert(tileReveal(1.05, 1.05, 4) == 0.0f);
    assert(tileReveal(1.17, 1.05, 4) == 1.0f);
    assert(tileReveal(1.0, 1.0, 0) == 1.0f);
    for (int g = 1; g <= 8; ++g) {
        for (int ms = 0; ms < 80; ++ms) {
            const double uploaded = 2.0 + ms * 0.001;
            float last = 0;
            for (int i = -1; i <= 360; ++i) {
                const float alpha = tileReveal(uploaded + i * .001, uploaded, g);
                assert(alpha >= last && alpha <= 1);
                last = alpha;
            }
            assert(last == 1);
        }
    }
    std::puts("640 transition paths and batch/overview checks passed");
}
