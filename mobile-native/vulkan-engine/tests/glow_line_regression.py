"""Targeted regression checks for route ribbon cross-section and near clipping."""
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
renderer = (ROOT / "src/vk_renderer.cpp").read_text(encoding="utf-8")
vertex = (ROOT / "shaders/glow_line.vert").read_text(encoding="utf-8")
fragment = (ROOT / "shaders/glow_line.frag").read_text(encoding="utf-8")

# All six triangle vertices must use the same A->B tangent. In particular, the
# B endpoint's reversed `nextPos` is paired with the opposite width sign so the quad never folds.
block = renderer.split("// Keep one canonical A->B tangent", 1)[1].split("if (!lineVerts.empty())", 1)[0]
vertices = re.findall(r"lineVerts\.push_back\(\{([ab]), ([ab]), col, \{([+-]1)\.f, (-?)halfW\}\}\);", block)
assert vertices == [
    ("a", "b", "-1", ""), ("a", "b", "+1", ""), ("b", "a", "+1", "-"),
    ("a", "b", "-1", ""), ("b", "a", "+1", "-"), ("b", "a", "-1", "-"),
], vertices

# For a horizontal unit segment the vertex shader makes the normal point
# up at A and down at B. Interpolated cross must always match screen Y.
screen = []
for start, end, side, sign in vertices:
    normal = 1 if start == "a" else -1
    y = normal * int(side) * (-1 if sign else 1)
    assert y == int(side)
    screen.append((int(start == "b"), y))
def area(a,b,c):
    return ((b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0]))/2
assert area(*screen[:3]) == area(*screen[3:]) == -1

# Segments crossing the near plane clip either endpoint and avoid abs(w), which
# mirrored behind-camera NDC coordinates and caused a discontinuous extrusion.
assert "if (clipA.w <= 0.05)" in vertex
assert "if (clipB.w <= 0.05)" in vertex
assert "max(abs(clipA.w)" not in vertex and "max(abs(clipB.w)" not in vertex
assert "1.0 - smoothstep(0.04, 0.24, d)" in fragment
assert not re.search(r"smoothstep\(\s*([\d.]+)\s*,\s*([\d.]+)", fragment) or all(
    float(a) < float(b) for a, b in re.findall(r"smoothstep\(\s*([\d.]+)\s*,\s*([\d.]+)", fragment)
)
print("glow_line_regression: PASS")
