type Point = { x: number; y: number };
type Pin = Point & { width: number; height: number };
type Callout = { left: number; top: number; fromX: number; fromY: number; tipX: number; tipY: number };
export type Rectangle = { left: number; top: number; right: number; bottom: number };
type Segment = { start: Point; end: Point };
type Candidate = { bounds: Rectangle; arrow: Segment; score: number; blocked: boolean };

const margin = 14;
const pinClearance = 14;
const arrowClearance = 9;
const labelClearance = 6;
const directions = [
  [1, -1], [1, 0], [1, 1], [0, 1],
  [-1, 1], [-1, 0], [-1, -1], [0, -1],
];

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function expand(rect: Rectangle, amount: number): Rectangle {
  return {
    left: rect.left - amount,
    top: rect.top - amount,
    right: rect.right + amount,
    bottom: rect.bottom + amount,
  };
}

function overlapArea(a: Rectangle, b: Rectangle) {
  const width = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
  const height = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  return width * height;
}

function distanceToRectangle(point: Point, rect: Rectangle) {
  const dx = point.x - clamp(point.x, rect.left, rect.right);
  const dy = point.y - clamp(point.y, rect.top, rect.bottom);
  return Math.hypot(dx, dy);
}

function labelArrow(pin: Pin, rect: Rectangle): Segment {
  const centerX = (rect.left + rect.right) / 2;
  const centerY = (rect.top + rect.bottom) / 2;
  const dx = pin.x - centerX;
  const dy = pin.y - centerY;
  const scale = Math.max(Math.abs(dx) / (pin.width / 2), Math.abs(dy) / (pin.height / 2));
  const start = scale === 0
    ? { x: rect.right, y: centerY }
    : { x: centerX + dx / scale, y: centerY + dy / scale };
  const length = Math.hypot(start.x - pin.x, start.y - pin.y);
  const inset = length > arrowClearance ? arrowClearance / length : 0;
  const end = {
    x: pin.x + (start.x - pin.x) * inset,
    y: pin.y + (start.y - pin.y) * inset,
  };
  return { start, end };
}

export function crossesRect(segment: Segment, rect: Rectangle): boolean {
  const { start, end } = segment;
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  if (dx === 0 && (start.x < rect.left || start.x > rect.right)) return false;
  if (dy === 0 && (start.y < rect.top || start.y > rect.bottom)) return false;
  const x1 = dx === 0 ? -Infinity : (rect.left - start.x) / dx;
  const x2 = dx === 0 ? Infinity : (rect.right - start.x) / dx;
  const y1 = dy === 0 ? -Infinity : (rect.top - start.y) / dy;
  const y2 = dy === 0 ? Infinity : (rect.bottom - start.y) / dy;
  return Math.max(0, Math.min(x1, x2), Math.min(y1, y2)) <= Math.min(1, Math.max(x1, x2), Math.max(y1, y2));
}

function crossesArrow(a: Segment, b: Segment): boolean {
  const side = (line: Segment, point: Point) =>
    (line.end.x - line.start.x) * (point.y - line.start.y)
    - (line.end.y - line.start.y) * (point.x - line.start.x);
  return side(a, b.start) * side(a, b.end) < -0.000001
    && side(b, a.start) * side(b, a.end) < -0.000001;
}

export function layoutGuideCallouts(pins: readonly Pin[], width: number, height: number): Callout[] {
  const results: Callout[] = [];
  const placed: Candidate[] = [];
  const ordered = pins.map((pin, index) => ({ pin, index }));
  // Place wider labels first and preserve the original pin order in the result.
  ordered.sort((a, b) => b.pin.width - a.pin.width || a.index - b.index);

  for (const { pin, index } of ordered) {
    const maxLeft = Math.max(margin, width - margin - pin.width);
    const maxTop = Math.max(margin, height - margin - pin.height);
    const seen = new Set<string>();

    const evaluate = (x: number, y: number): Candidate | undefined => {
      const left = clamp(x, margin, maxLeft);
      const top = clamp(y, margin, maxTop);
      const key = `${left},${top}`;
      if (seen.has(key)) return;
      seen.add(key);
      const bounds = { left, top, right: left + pin.width, bottom: top + pin.height };
      const arrow = labelArrow(pin, bounds);
      const gap = distanceToRectangle(pin, bounds);
      // Keep a visible shaft even after a 1200px image is scaled to phone width.
      // Accept shorter leaders only when nearby points leave no clear alternative.
      let score = gap + Math.max(0, 74 - gap) * 6;
      let blocked = false;

      for (const other of pins) {
        const distance = distanceToRectangle(other, bounds);
        if (distance < pinClearance) {
          score += 1_000_000 + (pinClearance - distance) * 1000;
          blocked = true;
        }
        if (other.x === pin.x && other.y === pin.y) continue;
        if (crossesRect(arrow, { left: other.x - 5, right: other.x + 5, top: other.y - 5, bottom: other.y + 5 })) score += 140;
      }

      const paddedBounds = expand(bounds, labelClearance);
      for (const other of placed) {
        const area = overlapArea(bounds, other.bounds);
        if (area > 0) {
          score += 10_000 + area * 20;
          blocked = true;
        }
        score += 2 * overlapArea(paddedBounds, other.bounds);
        if (crossesRect(arrow, other.bounds) || crossesRect(other.arrow, bounds)) score += 450;
        if (crossesArrow(arrow, other.arrow)) score += 100;
      }

      return { bounds, arrow, score, blocked };
    };

    let best = evaluate(pin.x + 20, pin.y - pin.height / 2)!;
    const consider = (left: number, top: number) => {
      const next = evaluate(left, top);
      if (next && (Number(next.blocked) < Number(best.blocked)
        || (next.blocked === best.blocked && next.score < best.score))) best = next;
    };

    for (const offset of [20, 34, 52, 76, 104, 140, 188, 252, 332, 436]) {
      for (const [dx, dy] of directions) {
        const left = pin.x - pin.width / 2 + dx * (pin.width / 2 + offset);
        const top = pin.y - pin.height / 2 + dy * (pin.height / 2 + offset);
        consider(left, top);
      }
    }

    // The grid provides additional placements when all nearby directions are occupied.
    if (best.blocked) {
      const xSteps = Math.ceil((maxLeft - margin) / 32);
      const ySteps = Math.ceil((maxTop - margin) / 24);
      for (let yStep = 0; yStep <= ySteps; yStep += 1) {
        for (let xStep = 0; xStep <= xSteps; xStep += 1) {
          consider(margin + xStep * 32, margin + yStep * 24);
        }
      }
    }

    const { bounds, arrow } = best;
    placed.push(best);
    results[index] = {
      left: bounds.left,
      top: bounds.top,
      fromX: arrow.start.x,
      fromY: arrow.start.y,
      tipX: arrow.end.x,
      tipY: arrow.end.y,
    };
  }

  return results;
}
