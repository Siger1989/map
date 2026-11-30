import { metresBetween } from '../navigation/types.ts';
import { interpolateJourneyCoordinates, journeyBearing } from './journeyCamera.ts';
import { shortestTurn } from './skyPoseMotion.ts';
import type { JourneyPlaybackSegment, SkyJourneyCoordinate } from './journeyPlayback.ts';

export type JourneyViewMode = 'follow' | 'north';

export interface JourneyCameraSample {
  coordinates: SkyJourneyCoordinate;
  headingDeg: number;
  cameraHoldStationM?: number;
  cameraHoldWeight?: number;
  cameraHoldRadiusM?: number;
}

interface LoopAnchor {
  startM: number;
  endM: number;
  coordinates: SkyJourneyCoordinate;
  headingDeg: number;
  holdStationM: number;
  radiusM: number;
}

const MIN_LOOP_ARC_M = 24;
const MAX_LOOP_ARC_M = 480;
const MIN_LOOP_TURN_DEG = 250;
const ANCHOR_STEP_M = 9;
const LOOP_TRANSITION_M = 24;
const MAX_LOOP_RADIUS_M = 45;
const LOOP_CENTER_TOLERANCE_M = 16;
const DEG = 180 / Math.PI;
const loopProfiles = new WeakMap<JourneyPlaybackSegment, readonly LoopAnchor[]>();

function interpolateHeading(from: number, to: number, weight: number) {
  return (from + shortestTurn(from, to) * weight + 360) % 360;
}

function detectLoops(segment: JourneyPlaybackSegment): readonly LoopAnchor[] {
  const points = segment.points;
  if (points.length < 4) return [];
  const headings = new Array<number>(points.length);
  for (let i = 0; i < points.length - 1; i++) headings[i] = journeyBearing(points[i].coordinates, points[i + 1].coordinates);
  headings[points.length - 1] = headings[points.length - 2];

  // Prefix signed turns make each anchor-to-endpoint check constant time.
  const turnPrefix = new Float64Array(points.length);
  const absoluteTurnPrefix = new Float64Array(points.length);
  for (let i = 1; i < points.length; i++) {
    const turn = shortestTurn(headings[i - 1], headings[i]);
    turnPrefix[i] = turnPrefix[i - 1] + turn;
    absoluteTurnPrefix[i] = absoluteTurnPrefix[i - 1] + Math.abs(turn);
  }

  const loops: LoopAnchor[] = [];
  let nextAnchorAt = points[0].distanceM;
  for (let start = 0; start < points.length - 3; start++) {
    const anchor = points[start];
    if (anchor.distanceM + 0.001 < nextAnchorAt) continue;
    nextAnchorAt = anchor.distanceM + ANCHOR_STEP_M;
    let maxExcursion = 0;
    let bestEnd = -1;
    let bestNet = Number.POSITIVE_INFINITY;
    const firstEnd = start + 2;
    for (let end = firstEnd; end < points.length; end++) {
      const span = points[end].distanceM - anchor.distanceM;
      const net = metresBetween([...anchor.coordinates], [...points[end].coordinates]);
      maxExcursion = Math.max(maxExcursion, net);
      if (maxExcursion > MAX_LOOP_RADIUS_M) break;
      if (span < MIN_LOOP_ARC_M) continue;
      if (span > MAX_LOOP_ARC_M) break;
      const turn = turnPrefix[end] - turnPrefix[start];
      const absoluteTurn = absoluteTurnPrefix[end] - absoluteTurnPrefix[start];
      if (Math.abs(turn) < MIN_LOOP_TURN_DEG && absoluteTurn < MIN_LOOP_TURN_DEG * 1.35) continue;
      if (net > Math.min(LOOP_CENTER_TOLERANCE_M, Math.max(10, span * 0.05))) continue;
      // Prefer the strongest closure, not the first point in a wide near-return window.
      if (net < bestNet) {
        bestNet = net;
        bestEnd = end;
      }
    }
    if (bestEnd < 0) continue;

    // Keep a single anchor and entry yaw across repeated laps/figure-eights around it.
    // Closure checks remain pinned to this segment-local entry point.
    let heldEnd = bestEnd;
    let departureStartM: number | null = null;
    let departureWindowStart = bestEnd;
    for (let repeat = bestEnd + 1; repeat < points.length; repeat++) {
      const repeatedNet = metresBetween([...anchor.coordinates], [...points[repeat].coordinates]);
      if (repeatedNet > MAX_LOOP_RADIUS_M) {
        departureStartM ??= points[repeat].distanceM;
        if (repeatedNet > MAX_LOOP_RADIUS_M + 8 && points[repeat].distanceM - departureStartM >= 16) break;
        continue;
      }
      departureStartM = null;
      while (departureWindowStart + 1 < repeat && points[repeat].distanceM - points[departureWindowStart + 1].distanceM >= 16) {
        departureWindowStart++;
      }
      const directedWindowM = points[repeat].distanceM - points[departureWindowStart].distanceM;
      const directedWindowTurn = absoluteTurnPrefix[repeat] - absoluteTurnPrefix[departureWindowStart];
      const directedWindowNet = metresBetween([...points[departureWindowStart].coordinates], [...points[repeat].coordinates]);
      if (directedWindowM >= 15 && directedWindowNet >= 12 && directedWindowTurn < 40) break;
      // Once a real compact loop is detected, keep the same lock for as long as
      // the route remains in that spatial zone. A non-integral final lap need not
      // make one more full turn before the recording ends.
      heldEnd = repeat;
    }
    const inboundStartM = Math.max(segment.startDistanceM, anchor.distanceM - 24);
    const inboundSpanM = anchor.distanceM - inboundStartM;
    const outboundStartM = points[heldEnd].distanceM;
    const outboundEndM = Math.min(segment.endDistanceM, outboundStartM + 24);
    const outboundSpanM = outboundEndM - outboundStartM;
    const outboundStart = points[heldEnd].coordinates;
    const outboundEnd = coordinatesAt(segment, outboundEndM);
    const outboundNetM = metresBetween([...outboundStart], [...outboundEnd]);
    const hasMeaningfulExit = outboundSpanM >= 6 && outboundNetM >= outboundSpanM * .35;
    const entryHeading = inboundSpanM >= 6
      ? journeyBearing(coordinatesAt(segment, inboundStartM), anchor.coordinates)
      : hasMeaningfulExit
        ? journeyBearing(outboundStart, outboundEnd)
        : headings[start];
    const heldRegion = summarizeHeldRegion(segment, start, heldEnd, anchor.coordinates);
    loops.push({
      startM: anchor.distanceM,
      endM: points[heldEnd].distanceM,
      coordinates: heldRegion.center,
      headingDeg: entryHeading,
      holdStationM: heldRegion.holdStationM,
      radiusM: heldRegion.radiusM,
    });
    // Do not create nested locks from other anchors inside the same spatially compact region.
    nextAnchorAt = points[heldEnd].distanceM + ANCHOR_STEP_M;
    start = heldEnd;
  }
  return loops;
}

function loopsFor(segment: JourneyPlaybackSegment) {
  const cached = loopProfiles.get(segment);
  if (cached) return cached;
  const loops = detectLoops(segment);
  loopProfiles.set(segment, loops);
  return loops;
}

function smoothstep(value: number) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

function coordinatesAt(segment: JourneyPlaybackSegment, stationM: number): SkyJourneyCoordinate {
  const points = segment.points;
  let low = 0, high = points.length - 1;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (points[middle].distanceM < stationM) low = middle + 1;
    else high = middle;
  }
  const right = low;
  if (right <= 0) return points[0].coordinates;
  const from = points[right - 1], to = points[right];
  const span = to.distanceM - from.distanceM;
  return span > 0 ? interpolateJourneyCoordinates(from.coordinates, to.coordinates, (stationM - from.distanceM) / span) : to.coordinates;
}

function summarizeHeldRegion(segment: JourneyPlaybackSegment, start: number, end: number, anchor: SkyJourneyCoordinate) {
  const cosLatitude = Math.max(.01, Math.cos(anchor[1] / DEG));
  let minX = 0, maxX = 0, minY = 0, maxY = 0;
  for (let i = start; i <= end; i++) {
    const [longitude, latitude] = segment.points[i].coordinates;
    const deltaLongitude = ((longitude - anchor[0] + 540) % 360) - 180;
    const x = deltaLongitude * cosLatitude * 111_320;
    const y = (latitude - anchor[1]) * 111_320;
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  const center: SkyJourneyCoordinate = [
    anchor[0] + (minX + maxX) * .5 / (cosLatitude * 111_320),
    anchor[1] + (minY + maxY) * .5 / 111_320,
  ];
  let holdStationM = segment.points[start].distanceM;
  let nearest = Number.POSITIVE_INFINITY;
  let radiusM = 0;
  for (let i = start; i <= end; i++) {
    const distance = metresBetween([...center], [...segment.points[i].coordinates]);
    radiusM = Math.max(radiusM, distance);
    if (distance < nearest) {
      nearest = distance;
      holdStationM = segment.points[i].distanceM;
    }
  }
  return { center, holdStationM, radiusM: Math.min(MAX_LOOP_RADIUS_M, radiusM) };
}

function followChordHeading(segment: JourneyPlaybackSegment, stationM: number, baseHeading: number, windowM: number) {
  const beforeM = Math.max(segment.startDistanceM, stationM - windowM);
  const afterM = Math.min(segment.endDistanceM, stationM + windowM);
  const span = afterM - beforeM;
  if (span < 1) return baseHeading;
  const before = coordinatesAt(segment, beforeM), after = coordinatesAt(segment, afterM);
  const chordLength = metresBetween([...before], [...after]);
  if (chordLength < 1) return baseHeading;
  const quality = chordLength / span;
  const weight = smoothstep((quality - 0.16) / 0.62);
  if (weight <= 0) return baseHeading;
  return interpolateHeading(baseHeading, journeyBearing(before, after), weight);
}

/** Stabilizes only the camera target and yaw; the playback actor remains on the source route. */
export function createJourneyFollowSampler(segment: JourneyPlaybackSegment, headingWindowM = 24) {
  return (distanceM: number, base: JourneyCameraSample): JourneyCameraSample => sampleJourneyFollow(segment, distanceM, base, headingWindowM);
}

export function sampleJourneyFollow(segment: JourneyPlaybackSegment, distanceM: number, base: JourneyCameraSample, headingWindowM = 24): JourneyCameraSample {
  const followBase = { ...base, headingDeg: followChordHeading(segment, distanceM, base.headingDeg, headingWindowM) };
  for (const loop of loopsFor(segment)) {
    const transition = Math.min(LOOP_TRANSITION_M, (loop.endM - loop.startM) * 0.2);
    const enterStart = loop.startM - transition;
    const leaveEnd = loop.endM + transition;
    if (distanceM < enterStart) break;
    if (distanceM > leaveEnd) continue;
    const enterWeight = distanceM < loop.startM ? smoothstep((distanceM - enterStart) / transition) : 1;
    const exitWeight = distanceM > loop.endM ? 1 - smoothstep((distanceM - loop.endM) / transition) : 1;
    const weight = Math.min(enterWeight, exitWeight);
    if (weight <= 0) continue;
    return {
      coordinates: interpolateJourneyCoordinates(followBase.coordinates, loop.coordinates, weight),
      headingDeg: interpolateHeading(followBase.headingDeg, loop.headingDeg, weight),
      cameraHoldStationM: loop.holdStationM,
      cameraHoldWeight: weight,
      cameraHoldRadiusM: loop.radiusM,
    };
  }
  return followBase;
}
