import { metresBetween, type PlannedRoute } from "../navigation/types.ts";
import type { ManualTrack } from "../tracks/drawing.ts";
import { normalizeTrackStyle } from "../tracks/style.ts";
import { interpolateJourneyCoordinates, journeyBearing, journeyDestination, JOURNEY_CAMERA_NORTH_DEG, JOURNEY_CAMERA_HEIGHT_M, JOURNEY_CAMERA_LAG_M, limitCameraOffset, normalizeJourneyCameraDistance } from "./journeyCamera.ts";
import { createJourneyGimbal, JOURNEY_GIMBAL_RADIUS_SECONDS } from "./journeyGimbal.ts";
import { indexJourneyTurns, journeyCameraHeading, type JourneyTurn } from "./journeyHeadingProfile.ts";
import { journeyPlaybackYaw } from './journeyDirectionGuide.ts';
import { sampleJourneyFollow, type JourneyCameraSample, type JourneyViewMode } from "./journeyCameraMode.ts";
export type { JourneyViewMode } from './journeyCameraMode.ts';

export type SkyJourneyCoordinate = readonly [longitude: number, latitude: number];

export interface SkyJourneyPoint {
  coordinates: SkyJourneyCoordinate;
  elevationM?: number | null;
  timeMs?: number | null;
  edgeColor?: string | null;
}

export interface SkyJourney {
  name: string;
  segments: readonly (readonly SkyJourneyPoint[])[];
  durationSeconds?: number;
  defaultColor?: string | null;
}

interface JourneyPlaybackPoint extends SkyJourneyPoint {
  distanceM: number;
}

export interface JourneyPlaybackSegment {
  points: readonly JourneyPlaybackPoint[];
  turns: readonly JourneyTurn[];
  startDistanceM: number;
  endDistanceM: number;
}

export interface JourneyPlaybackModel {
  totalDistanceM: number;
  segments: readonly JourneyPlaybackSegment[];
  pointCount: number;
}

export interface JourneyPlaybackFrame {
  coordinates: [number, number];
  elevationM: number | null;
  timeMs: number | null;
  distanceM: number;
  segmentIndex: number;
  headingDeg: number | null;
  arrowHeadingDeg: number | null;
  cameraHeadingDeg: number;
  viewMode: JourneyViewMode;
  cameraTarget: SkyJourneyCoordinate;
  cameraHoldStationM?: number;
  /** 0..1: blend terrain/camera framing from the moving actor to cameraHoldStationM. */
  cameraHoldWeight?: number;
  /** Radius of the held loop region, so the camera solver can account for subject framing. */
  cameraHoldRadiusM?: number;
  lookAt: [number, number];
  lookAtElevationM: number | null;
  cameraCoordinates: [number, number];
  cameraElevationM: number | null;
  cameraHeightM: number;
  cameraLagM: number;
  cameraTurnRadiusM: number;
  cameraMotion?: JourneyCameraMotion;
}

interface JourneyCameraMotion {
  followHeadingAt?: (distanceM: number) => number;
  followEdgeWeight?: (segment: JourneyPlaybackSegment, distanceM: number) => number;
  metresPerSecond: number;
  sample(segment: JourneyPlaybackSegment, distanceM: number): JourneyCameraSample;
}

export interface JourneyPlaybackSettings {
  lookAheadM?: number;
  cameraLagM?: number;
  cameraHeightM?: number;
  turnRadiusM?: number;
  cameraMotion?: JourneyCameraMotion;
  viewMode?: JourneyViewMode;
}

export const SKY_JOURNEY_EVENT = "shantu:sky-journey";

export function requestSkyJourney(journey: SkyJourney) {
  window.dispatchEvent(new CustomEvent<SkyJourney>(SKY_JOURNEY_EVENT, { detail: journey }));
}


function normalizeHexColor(color: string | null | undefined): string | null {
  return typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color) ? color.toLowerCase() : null;
}

export function journeyEdgeColorAt(segment: JourneyPlaybackSegment, stationM: number): string | null {
  const { points } = segment;
  if (!points.length) return null;
  if (points.length === 1) return points[0].edgeColor ?? null;
  if (stationM <= segment.startDistanceM) return points[0].edgeColor ?? null;
  if (stationM >= segment.endDistanceM) return points[points.length - 2].edgeColor ?? null;
  let lo = 0;
  let hi = points.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >>> 1;
    if (points[mid].distanceM <= stationM) lo = mid;
    else hi = mid - 1;
  }
  const index = Math.min(lo, points.length - 2);
  return points[index].edgeColor ?? null;
}

export function savedTrackSkyJourney(track: ManualTrack): SkyJourney {
  const hasStyleColor = !!normalizeHexColor(track.style?.color);
  const hasEdgeColors = Array.isArray(track.edgeColors) &&
    track.edgeColors.some(row => Array.isArray(row) && row.some(c => normalizeHexColor(c) !== null));
  const defaultColor = hasStyleColor || hasEdgeColors
    ? normalizeTrackStyle(track.style).color
    : null;
  return {
    name: track.name,
    ...(defaultColor ? { defaultColor } : {}),
    segments: track.segments.map((segment, part) => segment.map((coordinates, index) => {
      const edgeColor = defaultColor
        ? (index < segment.length - 1
            ? normalizeHexColor(track.edgeColors?.[part]?.[index]) ?? defaultColor
            : index > 0
              ? normalizeHexColor(track.edgeColors?.[part]?.[index - 1]) ?? defaultColor
              : defaultColor)
        : null;
      return {
        coordinates,
        elevationM: track.samples?.[part]?.[index]?.altitude ?? null,
        timeMs: track.samples?.[part]?.[index]?.time ?? null,
        ...(edgeColor ? { edgeColor } : {}),
      };
    })),
  };
}

export function plannedRouteSkyJourney(route: PlannedRoute, name: string): SkyJourney {
  const defaultColor = normalizeHexColor(route.style?.color);
  const segments: SkyJourneyPoint[][] = [];
  const sources = route.segments?.length
    ? route.segments
    : (route.roadLegs?.length ? route.roadLegs : [route.coordinates]).map(coordinates => ({ kind: "road", coordinates }));
  let previous: SkyJourneyPoint[] | undefined;
  const toPoint = (coordinates: SkyJourneyCoordinate): SkyJourneyPoint =>
    defaultColor ? { coordinates, edgeColor: defaultColor } : { coordinates };
  for (const source of sources) {
    // Temporary direct connections between disconnected saved tracks are not traversed.
    if (route.geometryKind === "track" && source.kind === "access") {
      previous = undefined;
      continue;
    }
    const first = source.coordinates[0];
    if (!first) continue;
    const last = previous?.at(-1)?.coordinates;
    if (previous && last && first[0] === last[0] && first[1] === last[1]) {
      previous.push(...source.coordinates.slice(1).map(toPoint));
    } else {
      previous = source.coordinates.map(toPoint);
      segments.push(previous);
    }
  }
  return {
    name: route.name?.trim() || name,
    segments,
    durationSeconds: route.duration,
    ...(defaultColor ? { defaultColor } : {}),
  };
}

function isValidPoint(point: SkyJourneyPoint): boolean {
  const [lon, lat] = point.coordinates;
  return Number.isFinite(lon) && Number.isFinite(lat) && Math.abs(lon) <= 180 && Math.abs(lat) <= 90;
}

export function createJourneyPlayback(journey: SkyJourney): JourneyPlaybackModel {
  const segments: JourneyPlaybackSegment[] = [];
  let totalDistanceM = 0;
  let pointCount = 0;
  for (const segment of journey.segments) {
    let points: JourneyPlaybackPoint[] = [];
    let startDistanceM = totalDistanceM;
    const finishSegment = () => {
      if (points.length) segments.push({ points, turns: indexJourneyTurns(points), startDistanceM, endDistanceM: totalDistanceM });
      points = [];
      startDistanceM = totalDistanceM;
    };

    for (const point of segment) {
      if (!isValidPoint(point)) {
        finishSegment();
        continue;
      }
      const previous = points.at(-1);
      if (previous) totalDistanceM += metresBetween([...previous.coordinates], [...point.coordinates]);
      points.push({ ...point, distanceM: totalDistanceM });
      pointCount++;
    }
    finishSegment();
  }
  // Isolated points still support a static preview, but cannot anchor a moving camera.
  return {
    totalDistanceM,
    segments: totalDistanceM > 0 ? segments.filter(segment => segment.endDistanceM > segment.startDistanceM) : segments,
    pointCount,
  };
}

function interpolateValue(from: number | null | undefined, to: number | null | undefined, ratio: number) {
  const first = typeof from === "number" && Number.isFinite(from) ? from : null;
  const second = typeof to === "number" && Number.isFinite(to) ? to : null;
  if (ratio <= 0) return first;
  if (ratio >= 1) return second;
  return first !== null && second !== null ? first + (second - first) * ratio : null;
}

function sampleSegment(segment: JourneyPlaybackSegment, distanceM: number) {
  const { points, startDistanceM, endDistanceM } = segment;
  let left = 0;
  let right = points.length - 1;
  if (distanceM <= startDistanceM) right = left;
  else if (distanceM >= endDistanceM) left = right;
  while (right - left > 1) {
    const middle = Math.floor((left + right) / 2);
    if (points[middle].distanceM <= distanceM) left = middle;
    else right = middle;
  }
  const from = points[left];
  const to = points[right];
  const ratio = from.distanceM < to.distanceM ? (distanceM - from.distanceM) / (to.distanceM - from.distanceM) : 0;
  return {
    coordinates: interpolateJourneyCoordinates(from.coordinates, to.coordinates, ratio),
    elevationM: interpolateValue(from.elevationM, to.elevationM, ratio),
    timeMs: ratio > 0 && typeof from.timeMs === "number" && typeof to.timeMs === "number" && to.timeMs < from.timeMs
      ? null : interpolateValue(from.timeMs, to.timeMs, ratio),
  };
}

/** Follow the actual local edge, including immediately after a switchback. */
function segmentHeading(segment: JourneyPlaybackSegment, distanceM: number, coordinates: SkyJourneyCoordinate): number | null {
  const points = segment.points;
  if (segment.endDistanceM - segment.startDistanceM < 0.001) return null;
  let lo = 0;
  let hi = points.length;
  while (lo < hi) {
    const middle = Math.floor((lo + hi) / 2);
    if (points[middle].distanceM <= distanceM + 0.001) lo = middle + 1;
    else hi = middle;
  }
  if (lo < points.length) return journeyBearing(coordinates, points[lo].coordinates);
  let prior = points.length - 2;
  while (prior >= 0 && points[prior].distanceM >= distanceM - 0.001) prior--;
  return prior >= 0 ? (journeyBearing(coordinates, points[prior].coordinates) + 180) % 360 : null;
}

/** Tie the gimbal to the selected replay duration so playback, seeking and export sample the same pose. */
export function journeyCameraSettings(
  model: JourneyPlaybackModel,
  playbackSeconds: number,
  distanceM = JOURNEY_CAMERA_LAG_M,
  viewMode: JourneyViewMode = 'north',
): JourneyPlaybackSettings {
  const cameraLagM = normalizeJourneyCameraDistance(distanceM);
  // Lift the distant view a little as the boom retreats, to keep the road and arrow visible.
  const cameraHeightM = JOURNEY_CAMERA_HEIGHT_M + (cameraLagM - JOURNEY_CAMERA_LAG_M) * .22;
  const framing = { cameraLagM, cameraHeightM };
  if (!(playbackSeconds > 0 && Number.isFinite(playbackSeconds) && model.totalDistanceM > 0)) return { ...framing, viewMode };
  const metresPerSecond = model.totalDistanceM / playbackSeconds;
  if (!Number.isFinite(metresPerSecond)) return { ...framing, viewMode };
  const turnRadiusM = Math.max(20, Math.min(2400, metresPerSecond * 0.6));
  const radiusSeconds = Math.min(JOURNEY_GIMBAL_RADIUS_SECONDS, 360 / metresPerSecond);
  const followRadiusSeconds = Math.min(radiusSeconds, 36 / metresPerSecond);
  const filters = new Map<JourneyPlaybackSegment, {
    wide: ReturnType<typeof createJourneyGimbal>;
    close: ReturnType<typeof createJourneyGimbal>;
  }>();
  return {
    ...framing,
    viewMode,
    turnRadiusM,
    cameraMotion: {
      followHeadingAt: viewMode === 'follow' ? journeyPlaybackYaw(model, playbackSeconds) : undefined,
      // A segment-local position filter has different endpoint offsets on either side
      // of a turn. Bring the target back to the actor at internal segment boundaries.
      followEdgeWeight: viewMode === 'follow' ? (segment, station) => {
        const fromStart = segment === model.segments[0] ? Infinity : station - segment.startDistanceM;
        const toEnd = segment === model.segments.at(-1) ? Infinity : segment.endDistanceM - station;
        const t = Math.min(1, Math.max(0, Math.min(fromStart, toEnd)) / Math.min(36, metresPerSecond * radiusSeconds));
        return t * t * (3 - 2 * t);
      } : undefined,
      metresPerSecond,
      sample(segment, distanceM) {
        let pair = filters.get(segment);
        if (!pair) {
          const duration = (segment.endDistanceM - segment.startDistanceM) / metresPerSecond;
          const sample = (seconds: number) => {
            const station = Math.min(segment.endDistanceM, segment.startDistanceM + seconds * metresPerSecond);
            const { coordinates } = sampleSegment(segment, station);
            const heading = segmentHeading(segment, station, coordinates) ?? 0;
            return {
              coordinates,
              headingDeg: journeyCameraHeading(segment.turns, station - segment.startDistanceM, heading, turnRadiusM),
            };
          };
          const wide = createJourneyGimbal(0, duration, sample, radiusSeconds);
          const close = followRadiusSeconds < radiusSeconds ? createJourneyGimbal(0, duration, sample, followRadiusSeconds) : wide;
          pair = { wide, close };
          if (filters.size >= 8) filters.delete(filters.keys().next().value!);
          filters.set(segment, pair);
        }
        const time = (distanceM - segment.startDistanceM) / metresPerSecond;
        const wide = pair.wide(time);
        if (pair.wide === pair.close) return wide;
        // Use the shorter window to stay with the road at a tight bend. Both targets
        // are filtered so keeping the arrow in view doesn't reintroduce GPS jitter.
        const close = pair.close(time).coordinates;
        const separation = metresBetween(close, wide.coordinates);
        const offset = limitCameraOffset(separation, cameraLagM * .09);
        return {
          coordinates: separation > offset ? interpolateJourneyCoordinates(close, wide.coordinates, offset / separation) : wide.coordinates,
          headingDeg: wide.headingDeg,
        };
      },
    },
  };
}

export function getJourneyPlaybackFrame(
  model: JourneyPlaybackModel,
  requestedDistanceM: number,
  settings: JourneyPlaybackSettings = {},
): JourneyPlaybackFrame | null {
  const { segments, totalDistanceM } = model;
  if (!segments.length || !Number.isFinite(requestedDistanceM)) return null;
  const distanceM = Math.min(totalDistanceM, Math.max(0, requestedDistanceM));
  let lo = 0;
  let hi = segments.length - 1;
  if (distanceM === 0) hi = 0;
  // A shared boundary belongs to the preceding segment on the exact tick.
  while (lo < hi) {
    const middle = Math.floor((lo + hi) / 2);
    if (segments[middle].endDistanceM < distanceM) lo = middle + 1;
    else hi = middle;
  }
  return getJourneySegmentFrame(segments[lo], lo, distanceM, settings);
}

/** A control point at a new segment's start must use that segment's terrain and direction. */
export function getJourneySegmentFrame(
  segment: JourneyPlaybackSegment,
  segmentIndex: number,
  station: number,
  settings: JourneyPlaybackSettings,
): JourneyPlaybackFrame {
  const distanceM = Math.max(segment.startDistanceM, Math.min(segment.endDistanceM, station));
  const frame = sampleSegment(segment, distanceM);
  const nonNegative = (value: number | undefined, fallback: number) =>
    value !== undefined && Number.isFinite(value) ? Math.max(0, value) : fallback;
  const lookDistanceM = Math.min(segment.endDistanceM, distanceM + nonNegative(settings.lookAheadM, 30));
  const ahead = sampleSegment(segment, lookDistanceM);
  const headingDeg = segmentHeading(segment, distanceM, frame.coordinates);
  const cameraTurnRadiusM = nonNegative(settings.turnRadiusM, 20);
  const cameraHeightM = nonNegative(settings.cameraHeightM, JOURNEY_CAMERA_HEIGHT_M);
  const cameraLagM = nonNegative(settings.cameraLagM, JOURNEY_CAMERA_LAG_M);
  const viewMode = settings.viewMode ?? 'north';
  const cameraMotion = cameraLagM > 0 && headingDeg !== null ? settings.cameraMotion : undefined;
  const motionSample = cameraMotion?.sample(segment, distanceM);
  const stationInSegment = distanceM - segment.startDistanceM;
  const edgeWeight = cameraMotion?.followEdgeWeight?.(segment, distanceM) ?? 1;
  let target: SkyJourneyCoordinate = frame.coordinates;
  if (motionSample) {
    const offset = metresBetween([...frame.coordinates], [...motionSample.coordinates]);
    const maximumOffset = cameraLagM * (viewMode === 'north' ? .04 : .23);
    const bounded = edgeWeight * limitCameraOffset(offset, maximumOffset, .85);
    target = offset > bounded
      ? interpolateJourneyCoordinates(frame.coordinates, motionSample.coordinates, bounded / offset) : motionSample.coordinates;
  }
  const follow = viewMode === 'follow' ? sampleJourneyFollow(segment, distanceM, target, cameraMotion?.followHeadingAt?.(distanceM), edgeWeight) : undefined;
  const cameraHeadingDeg = follow?.headingDeg ?? JOURNEY_CAMERA_NORTH_DEG;
  const cameraTarget = follow?.coordinates ?? target;
  const cameraCoordinates = headingDeg === null ? frame.coordinates
    : journeyDestination(cameraTarget, cameraHeadingDeg + 180, cameraLagM);
  const arrowHeadingDeg = headingDeg !== null && cameraMotion ? journeyCameraHeading(
    segment.turns, stationInSegment, headingDeg, Math.min(35, cameraMotion.metresPerSecond * .14),
  ) : headingDeg;

  const cameraHoldStationM = follow?.cameraHoldStationM;
  const cameraHoldWeight = follow?.cameraHoldWeight;
  const cameraHoldRadiusM = follow?.cameraHoldRadiusM;
  const holdElevationM = cameraHoldStationM === undefined ? null : sampleSegment(segment, cameraHoldStationM).elevationM;
  const cameraGroundElevationM = cameraHoldWeight === undefined
    ? frame.elevationM
    : cameraHoldWeight >= 1 ? holdElevationM : interpolateValue(frame.elevationM, holdElevationM, cameraHoldWeight);

  return {
    ...frame,
    distanceM,
    segmentIndex,
    headingDeg,
    arrowHeadingDeg,
    cameraHeadingDeg,
    viewMode,
    cameraTarget,
    ...(cameraHoldStationM !== undefined ? { cameraHoldStationM, cameraHoldWeight, cameraHoldRadiusM } : {}),
    lookAt: ahead.coordinates,
    lookAtElevationM: ahead.elevationM,
    cameraCoordinates,
    cameraElevationM: cameraGroundElevationM === null ? null : cameraGroundElevationM + cameraHeightM,
    cameraHeightM,
    cameraLagM,
    cameraTurnRadiusM,
    cameraMotion,
  };
}
