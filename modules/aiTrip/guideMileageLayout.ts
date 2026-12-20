import { crossesRect, type Rectangle } from './guideCallouts.ts';

type Point = { x: number; y: number };
type Span = { partIndex: number; from: number; to: number };
type Route = { points: readonly Point[]; width: number };
type Leg = { centre: Point; routes: readonly Route[]; span?: Span; width: number; height: number };
type Station = Point & { bounds: Rectangle; arrow: { start: Point; end: Point } };
type Mileage = Point & { angle: number; bounds: Rectangle };

function interpolate(a: Point, b: Point, fraction: number): Point {
  return { x: a.x + (b.x - a.x) * fraction, y: a.y + (b.y - a.y) * fraction };
}

function edges({ points }: Route, from = 0, to = points.length - 1) {
  const result: { start: Point; end: Point; length: number }[] = [];
  for (let i = Math.floor(from); i < Math.ceil(to); i++) {
    const start = interpolate(points[i], points[i + 1], Math.max(0, from - i));
    const end = interpolate(points[i], points[i + 1], Math.min(1, to - i));
    const length = Math.hypot(end.x - start.x, end.y - start.y);
    if (length > 0) result.push({ start, end, length });
  }
  return result;
}

function anchors(leg: Leg) {
  const route = leg.span && leg.routes[leg.span.partIndex];
  if (route && leg.span) {
    const sections = edges(route, leg.span.from, leg.span.to);
    const length = sections.reduce((total, edge) => total + edge.length, 0);
    if (length > 0) {
      return [.5, .4, .6, .3, .7, .2, .8, .1, .9].map(fraction => {
        let progress = length * fraction;
        const edge = sections.find(section => {
          if (progress <= section.length) return true;
          progress -= section.length;
          return false;
        })!;
        return { ...edge, point: interpolate(edge.start, edge.end, progress / edge.length), width: route.width };
      });
    }
  }

  // QR geometry may have been simplified independently of its exact mileage.
  // Attach its stored midpoint to the closest rendered edge on the same line.
  let closest: (ReturnType<typeof edges>[number] & { point: Point; width: number }) | undefined;
  let best = Infinity;
  for (const route of leg.routes) {
    for (const edge of edges(route)) {
      const { start, end, length } = edge;
      const offset = (leg.centre.x - start.x) * (end.x - start.x) + (leg.centre.y - start.y) * (end.y - start.y);
      const point = interpolate(start, end, Math.max(0, Math.min(1, offset / (length * length))));
      const distance = Math.hypot(leg.centre.x - point.x, leg.centre.y - point.y);
      if (distance < best) {
        best = distance;
        closest = { ...edge, point, width: route.width };
      }
    }
  }
  return closest ? [closest] : [];
}

function overlaps(a: Rectangle, b: Rectangle, padding = 0) {
  return a.left < b.right + padding && a.right > b.left - padding && a.top < b.bottom + padding && a.bottom > b.top - padding;
}

export function layoutGuideMileage(legs: readonly Leg[], stations: readonly Station[], width: number, height: number) {
  const placed: Mileage[] = [];
  return legs.map(leg => {
    const candidates = anchors(leg);
    for (const extra of [0, 12]) {
      for (const { point, start, end, width: lineWidth } of candidates) {
        let angle = Math.atan2(end.y - start.y, end.x - start.x);
        if (angle > Math.PI / 2) angle -= Math.PI;
        if (angle < -Math.PI / 2) angle += Math.PI;
        const sin = Math.sin(angle), cos = Math.cos(angle);
        const halfWidth = (leg.width * Math.abs(cos) + leg.height * Math.abs(sin)) / 2;
        const halfHeight = (leg.width * Math.abs(sin) + leg.height * Math.abs(cos)) / 2;
        for (const side of [-1, 1]) {
          const offset = side * (leg.height / 2 + lineWidth / 2 + 6 + extra);
          const x = point.x - sin * offset, y = point.y + cos * offset;
          const bounds = { left: x - halfWidth, top: y - halfHeight, right: x + halfWidth, bottom: y + halfHeight };
          if (bounds.left < 14 || bounds.top < 14 || bounds.right > width - 14 || bounds.bottom > height - 14) continue;
          if (stations.some(station => overlaps(bounds, station.bounds, 6) || crossesRect(station.arrow, bounds)
            || overlaps(bounds, { left: station.x - 13, top: station.y - 13, right: station.x + 13, bottom: station.y + 13 }))) continue;
          if (placed.some(other => overlaps(bounds, other.bounds, 6))) continue;

          const label = { x, y, angle, bounds };
          placed.push(label);
          return label;
        }
      }
    }
    return undefined;
  });
}
