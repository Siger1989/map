import { coordinate, type Coordinate } from '../navigation/types.ts';
import type { ShareRoute } from '../routeShare/data.ts';
import { trackDistance } from '../tracks/drawing.ts';
import type { Guide } from './guides.ts';

export function guideRoute(guide: Guide): ShareRoute | null {
  const lines = guide.preview.lines.filter((line) => !line.hidden);
  const segments: Coordinate[][] = [];
  for (const line of lines) {
    for (const part of line.segments) {
      if (part.length < 2 || !part.every(coordinate)) continue;
      if (!part.some(([x, y]) => x !== part[0][0] || y !== part[0][1])) continue;
      segments.push(part.map(([x, y]) => [x, y]));
    }
  }
  if (!segments.length) return null;

  const configuredMode = guide.mode;
  const trackMode = lines[0]?.navigationMode;
  const mode =
    configuredMode === 'auto' || configuredMode === 'bicycle' || configuredMode === 'pedestrian'
      ? configuredMode
      : trackMode && lines.every((line) => line.navigationMode === trackMode)
        ? trackMode
        : undefined;
  // The route QR format requires a known navigation mode.
  if (!mode) return null;

  const stops = guide.preview.pins
    .filter((pin) => pin.visible && coordinate(pin.coordinates))
    .map(({ name, coordinates: [x, y] }) => ({ name, coordinates: [x, y] as Coordinate }));
  if (!stops.length) {
    stops.push({ name: '起点', coordinates: segments[0][0] });
    stops.push({ name: '终点', coordinates: segments.at(-1)!.at(-1)! });
  }
  return {
    name: guide.title,
    mode,
    segments,
    stops,
    distance: trackDistance(segments),
    duration: null,
    estimated: true,
  };
}
