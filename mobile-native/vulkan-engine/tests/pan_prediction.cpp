#include "../src/pan_prefetch.h"

#include <cmath>
#include <cstdio>

int main() {
    using shantu::vk::panPrefetchHorizon;
    int failures = 0;
    auto check = [&](bool ok, const char* name) {
        if (!ok) { std::printf("FAIL %s\n", name); ++failures; }
    };
    check(panPrefetchHorizon(0.0, 0.016) == 0.0, "idle");
    check(panPrefetchHorizon(0.4, 0.016) == 0.0, "subpixel noise");
    check(panPrefetchHorizon(5.0, 0.016) > 0.0, "continuous pan");
    check(panPrefetchHorizon(5.0, 0.25) == 0.0, "stale sample");
    check(panPrefetchHorizon(150.0, 0.016) == 0.0, "camera jump");
    check(panPrefetchHorizon(5.0, 0.016, 1.02) == 0.0, "zoom");
    check(panPrefetchHorizon(20.0, 0.016) * 1250.0 <= 120.01, "lookahead distance");
    check(panPrefetchHorizon(NAN, 0.016) == 0.0, "nonfinite");
    std::printf("pan prediction: %d failures\n", failures);
    return failures ? 1 : 0;
}
