import { metresBetween } from '../navigation/types.ts';
import { interpolateJourneyCoordinates, journeyBearing } from './journeyCamera.ts';
import { indexJourneyTurns, journeyCameraHeading } from './journeyHeadingProfile.ts';
import type { JourneyPlaybackModel, JourneyPlaybackSegment } from './journeyPlayback.ts';
import { shortestTurn } from './skyPoseMotion.ts';
import { earthPosition, type Vec3 } from './satelliteTerrainGeometry.ts';

const corridorM = 120;
type Station = { distanceM: number };

// Distances to Earth-centred chords stay local across longitude 180 and near the poles.
function projectFraction(point: Vec3, from: Vec3, delta: Vec3, squaredLength: number) {
  if (!squaredLength) return 0;
  const along = (point[0] - from[0]) * delta[0] + (point[1] - from[1]) * delta[1] + (point[2] - from[2]) * delta[2];
  return Math.max(0, Math.min(1, along / squaredLength));
}

function chord(from: Vec3, to: Vec3): Vec3 {
  return [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
}

// Douglas-Peucker on this connected segment only. Fall back to balanced splits
// after deep one-sided partitions to bound preprocessing on long jagged tracks.
function guideVertices(world: Vec3[], points: readonly Station[]) {
  const last = world.length - 1;
  const kept = [0, last];
  const pending = [[0, last, 0]];
  while (pending.length) {
    const [left, right, depth] = pending.pop()!;
    const from = world[left], delta = chord(from, world[right]);
    const length2 = delta[0] ** 2 + delta[1] ** 2 + delta[2] ** 2;
    let largest = 0;
    let pivot = -1;
    for (let i = left + 1; i < right; i++) {
      const point = world[i];
      const t = projectFraction(point, from, delta, length2);
      const error = (point[0] - from[0] - t * delta[0]) ** 2 + (point[1] - from[1] - t * delta[1]) ** 2 +
        (point[2] - from[2] - t * delta[2]) ** 2;
      if (error > largest) { largest = error; pivot = i; }
    }
    if (pivot < 0) continue;
    if (largest <= corridorM ** 2) {
      // A short deliberate hairpin can fit entirely inside the corridor. Keep it
      // when both sides make sustained progress along two distinct bearings.
      if (largest < 16 ** 2) continue;
      const inbound = chord(from, world[pivot]), outbound = chord(world[pivot], world[right]);
      const before = Math.hypot(...inbound), after = Math.hypot(...outbound);
      if (Math.min(before, after) < 40 || before < .94 * (points[pivot].distanceM - points[left].distanceM)
        || after < .94 * (points[right].distanceM - points[pivot].distanceM)) continue;
      const dot = inbound[0] * outbound[0] + inbound[1] * outbound[1] + inbound[2] * outbound[2];
      if (dot > .57 * before * after) continue;
    }
    if (depth >= 24) pivot = (left + right) >>> 1;
    kept.push(pivot);
    pending.push([left, pivot, depth + 1], [pivot, right, depth + 1]);
  }
  return kept.sort((a, b) => a - b);
}

function edgeAt(points: readonly Station[], distanceM: number) {
  let left = 0, right = points.length - 1;
  while (right - left > 1) {
    const mid = (left + right) >>> 1;
    if (points[mid].distanceM <= distanceM) left = mid;
    else right = mid;
  }
  return left;
}

function fractionAt(points: readonly Station[], edge: number, distanceM: number) {
  const start = points[edge].distanceM, end = points[edge + 1].distanceM;
  return end > start ? Math.min(1, Math.max(0, (distanceM - start) / (end - start))) : 0;
}

// Only yaw reads this guide. Time, distance, elevation, arrow, and world position
// still sample the original stations, including every metre inside a detour.
function buildJourneyDirectionGuide(segment: JourneyPlaybackSegment): (distanceM: number) => number {
  const points = segment.points;
  if (points.length < 2) return () => 0;
  const world = points.map(point => earthPosition(...point.coordinates, 0));
  const vertices = guideVertices(world, points);
  let length = 0;
  const guide = vertices.map((index, i) => {
    const coordinates = points[index].coordinates;
    if (i) length += metresBetween([...points[vertices[i - 1]].coordinates], [...coordinates]);
    return { coordinates, distanceM: length };
  });
  if (length < 1) {
    const first = points[0];
    const next = points.find(p => metresBetween([...first.coordinates], [...p.coordinates]) > 1);
    const heading = next ? journeyBearing(first.coordinates, next.coordinates) : 0;
    return () => heading;
  }

  const alongGuide = new Float64Array(points.length);
  for (let leg = 0; leg < vertices.length - 1; leg++) {
    const start = vertices[leg], end = vertices[leg + 1];
    const from = world[start], delta = chord(from, world[end]);
    const squared = delta[0] ** 2 + delta[1] ** 2 + delta[2] ** 2;
    const begin = guide[leg].distanceM, finish = guide[leg + 1].distanceM;
    let furthest = begin;
    for (let i = start; i <= end; i++) {
      const station = begin + (finish - begin) * projectFraction(world[i], from, delta, squared);
      furthest = Math.max(furthest, station);
      alongGuide[i] = furthest;
    }
    // Average the forward and backward monotone envelopes. Circling around a
    // corner then holds its guide station instead of repeatedly undoing a turn.
    let earliest = finish;
    for (let i = end; i >= start; i--) {
      const station = begin + (finish - begin) * projectFraction(world[i], from, delta, squared);
      earliest = Math.min(earliest, station);
      alongGuide[i] = (earliest + alongGuide[i]) / 2;
    }
  }
  const legs = guide.filter((p, i) => i === 0 || p.distanceM > guide[i - 1].distanceM);
  const turns = indexJourneyTurns(legs);
  const radius = Math.min(480, Math.max(30, length * .22));
  return distanceM => {
    const sourceEdge = edgeAt(points, distanceM);
    const amount = fractionAt(points, sourceEdge, distanceM);
    const station = alongGuide[sourceEdge] + (alongGuide[sourceEdge + 1] - alongGuide[sourceEdge]) * amount;
    const leg = edgeAt(legs, station);
    const from = legs[leg].coordinates, to = legs[leg + 1].coordinates;
    const fraction = fractionAt(legs, leg, station);
    const raw = fraction >= 1 ? (journeyBearing(to, from) + 180) % 360 :
      journeyBearing(interpolateJourneyCoordinates(from, to, fraction), to);
    return journeyCameraHeading(turns, station, raw, radius);
  };
}

const guides = new WeakMap<JourneyPlaybackSegment, (distanceM: number) => number>();

export function journeyDirectionGuide(segment: JourneyPlaybackSegment) {
  let guide = guides.get(segment);
  if (!guide) {
    guide = buildJourneyDirectionGuide(segment);
    guides.set(segment, guide);
  }
  return guide;
}

const maxYawDegreesPerSecond = 48;

/** Build one continuous yaw track across the entire replay, including the instant
 * when the actor switches GPS segments. The angular limit is in playback time.
 * Direct seeks and video frames read the same curve without relying on the previous draw. */
export function journeyPlaybackYaw(model: JourneyPlaybackModel, seconds: number) {
  const intervals = Math.max(256, Math.min(4096, Math.ceil(model.totalDistanceM / 2)));
  const stationStep = model.totalDistanceM / intervals;
  const maxStep = seconds * maxYawDegreesPerSecond / intervals;
  const upper = new Float64Array(intervals + 1);
  const lower = new Float64Array(intervals + 1);
  let segmentIndex = 0;
  let angle = 0;
  for (let i = 0; i <= intervals; i++) {
    const station = i * stationStep;
    while (segmentIndex + 1 < model.segments.length && station > model.segments[segmentIndex].endDistanceM)
      segmentIndex++;
    const heading = journeyDirectionGuide(model.segments[segmentIndex])(station);
    angle = i === 0 ? heading : angle + shortestTurn(angle, heading);
    upper[i] = lower[i] = angle;
  }
  // The upper and lower envelopes anticipate and finish each turn symmetrically.
  // Their midpoint follows unchanged bearings and limits both directions of rotation.
  for (let i = 1; i <= intervals; i++) {
    upper[i] = Math.max(upper[i], upper[i - 1] - maxStep);
    lower[i] = Math.min(lower[i], lower[i - 1] + maxStep);
  }
  for (let i = intervals - 1; i >= 0; i--) {
    upper[i] = Math.max(upper[i], upper[i + 1] - maxStep);
    lower[i] = Math.min(lower[i], lower[i + 1] + maxStep);
  }
  const knot = (i: number) => {
    const index = Math.max(0, Math.min(intervals, i));
    return (upper[index] + lower[index]) * .5;
  };
  return (distanceM: number) => {
    const station = Math.max(0, Math.min(intervals, distanceM / stationStep));
    const i = Math.floor(station), t = station - i, u = 1 - t;
    // The cubic B-spline preserves the slope bound and continuous angular velocity at every knot.
    const heading = (u**3 * knot(i - 1) + (4 - 6*t*t + 3*t**3) * knot(i)
      + (4 - 6*u*u + 3*u**3) * knot(i + 1) + t**3 * knot(i + 2)) / 6;
    return (heading % 360 + 360) % 360;
  };
}
