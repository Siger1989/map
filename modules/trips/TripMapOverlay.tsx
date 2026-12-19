'use client';

import { useEffect, useRef, type RefObject } from 'react';
import type { MapHandle } from '../map/TerrainMap';
import { projectWgs84, type NativeDemCache } from '../map/native/geometry';
import type { ProjectionFrame } from '../objectTransform/projection';
import { computeTripMeta, greatCircleKm, sampleGreatCircle, splitGeographicPath } from './parser';
import type { TripDisplayMeta, TripRecord } from './types';

type Props = {
  map: RefObject<MapHandle | null>;
  trips: TripRecord[];
  selectedId: string | null;
};

type Point2D = { x: number; y: number };

const EMPTY_DEM = {
  revision: 0,
  dataVersion: 0,
  sample: () => null,
  sampleEllipsoidHeight: () => null,
} as unknown as NativeDemCache;

function samplePolyline(pts: Point2D[], t: number): { x: number; y: number; angle: number } {
  let total = 0;
  const segs: Array<{ a: Point2D; b: Point2D; len: number; angle: number }> = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const dx = pts[i + 1].x - pts[i].x;
    const dy = pts[i + 1].y - pts[i].y;
    const len = Math.hypot(dx, dy);
    segs.push({ a: pts[i], b: pts[i + 1], len, angle: Math.atan2(dy, dx) });
    total += len;
  }
  let target = t * total;
  for (const s of segs) {
    if (target <= s.len || s === segs[segs.length - 1]) {
      const r = s.len > 0 ? Math.max(0, Math.min(1, target / s.len)) : 0;
      return { x: s.a.x + (s.b.x - s.a.x) * r, y: s.a.y + (s.b.y - s.a.y) * r, angle: s.angle };
    }
    target -= s.len;
  }
  return { x: pts[0]?.x ?? 0, y: pts[0]?.y ?? 0, angle: 0 };
}

function calmProgress(elapsedSec: number, cycleSec: number, phaseOffset: number, reducedMotion: boolean): number {
  if (reducedMotion) return 0.52;
  const raw = ((elapsedSec / cycleSec) + phaseOffset) % 1;
  const eased = 0.5 - 0.5 * Math.cos(raw * Math.PI);
  return 0.06 + eased * 0.88;
}

function splitValidRuns(points: Array<Point2D | null>, w: number, h: number): Point2D[][] {
  const maxX = w * 4;
  const maxY = h * 4;
  const runs: Point2D[][] = [];
  let current: Point2D[] = [];
  for (const pt of points) {
    if (pt && Number.isFinite(pt.x) && Number.isFinite(pt.y) && Math.abs(pt.x) <= maxX && Math.abs(pt.y) <= maxY) {
      current.push(pt);
    } else {
      if (current.length >= 2) runs.push(current);
      current = [];
    }
  }
  if (current.length >= 2) runs.push(current);
  return runs;
}

function drawRuns(ctx: CanvasRenderingContext2D, runs: Point2D[][]) {
  ctx.beginPath();
  for (const run of runs) {
    run.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
  }
  ctx.stroke();
}

function drawJetIcon(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, color: string, scale: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  const trail = ctx.createLinearGradient(-10, 0, -22, 0);
  trail.addColorStop(0, color);
  trail.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.strokeStyle = trail;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-7, -3.0); ctx.lineTo(-19, -3.6);
  ctx.moveTo(-7, 3.0); ctx.lineTo(-19, 3.6);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(13, 0);
  ctx.quadraticCurveTo(10, -2.0, 4.5, -2.1);
  ctx.lineTo(-2.5, -11.5);
  ctx.lineTo(-5.5, -11.2);
  ctx.lineTo(-2.8, -2.2);
  ctx.lineTo(-8.2, -1.7);
  ctx.lineTo(-11.8, -5.6);
  ctx.lineTo(-13.4, -5.2);
  ctx.lineTo(-10.8, -1.0);
  ctx.lineTo(-12.2, 0);
  ctx.lineTo(-10.8, 1.0);
  ctx.lineTo(-13.4, 5.2);
  ctx.lineTo(-11.8, 5.6);
  ctx.lineTo(-8.2, 1.7);
  ctx.lineTo(-2.8, 2.2);
  ctx.lineTo(-5.5, 11.2);
  ctx.lineTo(-2.5, 11.5);
  ctx.lineTo(4.5, 2.1);
  ctx.quadraticCurveTo(10, 2.0, 13, 0);
  ctx.closePath();

  ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
  ctx.shadowBlur = 5;
  ctx.strokeStyle = '#090d12';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = color;
  ctx.fill();

  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.ellipse(8.2, 0, 2.0, 0.85, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPlaneGlyph(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, fillColor: string) {
  ctx.save();
  ctx.translate(cx, cy);
  const s = size / 16;
  ctx.scale(s, s);
  ctx.rotate(-0.35);
  ctx.fillStyle = fillColor;
  ctx.beginPath();
  ctx.moveTo(7.5, 0);
  ctx.lineTo(1.5, -1.6);
  ctx.lineTo(-2.2, -7.0);
  ctx.lineTo(-4.0, -6.8);
  ctx.lineTo(-1.8, -1.6);
  ctx.lineTo(-5.5, -1.2);
  ctx.lineTo(-7.2, -3.4);
  ctx.lineTo(-8.2, -3.2);
  ctx.lineTo(-6.8, 0);
  ctx.lineTo(-8.2, 3.2);
  ctx.lineTo(-7.2, 3.4);
  ctx.lineTo(-5.5, 1.2);
  ctx.lineTo(-1.8, 1.6);
  ctx.lineTo(-4.0, 6.8);
  ctx.lineTo(-2.2, 7.0);
  ctx.lineTo(1.5, 1.6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawHsrGlyph(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, color: string) {
  ctx.save();
  ctx.translate(cx, cy);
  const s = size / 16;
  ctx.scale(s, s);
  ctx.beginPath();
  ctx.moveTo(-4.8, 3.8);
  ctx.lineTo(-4.8, -1.5);
  ctx.quadraticCurveTo(-4.8, -6.8, 0, -6.8);
  ctx.quadraticCurveTo(4.8, -6.8, 4.8, -1.5);
  ctx.lineTo(4.8, 3.8);
  ctx.quadraticCurveTo(4.8, 5.2, 3.2, 5.2);
  ctx.lineTo(-3.2, 5.2);
  ctx.quadraticCurveTo(-4.8, 5.2, -4.8, 3.8);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();

  ctx.fillStyle = '#0c1622';
  ctx.beginPath();
  ctx.moveTo(-3.5, -0.4);
  ctx.quadraticCurveTo(-3.2, -4.4, 0, -4.4);
  ctx.quadraticCurveTo(3.2, -4.4, 3.5, -0.4);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(-2.5, 2.7, 0.95, 0, Math.PI * 2);
  ctx.arc(2.5, 2.7, 0.95, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = color;
  ctx.lineWidth = 1.3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-2.5, 5.6); ctx.lineTo(-4.6, 8.0);
  ctx.moveTo(2.5, 5.6); ctx.lineTo(4.6, 8.0);
  ctx.moveTo(-3.5, 7.0); ctx.lineTo(3.5, 7.0);
  ctx.stroke();
  ctx.restore();
}

function drawClassicTrainGlyph(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, color: string) {
  ctx.save();
  ctx.translate(cx, cy);
  const s = size / 16;
  ctx.scale(s, s);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-2.6, -6.5); ctx.lineTo(2.6, -6.5);
  ctx.moveTo(0, -6.5); ctx.lineTo(0, -5.2);
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(-5.0, -5.2, 10.0, 10.2, 1.8);
  ctx.fill();

  ctx.fillStyle = '#0c1622';
  ctx.fillRect(-3.6, -3.6, 3.0, 3.3);
  ctx.fillRect(0.6, -3.6, 3.0, 3.3);

  ctx.fillStyle = '#fff7ed';
  ctx.beginPath();
  ctx.arc(-2.7, 2.6, 1.0, 0, Math.PI * 2);
  ctx.arc(2.7, 2.6, 1.0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = color;
  ctx.lineWidth = 1.3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-2.5, 5.4); ctx.lineTo(-4.6, 7.9);
  ctx.moveTo(2.5, 5.4); ctx.lineTo(4.6, 7.9);
  ctx.moveTo(-3.6, 6.9); ctx.lineTo(3.6, 6.9);
  ctx.stroke();
  ctx.restore();
}

function drawTrainPinBadge(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, isClassic: boolean, emphasis: boolean) {
  const r = emphasis ? 10 : 8.5;
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 5;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = '#0f172a';
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = emphasis ? 1.7 : 1.4;
  ctx.strokeStyle = color;
  ctx.stroke();
  if (isClassic) drawClassicTrainGlyph(ctx, x, y - 0.5, emphasis ? 12 : 10, color);
  else drawHsrGlyph(ctx, x, y - 0.5, emphasis ? 12 : 10, color);
  ctx.restore();
}

function drawLabelPill(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  x: number,
  y: number,
  text: string,
  color: string,
  emphasis: boolean,
  iconKind?: 'plane' | 'hsr' | 'classic',
) {
  if (x < -40 || x > width + 40 || y < -30 || y > height + 30) return;
  ctx.save();
  ctx.font = `${emphasis ? '600' : '500'} 11px system-ui, sans-serif`;
  const padX = 6;
  const iconW = iconKind ? 14 : 0;
  const tw = ctx.measureText(text).width;
  const bw = tw + padX * 2 + iconW;
  const bh = 20;
  const bx = Math.max(8, Math.min(width - bw - 8, x - bw / 2));
  const by = Math.max(54, Math.min(height - 76 - bh, y - bh / 2));

  ctx.fillStyle = emphasis ? 'rgba(16, 20, 24, 0.88)' : 'rgba(16, 20, 24, 0.66)';
  ctx.strokeStyle = emphasis ? color : 'rgba(255,255,255,0.16)';
  ctx.lineWidth = emphasis ? 1.2 : 1;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 6);
  ctx.fill();
  ctx.stroke();

  if (iconKind) {
    const ix = bx + padX + 5;
    const iy = by + bh / 2;
    if (iconKind === 'plane') drawPlaneGlyph(ctx, ix, iy, 11, color);
    else if (iconKind === 'hsr') drawHsrGlyph(ctx, ix, iy - 0.5, 10.5, color);
    else drawClassicTrainGlyph(ctx, ix, iy - 0.5, 10.5, color);
  }

  ctx.fillStyle = emphasis ? '#f8fafc' : 'rgba(226, 232, 240, 0.86)';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, bx + padX + iconW, by + bh / 2 + 0.5);
  ctx.restore();
}

function projectFlightFractions(
  coords: Array<[number, number]>,
  fracs: number[],
  projectCoord: (coord: [number, number], altitudeMeters?: number) => Point2D | null,
  hasNativeFrame: boolean,
  peakMeters: number,
  liftPx: number,
): Array<Point2D | null> {
  if (hasNativeFrame) {
    return coords.map((c, i) => projectCoord(c, Math.sin(fracs[i] * Math.PI) * peakMeters));
  }
  return coords.map((c, i) => {
    const pt = projectCoord(c, 0);
    if (!pt) return null;
    return { x: pt.x, y: pt.y - Math.sin(fracs[i] * Math.PI) * liftPx };
  });
}

function splitFlightWithFractions(
  coords: Array<[number, number]>,
  progress: number,
): {
  doneCoords: Array<[number, number]>;
  doneFracs: number[];
  remCoords: Array<[number, number]>;
  remFracs: number[];
  point: [number, number];
} {
  const n = Math.max(1, coords.length - 1);
  const clamped = Math.max(0, Math.min(1, progress));
  const exactIndex = clamped * n;
  const idx = Math.min(n - 1, Math.floor(exactIndex));
  const localT = Math.max(0, Math.min(1, exactIndex - idx));
  const a = coords[idx];
  const b = coords[idx + 1] ?? a;
  const pt: [number, number] = [a[0] + (b[0] - a[0]) * localT, a[1] + (b[1] - a[1]) * localT];

  const doneCoords: Array<[number, number]> = [];
  const doneFracs: number[] = [];
  for (let i = 0; i <= idx; i++) {
    doneCoords.push(coords[i]);
    doneFracs.push(i / n);
  }
  doneCoords.push(pt);
  doneFracs.push(clamped);

  const remCoords: Array<[number, number]> = [pt];
  const remFracs: number[] = [clamped];
  for (let i = idx + 1; i < coords.length; i++) {
    remCoords.push(coords[i]);
    remFracs.push(i / n);
  }

  return { doneCoords, doneFracs, remCoords, remFracs, point: pt };
}

function headingAtSplit(doneRuns: Point2D[][], remRuns: Point2D[][], fallback: number): number {
  const lastDone = doneRuns[doneRuns.length - 1];
  if (lastDone && lastDone.length >= 2) {
    const a = lastDone[lastDone.length - 2];
    const b = lastDone[lastDone.length - 1];
    if (Math.hypot(b.x - a.x, b.y - a.y) > 0.5) return Math.atan2(b.y - a.y, b.x - a.x);
  }
  const firstRem = remRuns[0];
  if (firstRem && firstRem.length >= 2) {
    const a = firstRem[0];
    const b = firstRem[1];
    if (Math.hypot(b.x - a.x, b.y - a.y) > 0.5) return Math.atan2(b.y - a.y, b.x - a.x);
  }
  return fallback;
}

/**
 * Persistent non-blocking map layer for flights (3D great-circle arcs), HSR, and classic trains.
 * Projects directly via live ProjectionFrame.nativeFrame on Android (immune to DEM-stale drag flicker)
 * and MapHandle.toScreen on Web.
 *
 * Performance: Event-driven redraw coalesced via a single rAF on camera frames, plus a lightweight
 * throttled timer (~15fps only while a pulse/preview animation is visible; 0fps when static or hidden),
 * avoiding the old unconditional 60fps full-canvas loop and double-draw during map drag.
 */
export function TripMapOverlay({ map, trips, selectedId }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const startMsRef = useRef<number>(typeof performance !== 'undefined' ? performance.now() : 0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !trips.length) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const paths = new Map(
      trips.map((t) => [
        t.id,
        t.category === 'flight'
          ? sampleGreatCircle(t.from.coordinates, t.to.coordinates, 36)
          : [t.from.coordinates, ...(t.waypoints?.map((w) => w.coordinates) ?? []), t.to.coordinates],
      ]),
    );
    const distances = new Map(trips.map((t) => [t.id, greatCircleKm(t.from.coordinates, t.to.coordinates)]));

    let cachedMetas = new Map<string, TripDisplayMeta>();
    let lastMetaEpoch = 0;
    const getMetas = (nowEpoch: number) => {
      if (cachedMetas.size === 0 || nowEpoch - lastMetaEpoch >= 1000) {
        lastMetaEpoch = nowEpoch;
        cachedMetas = new Map(trips.map((t) => [t.id, computeTripMeta(t, trips, nowEpoch)]));
      }
      return cachedMetas;
    };

    let latestFrame: ProjectionFrame | null = null;
    let attachedHandle: MapHandle | null = null;
    let unwatch: (() => void) | null = null;
    let rafId = 0;
    let idleTimerId: ReturnType<typeof setTimeout> | null = null;
    let alive = true;

    const projectCoord = (
      renderer: MapHandle,
      coord: [number, number],
      altitudeMeters = 0,
    ): Point2D | null => {
      if (latestFrame?.nativeFrame) {
        const projected = projectWgs84(coord, latestFrame.nativeFrame, EMPTY_DEM, altitudeMeters);
        if (projected.status !== 'ready') return null;
        return { x: projected.value.x, y: projected.value.y };
      }
      return renderer.toScreen(coord);
    };

    const scheduleIdleRefresh = (needsAnimation: boolean) => {
      if (idleTimerId !== null) {
        clearTimeout(idleTimerId);
        idleTimerId = null;
      }
      if (!alive || (typeof document !== 'undefined' && document.hidden)) return;
      // 66ms (~15fps) for smooth breathing beacon when active/nearest; 10s clock tick when static.
      const delayMs = needsAnimation && !reducedMotion ? 66 : 10_000;
      idleTimerId = setTimeout(() => {
        idleTimerId = null;
        scheduleDraw();
      }, delayMs);
    };

    const draw = (nowMs: number) => {
      if (!alive) return;
      const renderer = map.current;
      if (!renderer) {
        scheduleIdleRefresh(false);
        return;
      }

      if (attachedHandle !== renderer) {
        unwatch?.();
        attachedHandle = renderer;
        unwatch = renderer.watchObjectProjection((frame) => {
          latestFrame = frame;
          scheduleDraw();
        });
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (w <= 0 || h <= 0) return;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const metas = getMetas(Date.now());
      const elapsedSec = (nowMs - startMsRef.current) / 1000;
      const ordered = [...trips].sort((a, b) => (a.id === selectedId ? 1 : b.id === selectedId ? -1 : 0));
      const drawnOriginKeys = new Set<string>();
      const hasNativeFrame = Boolean(latestFrame?.nativeFrame);
      let needsAnimation = false;

      for (const trip of ordered) {
        const meta = metas.get(trip.id)!;
        const coords = paths.get(trip.id)!;
        const groundRaw = coords.map((c) => projectCoord(renderer, c, 0));
        const groundRuns = splitValidRuns(groundRaw, w, h);
        if (!groundRuns.length) continue;

        const p0 = groundRaw[0];
        const p1 = groundRaw[groundRaw.length - 1];
        const isSelected = trip.id === selectedId;
        const isActive = meta.phase === 'active';
        const isArrived = meta.phase === 'arrived';
        const isNearest = meta.urgency === 'nearest';

        if (isActive || isNearest || (isSelected && !isArrived)) {
          needsAnimation = true;
        }

        if (trip.category === 'flight') {
          const peakMeters = Math.min(260_000, Math.max(45_000, (distances.get(trip.id) ?? 1000) * 110));
          const screenSpan = p0 && p1 ? Math.hypot(p1.x - p0.x, p1.y - p0.y) : 140;
          const liftPx = Math.min(110, Math.max(22, screenSpan * 0.24));
          const fullFracs = coords.map((_, i) => i / Math.max(1, coords.length - 1));
          const liftedRaw = projectFlightFractions(
            coords,
            fullFracs,
            (c, alt) => projectCoord(renderer, c, alt),
            hasNativeFrame,
            peakMeters,
            liftPx,
          );
          const liftedRuns = splitValidRuns(liftedRaw, w, h);
          if (!liftedRuns.length) continue;
          const mainRun = liftedRuns.reduce((best, run) => (run.length > best.length ? run : best), liftedRuns[0]);
          const alpha = isActive || isSelected ? 1 : isArrived ? 0.52 : isNearest ? 0.88 : 0.50;

          ctx.save();
          ctx.globalAlpha = alpha;

          // Ground great-circle shadow
          ctx.strokeStyle = 'rgba(0, 0, 0, 0.34)';
          ctx.lineWidth = isActive || isSelected ? 2.4 : 1.4;
          ctx.setLineDash([4, 4]);
          drawRuns(ctx, groundRuns);
          ctx.setLineDash([]);

          let vehiclePos: { x: number; y: number; angle: number };

          if (isActive) {
            const split = splitFlightWithFractions(coords, meta.progress);
            const doneRaw = projectFlightFractions(
              split.doneCoords,
              split.doneFracs,
              (c, alt) => projectCoord(renderer, c, alt),
              hasNativeFrame,
              peakMeters,
              liftPx,
            );
            const remRaw = projectFlightFractions(
              split.remCoords,
              split.remFracs,
              (c, alt) => projectCoord(renderer, c, alt),
              hasNativeFrame,
              peakMeters,
              liftPx,
            );
            const doneRuns = splitValidRuns(doneRaw, w, h);
            const remRuns = splitValidRuns(remRaw, w, h);

            // Remaining portion: translucent dashed arc
            if (remRuns.length) {
              ctx.save();
              ctx.globalAlpha = alpha * 0.45;
              ctx.strokeStyle = meta.color;
              ctx.lineWidth = isSelected ? 2.0 : 1.6;
              ctx.setLineDash([6, 5]);
              drawRuns(ctx, remRuns);
              ctx.setLineDash([]);
              ctx.restore();
            }

            // Completed portion: glowing solid arc
            if (doneRuns.length) {
              ctx.strokeStyle = 'rgba(254, 195, 67, 0.38)';
              ctx.lineWidth = isSelected ? 8.0 : 6.0;
              ctx.lineCap = 'round';
              drawRuns(ctx, doneRuns);

              ctx.strokeStyle = meta.color;
              ctx.lineWidth = isSelected ? 3.0 : 2.5;
              drawRuns(ctx, doneRuns);
            }

            const splitPt = doneRaw[doneRaw.length - 1] ?? remRaw[0];
            const fallbackSample = samplePolyline(mainRun, meta.progress);
            vehiclePos = splitPt
              ? { x: splitPt.x, y: splitPt.y, angle: headingAtSplit(doneRuns, remRuns, fallbackSample.angle) }
              : fallbackSample;

            // Live estimated beacon ring
            if (!reducedMotion) {
              const pulse = (elapsedSec / 2.2) % 1;
              ctx.beginPath();
              ctx.arc(vehiclePos.x, vehiclePos.y, 7 + pulse * 16, 0, Math.PI * 2);
              ctx.strokeStyle = `rgba(254, 195, 67, ${(1 - pulse) * 0.72})`;
              ctx.lineWidth = 1.6;
              ctx.stroke();
            }
          } else {
            // Soft outer glow for nearest or selected
            if ((isSelected || isNearest) && !isArrived) {
              ctx.strokeStyle = isNearest ? 'rgba(254, 195, 67, 0.36)' : 'rgba(147, 197, 253, 0.28)';
              ctx.lineWidth = isSelected ? 7.5 : 5;
              ctx.lineCap = 'round';
              drawRuns(ctx, liftedRuns);
            }

            // Main elevated 3D flight arc
            ctx.strokeStyle = meta.color;
            ctx.lineWidth = isSelected ? 2.8 : isNearest ? 2.3 : 1.6;
            if (!isNearest && !isSelected) ctx.setLineDash([6, 5]);
            drawRuns(ctx, liftedRuns);
            ctx.setLineDash([]);

            // Calm breathing departure pulse on nearest upcoming flight
            if (isNearest && !isArrived && p0 && !reducedMotion) {
              const pulse = (elapsedSec / 2.6) % 1;
              ctx.beginPath();
              ctx.arc(p0.x, p0.y, 4 + pulse * 18, 0, Math.PI * 2);
              ctx.strokeStyle = `rgba(254, 195, 67, ${(1 - pulse) * 0.65})`;
              ctx.lineWidth = 1.5;
              ctx.stroke();
            }

            const prog = isArrived
              ? 1
              : isNearest || isSelected
                ? calmProgress(elapsedSec, isNearest ? 12.0 : 14.5, isNearest ? 0.18 : 0.42, reducedMotion)
                : 0.52;
            vehiclePos = samplePolyline(mainRun, prog);
          }

          // Airport endpoints
          for (const pt of [p0, p1]) {
            if (!pt) continue;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, isActive || isSelected ? 4.2 : 3.2, 0, Math.PI * 2);
            ctx.fillStyle = meta.color;
            ctx.fill();
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 1.3;
            ctx.stroke();
          }

          drawJetIcon(
            ctx,
            vehiclePos.x,
            vehiclePos.y,
            vehiclePos.angle,
            meta.color,
            isActive ? 0.78 : isSelected ? 0.72 : isNearest ? 0.64 : 0.54,
          );

          // Mid-arc / live-estimated flight tag
          const tagAnchor = isActive ? vehiclePos : mainRun[Math.floor(mainRun.length / 2)];
          const cue = isActive
            ? meta.shortTimeCue
            : meta.isNearestUpcoming
              ? `${meta.shortTimeCue}(最近)`
              : meta.shortTimeCue;
          const labelText = isActive
            ? `${trip.code} ${cue}`
            : `${trip.code} ${meta.departTimeText}→${meta.arriveTimeText} · ${cue}`;
          drawLabelPill(
            ctx,
            w,
            h,
            tagAnchor.x,
            tagAnchor.y - 18,
            labelText,
            meta.color,
            isActive || isSelected || isNearest,
            'plane',
          );

          // Specific departure & arrival airport labels
          const originKey = `${trip.from.code ?? trip.from.short}`;
          if (p0 && (!drawnOriginKeys.has(originKey) || isSelected || isActive)) {
            drawnOriginKeys.add(originKey);
            drawLabelPill(ctx, w, h, p0.x, p0.y + 18, `${trip.from.name} ${meta.departTimeText}飞`, meta.color, isSelected || isNearest || isActive, 'plane');
          }
          if (p1) {
            drawLabelPill(ctx, w, h, p1.x, p1.y - 16, `${trip.to.name} ${meta.arriveTimeText}到`, meta.color, isSelected || isActive);
          }
          ctx.restore();
        } else {
          const isClassic = trip.category === 'classic';
          const mainRun = groundRuns.reduce((best, run) => (run.length > best.length ? run : best), groundRuns[0]);
          const alpha = isActive || isSelected ? 1 : isArrived ? 0.54 : 0.72;

          ctx.save();
          ctx.globalAlpha = alpha;

          let vehiclePt: Point2D;

          if (isActive) {
            const split = splitGeographicPath(coords, meta.progress);
            const doneRaw = split.completed.map((c) => projectCoord(renderer, c, 0));
            const remRaw = split.remaining.map((c) => projectCoord(renderer, c, 0));
            const doneRuns = splitValidRuns(doneRaw, w, h);
            const remRuns = splitValidRuns(remRaw, w, h);

            // Remaining rail track (softer dashed)
            if (remRuns.length) {
              ctx.save();
              ctx.globalAlpha = alpha * 0.42;
              ctx.strokeStyle = meta.color;
              ctx.lineWidth = isSelected ? 2.0 : 1.6;
              ctx.setLineDash([6, 5]);
              drawRuns(ctx, remRuns);
              ctx.setLineDash([]);
              ctx.restore();
            }

            // Completed rail track (solid glowing bed + crisp rail line)
            if (doneRuns.length) {
              ctx.strokeStyle = isClassic ? 'rgba(251, 146, 60, 0.36)' : 'rgba(56, 189, 248, 0.38)';
              ctx.lineWidth = isSelected ? 7.5 : 5.5;
              ctx.lineCap = 'round';
              ctx.lineJoin = 'round';
              drawRuns(ctx, doneRuns);

              ctx.strokeStyle = meta.color;
              ctx.lineWidth = isSelected ? 2.8 : 2.3;
              if (isClassic) ctx.setLineDash([7, 5]);
              drawRuns(ctx, doneRuns);
              ctx.setLineDash([]);
            }

            vehiclePt = doneRaw[doneRaw.length - 1] ?? remRaw[0] ?? samplePolyline(mainRun, meta.progress);

            if (!reducedMotion) {
              const pulse = (elapsedSec / 2.2) % 1;
              ctx.beginPath();
              ctx.arc(vehiclePt.x, vehiclePt.y, 10 + pulse * 14, 0, Math.PI * 2);
              ctx.strokeStyle = isClassic
                ? `rgba(251, 146, 60, ${(1 - pulse) * 0.7})`
                : `rgba(56, 189, 248, ${(1 - pulse) * 0.72})`;
              ctx.lineWidth = 1.6;
              ctx.stroke();
            }
          } else {
            // Track bed
            ctx.strokeStyle = isSelected
              ? (isClassic ? 'rgba(251, 146, 60, 0.34)' : 'rgba(56, 189, 248, 0.36)')
              : 'rgba(15, 23, 42, 0.72)';
            ctx.lineWidth = isSelected ? 7.0 : 4.5;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            drawRuns(ctx, groundRuns);

            // Track stroke
            ctx.strokeStyle = meta.color;
            ctx.lineWidth = isSelected ? 2.6 : 1.9;
            if (isClassic) ctx.setLineDash([7, 5]);
            drawRuns(ctx, groundRuns);
            ctx.setLineDash([]);

            if (isClassic) {
              ctx.strokeStyle = 'rgba(255,255,255,0.46)';
              ctx.lineWidth = 1.2;
              ctx.setLineDash([2, 10]);
              drawRuns(ctx, groundRuns);
              ctx.setLineDash([]);
            }

            const prog = isArrived
              ? 1
              : isSelected
                ? calmProgress(elapsedSec, isClassic ? 16.5 : 11.0, isClassic ? 0.25 : 0.14, reducedMotion)
                : 0.56;
            vehiclePt = samplePolyline(mainRun, prog);
          }

          // Station dots
          groundRaw.forEach((pt, idx) => {
            if (!pt) return;
            const isEnd = idx === 0 || idx === groundRaw.length - 1;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, isEnd ? 4 : 2.8, 0, Math.PI * 2);
            ctx.fillStyle = isEnd ? meta.color : '#f8fafc';
            ctx.fill();
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 1.2;
            ctx.stroke();
          });

          // Upright circular train pin badge (HSR or classic locomotive)
          drawTrainPinBadge(ctx, vehiclePt.x, vehiclePt.y, meta.color, isClassic, isSelected || isActive);

          const iconKind = isClassic ? 'classic' : 'hsr';
          if (isActive) {
            drawLabelPill(
              ctx,
              w,
              h,
              vehiclePt.x,
              vehiclePt.y - 20,
              `${trip.code} ${meta.shortTimeCue}`,
              meta.color,
              true,
              iconKind,
            );
          }
          const originKey = trip.from.short;
          if (p0 && (!drawnOriginKeys.has(originKey) || isSelected || isActive)) {
            drawnOriginKeys.add(originKey);
            drawLabelPill(ctx, w, h, p0.x - 18, p0.y + 18, `${trip.from.name} ${meta.departTimeText}开`, meta.color, isSelected || isActive, iconKind);
          }
          if (p1) {
            drawLabelPill(
              ctx,
              w,
              h,
              p1.x,
              p1.y + (isClassic ? -16 : 18),
              isActive
                ? `${trip.to.short} ${meta.arriveTimeText}到`
                : `${trip.code} ${trip.to.short} ${meta.arriveTimeText}到 · ${meta.shortTimeCue}`,
              meta.color,
              isSelected || isActive,
              iconKind,
            );
          }
          ctx.restore();
        }
      }

      scheduleIdleRefresh(needsAnimation);
    };

    const scheduleDraw = () => {
      if (!alive || rafId) return;
      rafId = requestAnimationFrame((nowMs) => {
        rafId = 0;
        draw(nowMs);
      });
    };

    const onVisibility = () => {
      if (!document.hidden) scheduleDraw();
      else if (idleTimerId !== null) {
        clearTimeout(idleTimerId);
        idleTimerId = null;
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    scheduleDraw();

    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', onVisibility);
      unwatch?.();
      if (rafId) cancelAnimationFrame(rafId);
      if (idleTimerId !== null) clearTimeout(idleTimerId);
    };
  }, [map, trips, selectedId]);

  if (!trips.length) return null;

  return (
    <div className="trip-map-overlay" aria-hidden="true">
      <canvas ref={canvasRef} className="trip-map-canvas" />
    </div>
  );
}
