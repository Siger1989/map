"""Numerical reference for terrain.vert, independent of driver math optimizations.
Run with python + numpy. Measures geometry error in meters, not image quality.
"""
import numpy as np

F = np.float32
A, E = 6378137.0, 0.0066943799901413165
u, v = np.meshgrid(np.arange(49) / 48, np.arange(49) / 48)


def ecef(lat, lon, h):
    s, c = np.sin(lat), np.cos(lat)
    n = A / np.sqrt(1 - E * s * s)
    return np.stack(((n + h) * c * np.cos(lon), (n + h) * c * np.sin(lon),
                     (n * (1 - E) + h) * s), axis=-1)


def check(lat, lon, zoom, height):
    z = 2 ** zoom
    x = np.floor((lon / 360 + 0.5) * z)
    y = np.floor((1 - np.arcsinh(np.tan(np.radians(lat))) / np.pi) * z * 0.5)
    lat0 = np.arctan(np.sinh(np.pi * (1 - 2 * (y + 0.5) / z)))
    lon0 = np.pi * (2 * (x + 0.5) / z - 1)
    eye = ecef(lat0, lon0, height + 1000.0)
    truth = ecef(np.arctan(np.sinh(np.pi * (1 - 2 * (y + v) / z))),
                 np.pi * (2 * (x + u) / z - 1), height) - eye
    # Original path: float Mercator coordinates, then float ECEF.
    mx, my = F((x + u) / z), F((y + v) / z)
    legacy = ecef(np.arctan(np.sinh(F(np.pi) * (1 - 2 * my))),
                  F(np.pi) * (2 * mx - 1), F(height)) - eye
    s, c, sl, cl = F([np.sin(lat0), np.cos(lat0), np.sin(lon0), np.cos(lon0)])
    arc = F(2 * np.pi / z)
    dl, dy = F(u - 0.5) * arc, F(v - 0.5) * arc
    dp = -dy * c * (1 + F(0.5) * s * dy)
    d = F(1) - F(E) * s * s
    n = F(A) / np.sqrt(d)
    m = n * F(1 - E) / d
    dm = F(3 * E) * m * s * c / d
    east = (n * c - m * s * dp) * dl
    north = m * dp + 0.5 * (dm * dp * dp + n * s * c * dl * dl)
    up = -0.5 * (m * dp * dp + n * c * c * dl * dl)
    basis = F([[-sl, cl, 0], [-s * cl, -s * sl, c], [c * cl, c * sl, s]])
    normal = np.stack((c * dl, dp, np.ones_like(dp)), axis=-1) @ basis
    normal /= np.linalg.norm(normal, axis=-1, keepdims=True)
    local = F(ecef(lat0, lon0, 0) - eye) + np.stack((east, north, up), axis=-1) @ basis
    local += F(height) * normal
    assert local.dtype == np.float32
    return [np.max(np.linalg.norm(p - truth, axis=-1)) for p in (legacy, local)]


if __name__ == "__main__":
    for level in (13, 14, 16, 17, 18, 19):
        errors = [check(a, b, level, h)
                  for a, b in [(30.657, 104.126), (0, 0), (-45, -123), (78, 179.9)]
                  for h in (0, 4500)]
        old, new = np.max(errors, axis=0)
        print(f"z{level}: {len(errors) * u.size} samples, max deviation (m) {old:.6f} -> {new:.6f}")
        assert new < 0.01
