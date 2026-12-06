import type { Feature, FeatureCollection } from 'geojson';
import { createRouteFeatures } from '../../navigation/routeFeatures.ts';
import { metresBetween, type Coordinate, type RouteOverlay } from '../../navigation/types.ts';

type RoadKey = {
  navigationState: unknown;
  color: string;
  width: number;
  opacity: number;
};

/** Resolve the existing RouteLayer paint expressions for a renderer without MapLibre styles. */
export function createNativeRouteGeometry(state: RouteOverlay, navigationPosition: Coordinate | null = null): FeatureCollection {
  const shared = createRouteFeatures(state, navigationPosition);
  const glows: Feature[] = [], outlines: Feature[] = [], paths: Feature[] = [], access: Feature[] = [], points: Feature[] = [];
  let lastRoad: { key: RoadKey; coordinates: Coordinate[] } | null = null;

  for (const item of shared.features) {
    const p = item.properties ?? {};
    const nativePick = { kind: 'route' };
    if (item.geometry.type === 'Point') {
      lastRoad = null;
      const color = p.slot === 'start' ? '#22a46b' : p.slot === 'via' ? '#cae3ff' : '#e34f4f';
      points.push({ ...item, properties: { ...p, nativePick, role: 'routePoint', color, pointSize: 20,
        label: `${p.label} · ${p.name}`, labelColor: '#ffffff',
        labelHaloColor: p.slot === 'start' ? '#126a45' : p.slot === 'end' ? '#9d2727' : '#14392e' } });
      continue;
    }
    const traveled = p.navigationState === 'traveled';
    if (p.kind === 'access') {
      lastRoad = null;
      access.push({ ...item, properties: { ...p, nativePick, role: 'routeAccess',
        color: traveled ? '#8e999b' : '#ffcb65', width: 4, dash: [2, 2] } });
      continue;
    }
    const routeColor = p.navigationState === 'future' ? '#f5b83d' : traveled ? '#8e999b' : p.color ?? p.routeColor ?? '#f3b63a';
    const routeWidth = p.routeWidth ?? 4;
    const baseOpacity = typeof p.opacity === 'number' && Number.isFinite(p.opacity) ? p.opacity : 1;
    const kind = p.kind ?? 'road';
    const coords = item.geometry.type === 'LineString' ? (item.geometry.coordinates as Coordinate[]) : null;

    if (
      lastRoad &&
      kind === 'road' &&
      coords &&
      coords.length >= 2 &&
      lastRoad.key.navigationState === p.navigationState &&
      lastRoad.key.color === routeColor &&
      lastRoad.key.width === routeWidth &&
      lastRoad.key.opacity === baseOpacity
    ) {
      const prevEnd = lastRoad.coordinates.at(-1);
      const nextStart = coords[0];
      if (prevEnd && nextStart && metresBetween(prevEnd, nextStart) < 2.5) {
        const tail = prevEnd[0] === nextStart[0] && prevEnd[1] === nextStart[1] ? coords.slice(1) : coords;
        lastRoad.coordinates.push(...tail);
        continue;
      }
    }

    const mergedCoords = coords ? [...coords] : null;
    const geometry = mergedCoords ? { type: 'LineString' as const, coordinates: mergedCoords } : item.geometry;
    if (!traveled) {
      glows.push({ ...item, geometry, properties: { ...p, nativePick, role: 'routeGlow',
        color: routeColor, width: 13, opacity: baseOpacity * 0.24 } });
    }
    outlines.push({ ...item, geometry, properties: { ...p, nativePick, role: 'routeOutline',
      color: traveled ? '#384244' : '#19242c',
      opacity: traveled ? baseOpacity : baseOpacity * 0.54,
      width: routeWidth + 4 } });
    paths.push({ ...item, geometry, properties: { ...p, nativePick, role: 'routePath',
      color: routeColor,
      width: routeWidth } });

    lastRoad = kind === 'road' && mergedCoords && mergedCoords.length >= 2
      ? { key: { navigationState: p.navigationState, color: routeColor, width: routeWidth, opacity: baseOpacity },
          coordinates: mergedCoords }
      : null;
  }
  return { type: 'FeatureCollection', features: [...glows, ...outlines, ...paths, ...access, ...points] };
}
