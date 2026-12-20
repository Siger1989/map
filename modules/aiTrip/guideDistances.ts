import { pathOf, pointAt, project, type Path } from '../guidance/geometry.ts';
import { coordinate, formatDistance, metresBetween, type Coordinate } from '../navigation/types.ts';
import type { Guide } from './guides.ts';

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

export function guideDistances(guide: DistanceGuide): DistanceLabel[] {
  if (!guide.visible) return [];
  const legacy = guide.id.startsWith('trip-');
  const stops = guide.preview.pins.map(pin => pin.coordinates).filter(coordinate);
  const labels: DistanceLabel[] = [];

  for (const line of guide.preview.lines) {
    if (line.hidden) continue;
    // A renamed legacy line might have lost its original mode label. Its vertices
    // alone cannot establish how the route was planned.
    const schematic = legacy ? line.name.startsWith('攻略示意线') : guide.mode === 'line';
    for (const [partIndex, points] of line.segments.entries()) {
      if (points.length < 2 || !points.every(coordinate)) continue;
      const path = pathOf(points);
      // A schematic preview already has one edge per known adjacent pair and
      // separate parts around missing stops. On roads, vertices just trace turns.
      const anchors = schematic ? path.cumulative : roadAnchors(
        path, stops, !legacy && line.segments.length === 1, legacy ? LEGACY_SNAP_METRES : SNAP_METRES,
      );
      for (let index = 1; index < anchors.length; index++) {
        const start = anchors[index - 1];
        const distance = anchors[index] - start;
        if (distance < SAME_POSITION_METRES) continue;
        labels.push({
          id: `${guide.id}:${line.id}:${partIndex}:${index - 1}`,
          coordinates: pointAt(path, start + distance / 2),
          text: `${schematic ? '直线 ' : ''}${formatDistance(distance)}`,
        });
      }
    }
  }
  return labels;
}
