#include "../src/screen_rect_geometry.h"
#include <cassert>

using shantu::vk::screenSegmentIntersectsRect;

int main() {
    // A line crossing the box with both endpoints outside must count.
    assert(screenSegmentIntersectsRect(0, 0, 10, 10, -5, 5, 15, 5));
    // A wholly outside segment must not count.
    assert(!screenSegmentIntersectsRect(0, 0, 10, 10, -5, -2, -1, -8));
    // Edge contact and reversed rectangle corners are valid.
    assert(screenSegmentIntersectsRect(10, 10, 0, 0, 5, -1, 5, 0));
}
