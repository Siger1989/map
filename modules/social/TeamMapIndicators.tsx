import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { MapHandle } from '../map/TerrainMap';
import type { Coordinate } from '../navigation/types';
import { AvatarImage, type SocialPerson } from './avatar';
import { teamFixClock, teamMapIndicator } from './teamMapLayout';

type Location = SocialPerson & { lng: number; lat: number; time: number };
type MapBadge = { point: Location; x: number; y: number; clockShift: number; timeLabel: string; last: boolean; edge: boolean; degrees?: number };

type Rect = { left: number; top: number; right: number; bottom: number };

const UI_OBSTACLE_SELECTORS = [
  '.home-map-actions',
  '.map-scale',
  '.home-position-dock',
  '.home-camera-control',
  '.global-focus-lock',
  '.home-recording',
  ".friends-panel[data-view='list']",
  '.control-popover',
  '.section-list',
  '.area-editor',
  '.area-selection',
  '.measurement-panel',
  '.survey-dock',
  '.selection-tools',
  '.layer-window',
  '.home-map-popup',
  '.pin-editor',
  '.marker-workspace',
  '.quick-add-card',
].join(',');

function intersects(a: Rect, b: Rect) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

export function TeamMapIndicators({ map, mapReady, points, colors, onChat }: {
  map: { current: MapHandle | null }; mapReady: number; points: readonly Location[];
  colors: ReadonlyMap<string, string>; onChat: (person: SocialPerson) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [badges, setBadges] = useState<MapBadge[]>([]);
  useEffect(() => {
    const current = map.current;
    const element = host.current;
    if (!current || !element || !points.length) {
      setBadges([]);
      return;
    }
    let frame = 0;
    let previous = '';
    const refresh = () => {
      frame = 0;
      const camera = current.cameraSnapshot();
      if (!camera) return;
      const hostRect = element.getBoundingClientRect();
      const { width, height } = hostRect;
      const container = element.parentElement;
      const topbar = container?.querySelector('.home-topbar')?.getBoundingClientRect();
      const footer = container?.querySelector(".home-footer, nav[aria-label='地图功能']")?.getBoundingClientRect();
      const safeTop = Math.max(58, topbar ? Math.round(topbar.bottom - hostRect.top) + 20 : 68);
      const safeBottom = Math.min(height - 76, footer ? Math.round(footer.top - hostRect.top) - 30 : height - 86);
      const bounds = { left: 19, top: safeTop, right: width - 19, bottom: Math.max(safeTop + 40, safeBottom) };
      const obstacles: Rect[] = [];
      if (container) {
        for (const node of container.querySelectorAll(UI_OBSTACLE_SELECTORS)) {
          const rect = node.getBoundingClientRect();
          if (rect.width < 2 || rect.height < 2) continue;
          obstacles.push({
            left: rect.left - hostRect.left - 6,
            top: rect.top - hostRect.top - 6,
            right: rect.right - hostRect.left + 6,
            bottom: rect.bottom - hostRect.top + 6,
          });
        }
      }
      const occupied: [number, number][] = [];
      const result: MapBadge[] = [];
      const now = Date.now();
      for (const point of points) {
        const coordinate: Coordinate = [point.lng, point.lat];
        const screen = current.toScreen(coordinate);
        const { last, text: timeLabel } = teamFixClock(point.time, now);
        const edge = teamMapIndicator({ width, height }, bounds, screen, camera, coordinate);
        const anchor = edge ?? screen;
        if (!anchor) continue;
        let x = Math.round(anchor.x), y = Math.round(anchor.y);
        const halfClock = Math.min(44, Math.max(24, Math.round(timeLabel.length * 3.1 + 6)));
        const clockCenter = (cx: number) => Math.min(width - halfClock - 4, Math.max(halfClock + 4, cx));
        const fits = (cx: number, cy: number) => {
          if (occupied.some(([px, py]) => Math.abs(px - cx) < 64 && Math.abs(py - cy) < 46)) return false;
          const iconBox: Rect = { left: cx - 17, top: cy - 17, right: cx + 17, bottom: cy + 17 };
          const clockX = clockCenter(cx);
          const clockBox: Rect = { left: clockX - halfClock, top: cy + 16, right: clockX + halfClock, bottom: cy + 30 };
          return obstacles.every(box => !intersects(iconBox, box) && !intersects(clockBox, box));
        };
        if (edge) {
          const vertical = Math.abs(x - bounds.left) < 1 || Math.abs(x - bounds.right) < 1;
          const candidates: [number, number][] = [];
          const pushEdgeLine = (isVert: boolean, fixed: number, root: number, min: number, max: number) => {
            const clampedRoot = Math.min(max, Math.max(min, root));
            candidates.push(isVert ? [fixed, clampedRoot] : [clampedRoot, fixed]);
            for (let step = 12; step <= max - min; step += 12) {
              if (clampedRoot - step >= min) candidates.push(isVert ? [fixed, clampedRoot - step] : [clampedRoot - step, fixed]);
              if (clampedRoot + step <= max) candidates.push(isVert ? [fixed, clampedRoot + step] : [clampedRoot + step, fixed]);
            }
          };
          if (vertical) {
            pushEdgeLine(true, x, y, bounds.top, bounds.bottom);
            const nearTop = y < (bounds.top + bounds.bottom) / 2;
            pushEdgeLine(false, nearTop ? bounds.top : bounds.bottom, x, bounds.left, bounds.right);
            pushEdgeLine(false, nearTop ? bounds.bottom : bounds.top, x, bounds.left, bounds.right);
          } else {
            pushEdgeLine(false, y, x, bounds.left, bounds.right);
            const nearRight = x > (bounds.left + bounds.right) / 2;
            pushEdgeLine(true, nearRight ? bounds.right : bounds.left, y, bounds.top, bounds.bottom);
            pushEdgeLine(true, nearRight ? bounds.left : bounds.right, y, bounds.top, bounds.bottom);
          }
          const free = candidates.find(([cx, cy]) => fits(cx, cy));
          if (!free) continue;
          [x, y] = free;
          occupied.push([x, y]);
        }
        const clockX = clockCenter(x);
        const degrees = edge
          ? (screen ? Math.atan2(screen.y - y, screen.x - x) * (180 / Math.PI) : edge.degrees)
          : undefined;
        result.push({
          point, x, y: edge ? y : Math.min(y + 4, height - 16), clockShift: clockX - x, timeLabel,
          degrees, last, edge: !!edge,
        });
      }
      const key = result.map(badge => [badge.point.id, badge.point.time, badge.x, badge.y, badge.clockShift,
        badge.timeLabel, badge.edge, badge.degrees?.toFixed(0)].join(':')).join(',');
      if (key !== previous) { previous = key; setBadges(result); }
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(refresh); };
    const stop = current.watchObjectProjection(schedule);
    const timer = window.setInterval(schedule, 2_000);
    const resize = new ResizeObserver(schedule);
    resize.observe(element);
    schedule();
    return () => { stop(); resize.disconnect(); cancelAnimationFrame(frame); window.clearInterval(timer); };
  }, [map, mapReady, points]);

  return <div className="social-map-indicators" ref={host}>
    {badges.filter(badge => points.some(point => point.id === badge.point.id && point.time === badge.point.time)).map(({ point, x, y, clockShift, timeLabel, degrees, last, edge }) => {
      const label = last ? '最后位置' : '队友位置';
      const style = { left: x, top: y, '--team-color': colors.get(point.id), '--clock-shift': `${clockShift}px` } as CSSProperties;
      const timestamp = <time className="social-fix-clock" data-last={last} dateTime={new Date(point.time).toISOString()}
        aria-label={`${point.name} ${label} ${timeLabel}`}>{timeLabel}</time>;
      return edge ? <button type="button" className="social-edge-avatar" data-last={last} data-native-map-ui style={style} key={point.id}
        onClick={() => onChat(point)} aria-label={`${point.name} ${label} ${timeLabel}，私聊`} title={`${point.name} · ${timeLabel}`}>
        <span className="social-edge-shell" aria-hidden="true" style={degrees !== undefined ? { transform: `rotate(${degrees}deg)` } : undefined}>
          <svg viewBox="0 0 34 34" width="34" height="34">
            <path d="M25.48 24.77A11.5 11.5 0 1 1 25.48 9.23L32.1 16.35Q32.8 17 32.1 17.65Z" fill="currentColor" />
          </svg>
        </span>
        <AvatarImage person={point} />
        {timestamp}
      </button> : <span className="social-position-clock" style={style} key={point.id}>{timestamp}</span>;
    })}
  </div>;
}
