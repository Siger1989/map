import { pathOf, pointAt, project, type Path } from '../guidance/geometry.ts';
import { coordinate, metresBetween, type Coordinate } from '../navigation/types.ts';
import type { Guide } from './guides.ts';
import type { GuideLeg, Preview } from './plan.ts';

type DistanceLabel = { id: string; coordinates: Coordinate; text: string };
type DistanceGuide = Pick<Guide, 'id' | 'mode' | 'preview' | 'visible'>;

const SNAP_METRES = 1;
const LEGACY_SNAP_METRES = 10;
const SAME_POSITION_METRES = 0.01;
const coordinateKey = ([longitude, latitude]: Coordinate) => `${longitude},${latitude}`;

function nearbyVisits(path: Path, stop: Coordinate, snapMetres: number) {
  const visits: { distance: number; offset: number }[] = [];
  let lastDistance = -Infinity;
  for (let index = 1; index < path.points.length; index++) {
    const start = path.cumulative[index - 1];
    const length = path.cumulative[index] - start;
    if (length <= 0) continue;
    const match = project({
      points: [path.points[index - 1], path.points[index]],
      cumulative: [0, length],
      length,
    }, stop);
    if (match.offset > snapMetres) continue;
    const visit = { distance: start + match.distance, offset: match.offset };
    // Nearby samples on one pass must not create several visits to the same stop.
    const previous = visits.at(-1);
    if (!previous || visit.distance - lastDistance > 2 * snapMetres) visits.push(visit);
    else if (visit.offset < previous.offset) visits[visits.length - 1] = visit;
    lastDistance = visit.distance;
  }
  const nearest = visits.reduce((offset, visit) => Math.min(offset, visit.offset), Infinity);
  return visits.filter(visit => visit.offset <= nearest + SNAP_METRES).map(visit => visit.distance);
}

function roadAnchors(path: Path, stops: Coordinate[], knownEndpoints: boolean, snapMetres: number) {
  if (!stops.length) return [0, path.length];
  const vertices = new Map<string, number[]>();
  for (const [index, point] of path.points.entries()) {
    const key = coordinateKey(point);
    const distances = vertices.get(key) ?? [];
    const distance = path.cumulative[index];
    if (distances.at(-1) !== distance) distances.push(distance);
    vertices.set(key, distances);
  }

  const candidates = stops.map((stop, index) => {
    if (knownEndpoints && index === 0 && metresBetween(stop, path.points[0]) <= snapMetres) return [0];
    if (knownEndpoints && index === stops.length - 1 && metresBetween(stop, path.points.at(-1)!) <= snapMetres) return [path.length];
    return vertices.get(coordinateKey(stop)) ?? nearbyVisits(path, stop, snapMetres);
  });

  // Look ahead in itinerary order so a repeated point cannot consume a later visit
  // past the next station. Duplicate pins at the same position may share an anchor.
  let latest = path.length;
  const limits = candidates.slice();
  for (let index = candidates.length - 1; index >= 0; index--) {
    const possible = candidates[index].filter(distance => distance <= latest);
    limits[index] = possible;
    latest = possible.at(-1) ?? latest;
  }

  const anchors = [0];
  let previous: number | undefined;
  for (const possible of limits) {
    const next = possible.find(distance => previous === undefined || distance > previous + SAME_POSITION_METRES);
    if (next === undefined) continue;
    anchors.push(next);
    previous = next;
  }
  anchors.push(path.length);
  return anchors;
}

type GuideLine = Preview['lines'][number];
type LegSpan = { partIndex: number; from: number; to: number };
type MeasuredLeg = GuideLeg & { key: string; span?: LegSpan };

function lineLegs(guide: DistanceGuide, line: GuideLine, includeSpans = false): MeasuredLeg[] {
  const stored = line.guideLegs;
  const exact = Array.isArray(stored) && stored.length && stored.every(leg =>
    leg && coordinate(leg.coordinates) && Number.isFinite(leg.metres) &&
    leg.metres >= SAME_POSITION_METRES && typeof leg.straight === 'boolean',
  ) ? stored.map((leg, index) => ({ ...leg, key: `stored:${index}` })) : undefined;
  if (exact && !includeSpans) return exact;
  if (!Array.isArray(line.segments)) return exact ?? [];
  const legacy = guide.id.startsWith('trip-');
  const stops = guide.preview.pins.map(pin => pin.coordinates).filter(coordinate);
  const schematic = legacy ? line.name?.startsWith('攻略示意线') === true : guide.mode === 'line';
  const legs: MeasuredLeg[] = [];

  for (const [partIndex, points] of line.segments.entries()) {
    if (!Array.isArray(points) || points.length < 2 || !points.every(coordinate)) continue;
    const path = pathOf(points);
    // A schematic preview already has one edge per known adjacent pair and
    // separate parts around missing stops. On roads, vertices trace turns.
    const anchors = schematic ? path.cumulative : roadAnchors(
      path, stops, !legacy && line.segments.length === 1, legacy ? LEGACY_SNAP_METRES : SNAP_METRES,
    );
    let vertex = 1;
    const vertexOffset = (distance: number) => {
      while (vertex < points.length - 1 && path.cumulative[vertex] < distance) vertex++;
      const from = path.cumulative[vertex - 1];
      const length = path.cumulative[vertex] - from;
      return vertex - 1 + (length > 0 ? (distance - from) / length : 0);
    };
    for (let index = 1; index < anchors.length; index++) {
      const start = anchors[index - 1];
      const metres = anchors[index] - start;
      if (metres < SAME_POSITION_METRES) continue;
      legs.push({
        key: `${partIndex}:${index - 1}`,
        coordinates: pointAt(path, start + metres / 2),
        metres,
        straight: schematic,
        ...(includeSpans && { span: { partIndex, from: vertexOffset(start), to: vertexOffset(anchors[index]) } }),
      });
    }
  }
  if (!exact) return legs;
  // Imported geometry can be simplified. Keep the original measurements and
  // use derived spans only when their order and midpoints still correspond.
  return exact.map((leg, index) => ({
    ...leg,
    span: exact.length === legs.length && metresBetween(leg.coordinates, legs[index].coordinates) <= LEGACY_SNAP_METRES
      ? legs[index].span : undefined,
  }));
}

export function guideLineImageLegs(guide: DistanceGuide, line: GuideLine) {
  return lineLegs(guide, line, true);
}

export function guideLineLegs(guide: DistanceGuide, line: GuideLine): GuideLeg[] {
  return lineLegs(guide, line).map(({ coordinates, metres, straight }) => ({ coordinates, metres, straight }));
}

export function guideDistances(guide: DistanceGuide): DistanceLabel[] {
  if (!guide.visible) return [];
  return guide.preview.lines.flatMap(line => line.hidden ? [] : lineLegs(guide, line).map(leg => ({
    id: `${guide.id}:${line.id}:${leg.key}`,
    coordinates: leg.coordinates,
    text: `${leg.straight ? '直线 ' : ''}${guideMileage(leg.metres)}`,
  })));
}

// Multiple saved guides may share a leg. Do not obscure the map with duplicate badges.
// Retain repeated visits inside one itinerary, including an out-and-back.
export function visibleGuideDistances(guides: DistanceGuide[]) {
  const owners = new Map<string,string>();
  return guides.flatMap(guide=>guideDistances(guide).filter(label=>{
    const key = label.coordinates.map(n=>Math.round(n*1e6)).join(',') + ':' + label.text;
    const owner = owners.get(key);
    if (owner && owner !== guide.id) return false;
    owners.set(key,guide.id);
    return true;
  }));
}

export function guideMileage(metres: number) {
  const rounded = Math.round(metres);
  return rounded < 1000 ? rounded + ' 米' : rounded / 1000 + ' 公里';
}

export function legsMatchStations(preview: Preview, count: number) {
  const { lines, pins } = preview;
  if (lines.length !== 1 || pins.length !== count + 1 || !count) return false;
  const path = lines[0].segments?.length === 1 ? lines[0].segments[0] : undefined;
  const first = path?.[0], last = path?.at(-1);
  const start = pins[0]?.coordinates, end = pins.at(-1)?.coordinates;
  return coordinate(first) && coordinate(last) && coordinate(start) && coordinate(end) &&
    metresBetween(first, start) <= 10 && metresBetween(last, end) <= 10;
}
