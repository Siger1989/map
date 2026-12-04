import { visibleRouteSamples } from './journeyRouteStrips.ts';
export { visibleRouteSamples as routeSamples, upcomingRouteFocus as routeImageryFocus } from './journeyRouteStrips.ts';
import type { JourneyPlaybackFrame, JourneyPlaybackModel } from './journeyPlayback';
import { earthAxis, earthPosition, type Vec3 } from './satelliteTerrainGeometry.ts';

export interface JourneyTerrainRoute { model: JourneyPlaybackModel; frame: JourneyPlaybackFrame }
export type HeightAt = (lng: number, lat: number) => number | null;
export interface RouteProjection {
  eye: Vec3;
  right: Vec3;
  up: Vec3;
  forward: Vec3;
  tanX: number;
  tanY: number;
  near: number;
  far: number;
  width: number;
  height: number;
}
function project(world: Vec3, view: RouteProjection) {
  const relative = world.map((value, i) => value - view.eye[i]);
  const dot = (axis: Vec3) => relative[0] * axis[0] + relative[1] * axis[1] + relative[2] * axis[2];
  return { x: dot(view.right) / view.tanX, y: dot(view.up) / view.tanY, z: dot(view.forward) };
}

function ndc(p: ReturnType<typeof project>, { near, far }: RouteProjection): Vec3 {
  return [p.x / p.z, p.y / p.z, (far + near) / (far - near) - 2 * near * far / ((far - near) * p.z)];
}

function clipNear(a: ReturnType<typeof project>, b: ReturnType<typeof project>, near: number) {
  if (a.z < near && b.z < near) return null;
  const clamp = (p: typeof a, q: typeof a) => {
    if (p.z >= near) return p;
    const t = (near - p.z) / (q.z - p.z);
    return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, z: near };
  };
  return [clamp(a, b), clamp(b, a)] as const;
}

function strip(vertices: number[], a: Vec3, b: Vec3, width: number, view: RouteProjection) {
  const dx = (b[0] - a[0]) * view.width;
  const dy = (b[1] - a[1]) * view.height;
  const length = Math.hypot(dx, dy);
  if (length < .001) return;
  const x = -dy / length * width / view.width;
  const y = dx / length * width / view.height;
  vertices.push(a[0]+x,a[1]+y,a[2], a[0]-x,a[1]-y,a[2], b[0]+x,b[1]+y,b[2],
    b[0]+x,b[1]+y,b[2], a[0]-x,a[1]-y,a[2], b[0]-x,b[1]-y,b[2]);
}

export interface JourneyRouteColorRun {
  color: string;
  past: number[];
  future: number[];
}

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

function dot3(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross3(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function normalize3(v: Vec3): Vec3 {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}

export function buildJourneyRouteOverlay(route: JourneyTerrainRoute, view: RouteProjection, heightAt: HeightAt, subjectAltitude: number | null) {
  const past: number[] = [], future: number[] = [], casing: number[] = [];
  const colorRuns: JourneyRouteColorRun[] = [];
  const colorBuckets = new Map<string, JourneyRouteColorRun>();
  let previous: ReturnType<typeof project> | null = null;
  let previousSegment = -1;
  for (const { coordinate: [lng,lat], distance, segmentIndex, color } of visibleRouteSamples(route)) {
    if (segmentIndex !== previousSegment) previous = null;
    previousSegment = segmentIndex;
    const ground = heightAt(lng,lat);
    const current = ground === null ? null : project(earthPosition(lng,lat,ground+1.25),view);
    if (previous && current) {
      const endpoints=clipNear(previous,current,view.near);
      if(endpoints){
        const a=ndc(endpoints[0],view), b=ndc(endpoints[1],view);
        strip(casing,a,b,8,view);
        const isPast = distance <= route.frame.distanceM;
        strip(isPast ? past : future, a, b, 4.5, view);
        if (color && HEX_COLOR.test(color)) {
          const normalized = color.toLowerCase();
          let bucket = colorBuckets.get(normalized);
          if (!bucket) {
            bucket = { color: normalized, past: [], future: [] };
            colorBuckets.set(normalized, bucket);
            colorRuns.push(bucket);
          }
          strip(isPast ? bucket.past : bucket.future, a, b, 4.5, view);
        }
      }
    }
    previous=current;
  }
  let outline: number[] = [],
    arrow: number[] = [],
    arrowGlowMid: number[] = [],
    arrowBaseFacet: number[] = [],
    arrowLeftFacet: number[] = [],
    arrowCoreHighlight: number[] = [];
  if (subjectAltitude !== null) {
    const [lng, lat] = route.frame.coordinates;
    const centerWorld = earthPosition(lng, lat, subjectAltitude + 3.0);
    const headingDeg = route.frame.arrowHeadingDeg ?? 0;
    const fwd = earthAxis(lng, lat, headingDeg, 0);
    const right = earthAxis(lng, lat, headingDeg + 90, 0);
    let up = normalize3(cross3(right, fwd));
    if (dot3(up, centerWorld) < 0) up = [-up[0], -up[1], -up[2]];

    const dist = Math.hypot(
      centerWorld[0] - view.eye[0],
      centerWorld[1] - view.eye[1],
      centerWorld[2] - view.eye[2],
    );
    const scale = Math.max(4.5, Math.min(42, dist * 0.036));
    const pt = (along: number, across: number, elevate: number): Vec3 => [
      centerWorld[0] + fwd[0] * (along * scale) + right[0] * (across * scale) + up[0] * (elevate * scale),
      centerWorld[1] + fwd[1] * (along * scale) + right[1] * (across * scale) + up[1] * (elevate * scale),
      centerWorld[2] + fwd[2] * (along * scale) + right[2] * (across * scale) + up[2] * (elevate * scale),
    ];

    const tipW = pt(+1.25, 0, +0.06);
    const ridgePeakW = pt(+0.05, 0, +0.44);
    const leftWingW = pt(-0.88, -0.78, +0.02);
    const rightWingW = pt(-0.88, +0.78, +0.02);
    const tailNotchW = pt(-0.34, 0, +0.16);
    const baseCenterW = pt(-0.12, 0, -0.06);

    const glowOutTipW = pt(+1.25 * 1.72, 0, -0.04);
    const glowOutLeftW = pt(-0.88 * 1.72, -0.78 * 1.72, -0.04);
    const glowOutRightW = pt(-0.88 * 1.72, +0.78 * 1.72, -0.04);
    const glowOutNotchW = pt(-0.34 * 1.72, 0, -0.04);

    const glowMidTipW = pt(+1.25 * 1.30, 0, -0.02);
    const glowMidLeftW = pt(-0.88 * 1.30, -0.78 * 1.30, -0.02);
    const glowMidRightW = pt(-0.88 * 1.30, +0.78 * 1.30, -0.02);
    const glowMidNotchW = pt(-0.34 * 1.30, 0, -0.02);

    const ridgeLeftW = pt(+0.05, -0.055, +0.445);
    const ridgeRightW = pt(+0.05, +0.055, +0.445);
    const notchLeftW = pt(-0.34, -0.04, +0.165);
    const notchRightW = pt(-0.34, +0.04, +0.165);

    const worldVerts = [
      tipW, ridgePeakW, leftWingW, rightWingW, tailNotchW, baseCenterW,
      glowOutTipW, glowOutLeftW, glowOutRightW, glowOutNotchW,
      glowMidTipW, glowMidLeftW, glowMidRightW, glowMidNotchW,
      ridgeLeftW, ridgeRightW, notchLeftW, notchRightW,
    ];
    const centerProj = project(centerWorld, view);
    const projectedVerts = worldVerts.map((v) => project(v, view));
    if (centerProj.z > view.near && projectedVerts.every((p) => p.z > view.near)) {
      const [cx, cy] = ndc(centerProj, view);
      if (Math.abs(cx) < 1.12 && Math.abs(cy) < 1.12) {
        const [
          tip, ridgePeak, leftWing, rightWing, tailNotch, baseCenter,
          glowOutTip, glowOutLeft, glowOutRight, glowOutNotch,
          glowMidTip, glowMidLeft, glowMidRight, glowMidNotch,
          ridgeLeft, ridgeRight, notchLeft, notchRight,
        ] = projectedVerts.map((p) => ndc(p, view));

        const tris = (...list: readonly (readonly [Vec3, Vec3, Vec3])[]): number[] => {
          const out: number[] = [];
          for (const [a, b, c] of list) out.push(...a, ...b, ...c);
          return out;
        };

        outline = tris(
          [glowOutTip, glowOutLeft, glowOutNotch],
          [glowOutTip, glowOutNotch, glowOutRight],
        );
        arrowGlowMid = tris(
          [glowMidTip, glowMidLeft, glowMidNotch],
          [glowMidTip, glowMidNotch, glowMidRight],
        );
        arrowBaseFacet = tris(
          [tip, leftWing, baseCenter],
          [tip, baseCenter, rightWing],
          [baseCenter, leftWing, tailNotch],
          [baseCenter, tailNotch, rightWing],
        );
        arrowLeftFacet = tris(
          [tip, ridgePeak, leftWing],
          [ridgePeak, tailNotch, leftWing],
        );
        arrow = tris(
          [tip, rightWing, ridgePeak],
          [ridgePeak, rightWing, tailNotch],
        );
        arrowCoreHighlight = tris(
          [tip, ridgeLeft, ridgeRight],
          [ridgeLeft, notchLeft, notchRight],
          [ridgeLeft, notchRight, ridgeRight],
        );
      }
    }
  }
  const result = { past, future, casing, outline, arrow } as {
    past: number[];
    future: number[];
    casing: number[];
    outline: number[];
    arrow: number[];
    colorRuns: JourneyRouteColorRun[];
    arrowGlowMid: number[];
    arrowBaseFacet: number[];
    arrowLeftFacet: number[];
    arrowCoreHighlight: number[];
  };
  Object.defineProperty(result, 'colorRuns', { value: colorRuns, enumerable: false });
  Object.defineProperty(result, 'arrowGlowMid', { value: arrowGlowMid, enumerable: false });
  Object.defineProperty(result, 'arrowBaseFacet', { value: arrowBaseFacet, enumerable: false });
  Object.defineProperty(result, 'arrowLeftFacet', { value: arrowLeftFacet, enumerable: false });
  Object.defineProperty(result, 'arrowCoreHighlight', { value: arrowCoreHighlight, enumerable: false });
  return result;
}
