import type { Coordinate } from '../navigation/types';
import type { TrackOverlay } from '../tracks/TrackLayer';

export type SocialRoute = { name: string; coordinates: Coordinate[]; breaks?: number[] };
export const SOCIAL_ROUTE_ID = 'social-received-route';

export function socialRouteChoice(route: { id: string; name: string; segments: Coordinate[][] }) {
  const breaks: number[] = [];
  let count = 0;
  for (const segment of route.segments) {
    if (count) breaks.push(count);
    count += segment.length;
  }
  return { id: route.id, name: route.name, coordinates: route.segments.flat(), breaks };
}

export function socialRouteOverlay(overlay: TrackOverlay, route: SocialRoute | null): TrackOverlay {
  if (!route) return overlay;
  const starts = [0, ...(route.breaks ?? [])];
  const segments = starts.map((start, index) => route.coordinates.slice(start, starts[index + 1]));
  const track = { id: SOCIAL_ROUTE_ID, name: route.name, segments, createdAt: 0, style: { color: '#55caba', width: 4 } };
  if (!overlay.visible) return { ...overlay, visible: true, saved: [track], draft: [], nodes: [], linePoint: null, activeNode: null };
  return { ...overlay, saved: [...overlay.saved, track] };
}
