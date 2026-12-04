import type { Feature, FeatureCollection } from 'geojson';
import { createRouteFeatures } from '../../navigation/routeFeatures.ts';
import type { Coordinate, RouteOverlay } from '../../navigation/types.ts';

/** Resolve the existing RouteLayer paint expressions for a renderer without MapLibre styles. */
export function createNativeRouteGeometry(state: RouteOverlay, navigationPosition: Coordinate | null = null): FeatureCollection {
  const shared = createRouteFeatures(state, navigationPosition);
  const glows: Feature[] = [], outlines: Feature[] = [], paths: Feature[] = [], access: Feature[] = [], points: Feature[] = [];
  for (const item of shared.features) {
    const p = item.properties ?? {};
    const nativePick = { kind: 'route' };
    if (item.geometry.type === 'Point') {
      const color = p.slot === 'start' ? '#22a46b' : p.slot === 'via' ? '#cae3ff' : '#e34f4f';
      points.push({ ...item, properties: { ...p, nativePick, role: 'routePoint', color, pointSize: 20,
        label: `${p.label} · ${p.name}`, labelColor: '#ffffff',
        labelHaloColor: p.slot === 'start' ? '#126a45' : p.slot === 'end' ? '#9d2727' : '#14392e' } });
      continue;
    }
    const traveled = p.navigationState === 'traveled';
    if (p.kind === 'access') {
      access.push({ ...item, properties: { ...p, nativePick, role: 'routeAccess',
        color: traveled ? '#8e999b' : '#ffcb65', width: 4, dash: [2, 2] } });
      continue;
    }
    const routeColor = p.navigationState === 'future' ? '#f5b83d' : traveled ? '#8e999b' : p.color ?? p.routeColor ?? '#f3b63a';
    if (!traveled) {
      const baseOpacity = typeof p.opacity === 'number' && Number.isFinite(p.opacity) ? p.opacity : 1;
      glows.push({ ...item, properties: { ...p, nativePick, role: 'routeGlow',
        color: routeColor, width: 13, opacity: baseOpacity * 0.24 } });
    }
    const baseOpacity = typeof p.opacity === 'number' && Number.isFinite(p.opacity) ? p.opacity : 1;
    outlines.push({ ...item, properties: { ...p, nativePick, role: 'routeOutline',
      color: traveled ? '#384244' : '#19242c',
      opacity: traveled ? baseOpacity : baseOpacity * 0.54,
      width: (p.routeWidth ?? 4) + 4 } });
    paths.push({ ...item, properties: { ...p, nativePick, role: 'routePath',
      color: routeColor,
      width: p.routeWidth ?? 4 } });
  }
  return { type: 'FeatureCollection', features: [...glows, ...outlines, ...paths, ...access, ...points] };
}
