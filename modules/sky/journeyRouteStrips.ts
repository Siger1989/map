import { metresBetween } from '../navigation/types.ts';
import { interpolateJourneyCoordinates } from './journeyCamera.ts';
import { journeyEdgeColorAt, type JourneyPlaybackSegment, type SkyJourneyCoordinate } from './journeyPlayback.ts';
import type { JourneyTerrainRoute } from './journeyRouteOverlay.ts';

export const journeyRouteHorizonM = 3200;
const historyM = 180;
const detailedAheadM = 520;

interface RouteWindow {
  segment: JourneyPlaybackSegment;
  index: number;
  low: number;
  high: number;
  // distance along the preview (including real gaps) at the low end, relative to the arrow
  offset: number;
}

function lowerPoint(segment: JourneyPlaybackSegment, station: number) {
  let lo = 0, hi = segment.points.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (segment.points[mid].distanceM < station) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function coordinateAt(segment: JourneyPlaybackSegment, station: number): SkyJourneyCoordinate {
  const right = lowerPoint(segment, station), b = segment.points[right];
  if (!right || station === b.distanceM) return b.coordinates;
  const a = segment.points[right - 1];
  return interpolateJourneyCoordinates(a.coordinates, b.coordinates, (station - a.distanceM) / (b.distanceM - a.distanceM));
}

// GPS breaks consume visible range without contributing any recorded distance
// or line geometry. Separate strips can therefore coexist before a leg change.
function routeWindows({ model, frame }: JourneyTerrainRoute, behind: number, ahead: number): RouteWindow[] {
  const { segments } = model;
  const { segmentIndex, distanceM } = frame;
  const current = segments[segmentIndex];
  if (!current || current.points.length < 2) return [];
  const low = Math.max(current.startDistanceM, distanceM - behind);
  const high = Math.min(current.endDistanceM, distanceM + ahead);
  const windows: RouteWindow[] = [];
  let remaining = behind - (distanceM - low);
  for (let i = segmentIndex - 1; i >= 0 && remaining > 0; i--) {
    const segment = segments[i], end = segment.endDistanceM;
    remaining -= metresBetween([...segment.points.at(-1)!.coordinates], [...segments[i+1].points[0].coordinates]);
    if (remaining <= 0) break;
    const start = Math.max(segment.startDistanceM, end - remaining);
    remaining -= end - start;
    windows.push({ segment, index: i, low: start, high: end, offset: remaining - behind });
  }
  windows.reverse();
  windows.push({ segment: current, index: segmentIndex, low, high, offset: low - distanceM });
  remaining = ahead - (high - distanceM);
  for (let i = segmentIndex + 1; i < segments.length && remaining > 0; i++) {
    const segment = segments[i], start = segment.startDistanceM;
    remaining -= metresBetween([...segments[i-1].points.at(-1)!.coordinates], [...segment.points[0].coordinates]);
    if (remaining <= 0) break;
    const end = Math.min(segment.endDistanceM, start + remaining);
    windows.push({ segment, index: i, low: start, high: end, offset: ahead - remaining });
    remaining -= end - start;
  }
  return windows;
}

export function upcomingRouteFocus(route: JourneyTerrainRoute): SkyJourneyCoordinate[] {
  const focus = [route.frame.coordinates as SkyJourneyCoordinate];
  const windows = routeWindows(route, 0, 180);
  for (const distance of [100, 180]) {
    const window = windows.find(w => distance >= w.offset && distance <= w.offset + w.high - w.low);
    if (window) focus.push(coordinateAt(window.segment, window.low + distance - window.offset));
  }
  const last = windows.at(-1);
  if (last && last.high > route.frame.distanceM && last.offset + last.high - last.low < 180) {
    focus.push(coordinateAt(last.segment, last.high));
  }
  return focus;
}

export interface LineSample { distance: number; coordinate: SkyJourneyCoordinate; segmentIndex: number; color?: string | null }

export function visibleRouteSamples(route: JourneyTerrainRoute): LineSample[] {
  const windows = routeWindows(route, historyM, journeyRouteHorizonM);
  const result: LineSample[] = [];
  const visibleLength = windows.reduce((sum, w) => sum + w.high - w.low, 0);
  for (const w of windows) {
    const { segment, low, high, offset } = w;
    const nearEnd = Math.max(low, Math.min(high, low + detailedAheadM - offset));
    const distances = new Set([low, high, nearEnd]);
    if (w.index === route.frame.segmentIndex) distances.add(route.frame.distanceM);
    // Anchor samples to the real segment, so each new frame extends the tip and
    // keeps the rest of the line on the same ground mesh between recorded corners.
    for (const [begin, end, step] of [[low, nearEnd, 8], [nearEnd, high, 64]]) {
      let station = segment.startDistanceM + (1 + Math.floor((begin - segment.startDistanceM) / step)) * step;
      for (; station < end; station += step) distances.add(station);
    }
    const first = lowerPoint(segment, low), last = lowerPoint(segment, high);
    const budget = Math.max(2, Math.ceil(48 * (high - low) / Math.max(1, visibleLength)));
    const stride = Math.max(1, Math.ceil((last - first) / budget));
    for (let i = first; i <= last; i += stride) {
      const station = segment.points[i].distanceM;
      if (station >= low && station <= high) distances.add(station);
    }
    for (let i = Math.max(1, first); i <= last; i++) {
      if ((segment.points[i].edgeColor ?? null) !== (segment.points[i - 1].edgeColor ?? null)) {
        const station = segment.points[i].distanceM;
        if (station >= low && station <= high) distances.add(station);
      }
    }
    let previousDistance: number | null = null;
    for (const distance of [...distances].sort((a,b) => a-b)) {
      const coordinate = w.index === route.frame.segmentIndex && distance === route.frame.distanceM
        ? route.frame.coordinates : coordinateAt(segment, distance);
      const color = previousDistance === null ? null : journeyEdgeColorAt(segment, (previousDistance + distance) / 2);
      result.push({ distance, coordinate, segmentIndex: w.index, ...(color ? { color } : {}) });
      previousDistance = distance;
    }
  }
  return result;
}
