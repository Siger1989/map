import type { Coordinate } from '../navigation/types';

const colors = ['#55caba', '#ffad68', '#9dbbff', '#e4a1fc', '#f4d86a', '#97d87c', '#ff8d9a', '#65d6ff', '#d8ab88', '#a3a1f2', '#e789ba', '#c3df86'];
export const TEAM_FIX_FRESH_MS = 90_000;
const clock = new Intl.DateTimeFormat('zh-CN', {
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});
const day = new Intl.DateTimeFormat('zh-CN', { month: '2-digit', day: '2-digit' });

export function teamFixClock(time: number, now: number) {
  const fix = new Date(time);
  const current = new Date(now);
  const last = now - time > TEAM_FIX_FRESH_MS;
  const stamp = clock.format(fix);
  const text = fix.toDateString() === current.toDateString() ? stamp : `${day.format(fix)} ${stamp}`;
  return { last, text: last ? `最后 ${text}` : text };
}

export function teamColors(ids: readonly string[]) {
  return new Map([...new Set(ids)].sort().map((id, index) => [id, colors[index % colors.length]]));
}

type ScreenPoint = { x: number; y: number };
type Bounds = { left: number; top: number; right: number; bottom: number };

export function teamMapIndicator(
  viewport: { width: number; height: number }, bounds: Bounds, screen: ScreenPoint | null,
  camera: { center: Coordinate; bearing: number }, target: Coordinate,
) {
  if (screen && screen.x >= 0 && screen.x <= viewport.width && screen.y >= 0 && screen.y <= viewport.height) return null;
  const x = (bounds.left + bounds.right) / 2, y = (bounds.top + bounds.bottom) / 2;
  const radians = Math.PI / 180;
  const delta = ((target[0] - camera.center[0] + 540) % 360 - 180) * radians;
  const from = camera.center[1] * radians, to = target[1] * radians;
  const direction = Math.atan2(Math.sin(delta) * Math.cos(to),
    Math.cos(from) * Math.sin(to) - Math.sin(from) * Math.cos(to) * Math.cos(delta)) - camera.bearing * radians;
  const dx = screen ? screen.x - x : Math.sin(direction);
  const dy = screen ? screen.y - y : -Math.cos(direction);
  if (!(bounds.right > bounds.left && bounds.bottom > bounds.top) || Math.hypot(dx, dy) < 1e-8) return null;
  const scale = Math.min((bounds.right - x) / Math.abs(dx), (bounds.bottom - y) / Math.abs(dy));
  return { x: x + dx * scale, y: y + dy * scale, degrees: Math.atan2(dy, dx) / radians };
}
