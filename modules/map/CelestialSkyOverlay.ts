import type { Map } from 'maplibre-gl';
import { getSkyPosition } from '../sky/astronomy';

const RAD = Math.PI / 180;

type Vec3 = [number, number, number];

function directionEnu(azimuthDeg: number, altitudeDeg: number): Vec3 {
  const az = azimuthDeg * RAD;
  const alt = altitudeDeg * RAD;
  const cosAlt = Math.cos(alt);
  return [cosAlt * Math.sin(az), cosAlt * Math.cos(az), Math.sin(alt)];
}

function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function projectToScreen(
  dir: Vec3,
  right: Vec3,
  upCam: Vec3,
  forward: Vec3,
  tanHalfFovX: number,
  tanHalfFovY: number,
  width: number,
  height: number,
): { x: number; y: number; depth: number } | null {
  const depth = dot(dir, forward);
  if (depth <= 0.08) return null;
  const ndcX = dot(dir, right) / (depth * tanHalfFovX);
  const ndcY = dot(dir, upCam) / (depth * tanHalfFovY);
  return {
    x: (0.5 + 0.5 * ndcX) * width,
    y: (0.5 - 0.5 * ndcY) * height,
    depth,
  };
}

/**
 * Lightweight 2D canvas overlay rendering real-time Sun, accurately phased Moon,
 * and night stars strictly inside the visible 3D sky band above MapLibre's horizon.
 * Mirrors Android native `ClearDaySkyLayer.kt` with zero React re-renders.
 */
export class CelestialSkyOverlay {
  private readonly map: Map;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D | null;
  private frame = 0;
  private disposed = false;
  private lastSkySampleMs = 0;
  private lastSampleLat = Number.NaN;
  private lastSampleLng = Number.NaN;
  private cachedSky: ReturnType<typeof getSkyPosition> | null = null;
  private readonly onUpdate = () => this.schedule();

  constructor(map: Map, host: HTMLElement) {
    this.map = map;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'map-celestial-sky';
    this.canvas.setAttribute('aria-hidden', 'true');
    Object.assign(this.canvas.style, {
      position: 'absolute',
      inset: '0',
      width: '100%',
      height: '100%',
      pointerEvents: 'none',
      zIndex: '1',
    });
    host.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d');

    map.on('move', this.onUpdate);
    map.on('pitch', this.onUpdate);
    map.on('rotate', this.onUpdate);
    map.on('zoom', this.onUpdate);
    map.on('resize', this.onUpdate);
    this.schedule();
  }

  schedule(): void {
    if (this.disposed || this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      if (!this.disposed) this.draw();
    });
  }

  private sampleSky(lat: number, lng: number) {
    const now = Date.now();
    if (
      !this.cachedSky
      || now - this.lastSkySampleMs > 30_000
      || Math.abs(lat - this.lastSampleLat) > 0.25
      || Math.abs(lng - this.lastSampleLng) > 0.25
    ) {
      this.lastSkySampleMs = now;
      this.lastSampleLat = lat;
      this.lastSampleLng = lng;
      this.cachedSky = getSkyPosition(now, { latitude: lat, longitude: lng });
    }
    return this.cachedSky;
  }

  private draw(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    if (width <= 0 || height <= 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.max(1, Math.round(width * dpr));
    const targetH = Math.max(1, Math.round(height * dpr));
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const pitch = this.map.getPitch();
    const zoom = this.map.getZoom();
    // Only render in the sky band when the 3D horizon is actually visible.
    if (pitch < 28) return;

    const bearing = this.map.getBearing();
    const center = this.map.getCenter();
    const fovDeg = ((this.map as unknown as { transform?: { fov?: number } }).transform?.fov) ?? 36.87;
    const tanHalfFovY = Math.tan((fovDeg * RAD) / 2);
    const tanHalfFovX = tanHalfFovY * (width / height);

    // Camera looks at azimuth = bearing, elevation = -(90 - pitch)
    const camElevDeg = pitch - 90;
    const forward = directionEnu(bearing, camElevDeg);
    const right = directionEnu(bearing + 90, 0);
    const upCam = directionEnu(bearing, camElevDeg + 90);

    // Compute visible horizon line Y on screen
    const horizonAhead = directionEnu(bearing, 0);
    const horizonPt = projectToScreen(horizonAhead, right, upCam, forward, tanHalfFovX, tanHalfFovY, width, height);
    if (!horizonPt || horizonPt.y <= 4) return;
    const skyClipHeight = clamp(horizonPt.y + 4, 0, height);

    const sky = this.sampleSky(center.lat, center.lng);
    const daylight = clamp((sky.sun.altitudeDeg + 12) / 18, 0, 1);
    const spaceBlend = 1 - smoothstep(2.5, 5.2, zoom);
    const night = clamp((0.36 - daylight) / 0.36, 0, 1);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width, skyClipHeight);
    ctx.clip();

    // Subtle stars in night sky or cosmic zoomed-out view
    const starAlpha = Math.max(night, spaceBlend);
    if (starAlpha > 0.05) {
      for (let i = 0; i < 42; i++) {
        const az = ((i * 73.13 + 17) % 360);
        const alt = 3 + ((i * 29.7 + 7) % 58);
        const pt = projectToScreen(
          directionEnu(az, alt),
          right,
          upCam,
          forward,
          tanHalfFovX,
          tanHalfFovY,
          width,
          height,
        );
        if (!pt || pt.x < -4 || pt.x > width + 4 || pt.y < -4 || pt.y > skyClipHeight - 4) continue;
        const fade = smoothstep(skyClipHeight, Math.max(0, skyClipHeight - 42), pt.y);
        const size = (i % 5 === 0 ? 1.5 : 1.0);
        ctx.fillStyle = `rgba(225, 236, 255, ${(0.35 + (i % 4) * 0.14) * starAlpha * fade})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, size, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const sunDir = directionEnu(sky.sun.azimuthDeg, sky.sun.altitudeDeg);
    const moonDir = directionEnu(sky.moon.azimuthDeg, sky.moon.altitudeDeg);

    // Draw Sun disc + corona when near or above horizon
    const sunVis = smoothstep(-3.5, 2.0, sky.sun.altitudeDeg);
    if (sunVis > 0.01) {
      const sunPt = projectToScreen(sunDir, right, upCam, forward, tanHalfFovX, tanHalfFovY, width, height);
      if (sunPt && sunPt.x > -90 && sunPt.x < width + 90 && sunPt.y > -90 && sunPt.y < skyClipHeight + 50) {
        const radius = clamp(width * 0.022, 7.5, 11.5);
        const haloRadius = radius * 6.2;
        const grad = ctx.createRadialGradient(sunPt.x, sunPt.y, radius * 0.4, sunPt.x, sunPt.y, haloRadius);
        const warm = daylight < 0.55;
        grad.addColorStop(0, `rgba(255, 250, 224, ${0.95 * sunVis})`);
        grad.addColorStop(0.22, warm ? `rgba(255, 188, 102, ${0.62 * sunVis})` : `rgba(255, 236, 178, ${0.58 * sunVis})`);
        grad.addColorStop(0.55, warm ? `rgba(246, 132, 68, ${0.22 * sunVis})` : `rgba(255, 224, 152, ${0.18 * sunVis})`);
        grad.addColorStop(1, 'rgba(255, 200, 120, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(sunPt.x, sunPt.y, haloRadius, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `rgba(255, 251, 232, ${0.98 * sunVis})`;
        ctx.beginPath();
        ctx.arc(sunPt.x, sunPt.y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Draw phased Moon + soft moonlight halo
    const moonVis = smoothstep(-2.5, 2.0, sky.moon.altitudeDeg);
    if (moonVis > 0.01) {
      const moonPt = projectToScreen(moonDir, right, upCam, forward, tanHalfFovX, tanHalfFovY, width, height);
      if (moonPt && moonPt.x > -60 && moonPt.x < width + 60 && moonPt.y > -60 && moonPt.y < skyClipHeight + 40) {
        const radius = clamp(width * 0.020, 7, 10.5);
        const frac = clamp(sky.moonIlluminatedFraction, 0, 1);
        const contrast = Math.max(1 - daylight * 0.62, spaceBlend);

        // Soft silver-blue moonlight halo
        const haloR = radius * 3.8;
        const halo = ctx.createRadialGradient(moonPt.x, moonPt.y, radius * 0.6, moonPt.x, moonPt.y, haloR);
        halo.addColorStop(0, `rgba(205, 222, 252, ${(0.12 + 0.34 * frac) * moonVis * contrast})`);
        halo.addColorStop(1, 'rgba(180, 205, 245, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(moonPt.x, moonPt.y, haloR, 0, Math.PI * 2);
        ctx.fill();

        // Compute screen-space direction from Moon toward Sun to orient the lunar phase terminator
        const sunPerp: Vec3 = [
          sunDir[0] - moonDir[0] * dot(sunDir, moonDir),
          sunDir[1] - moonDir[1] * dot(sunDir, moonDir),
          sunDir[2] - moonDir[2] * dot(sunDir, moonDir),
        ];
        const sx = dot(sunPerp, right);
        const sy = -dot(sunPerp, upCam);
        const phaseAngle = Math.atan2(sy, sx);

        ctx.save();
        ctx.translate(moonPt.x, moonPt.y);
        ctx.rotate(phaseAngle);

        // Subtle dark lunar limb (earthshine) when night or space
        const darkAlpha = moonVis * (0.14 + 0.45 * Math.max(night, spaceBlend));
        if (darkAlpha > 0.05) {
          ctx.fillStyle = `rgba(22, 30, 46, ${darkAlpha})`;
          ctx.beginPath();
          ctx.arc(0, 0, radius, 0, Math.PI * 2);
          ctx.fill();
        }

        // Lit lunar phase silhouette (sun is along +X in rotated frame)
        ctx.beginPath();
        ctx.arc(0, 0, radius, -Math.PI / 2, Math.PI / 2, false);
        const termX = Math.abs(1 - 2 * frac) * radius;
        const gibbous = frac > 0.5;
        ctx.ellipse(0, 0, Math.max(0.01, termX), radius, 0, Math.PI / 2, -Math.PI / 2, gibbous);
        ctx.closePath();
        ctx.fillStyle = `rgba(242, 245, 236, ${moonVis * (0.68 + 0.30 * contrast)})`;
        ctx.fill();
        ctx.restore();
      }
    }

    ctx.restore();
  }

  dispose(): void {
    this.disposed = true;
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.map.off('move', this.onUpdate);
    this.map.off('pitch', this.onUpdate);
    this.map.off('rotate', this.onUpdate);
    this.map.off('zoom', this.onUpdate);
    this.map.off('resize', this.onUpdate);
    this.canvas.remove();
  }
}
