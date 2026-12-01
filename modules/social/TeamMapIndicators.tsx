import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { MapHandle } from '../map/TerrainMap';
import type { Coordinate } from '../navigation/types';
import { AvatarImage, type SocialPerson } from './avatar';
import { TEAM_FIX_FRESH_MS, teamMapIndicator } from './teamMapLayout';

type Location = SocialPerson & { lng: number; lat: number; time: number };
type MapBadge = { point: Location; x: number; y: number; degrees?: number; last: boolean; edge: boolean };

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
      const { width, height } = element.getBoundingClientRect();
      const bounds = { left: 30, top: 112, right: width - 68, bottom: height - 124 };
      const occupied: [number, number][] = [];
      const result: MapBadge[] = [];
      const now = Date.now();
      for (const point of points) {
        const coordinate: Coordinate = [point.lng, point.lat];
        const screen = current.toScreen(coordinate);
        const last = now - point.time > TEAM_FIX_FRESH_MS;
        const edge = teamMapIndicator({ width, height }, bounds, screen, camera, coordinate);
        if (!edge && (!last || !screen)) continue;
        let x = Math.round(edge?.x ?? screen!.x), y = Math.round(edge?.y ?? screen!.y + 14);
        if (edge) {
          const vertical = Math.abs(x - bounds.left) < 1 || Math.abs(x - bounds.right) < 1;
          const min = vertical ? bounds.top : bounds.left, max = vertical ? bounds.bottom : bounds.right;
          const root = vertical ? y : x;
          const positions = [root];
          for (let step = 44; step <= max - min; step += 44) positions.push(root + step, root - step);
          const free = positions.find(value => value >= min && value <= max && occupied.every(([px, py]) =>
            Math.hypot(px - (vertical ? x : value), py - (vertical ? value : y)) >= 39));
          if (free === undefined) continue;
          if (vertical) y = free; else x = free;
          occupied.push([x, y]);
        }
        result.push({ point, x, y, degrees: !last ? edge?.degrees : undefined, last, edge: !!edge });
      }
      const key = result.map(badge => [badge.point.id, badge.point.time, badge.x, badge.y, badge.last, badge.edge, badge.degrees?.toFixed(0)].join(':')).join(',');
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
    {badges.filter(badge => points.some(point => point.id === badge.point.id && point.time === badge.point.time)).map(({ point, x, y, degrees, last, edge }) => {
      const label = last ? '最后位置' : '队友位置';
      const style = { left: x, top: y, '--team-color': colors.get(point.id) } as CSSProperties;
      return edge ? <button type="button" className="social-edge-avatar" data-native-map-ui style={style} key={point.id}
        onClick={() => onChat(point)} aria-label={`${point.name} ${label}，私聊`} title={`${point.name} · ${label}`}>
        <AvatarImage person={point} />
        {degrees !== undefined && <span className="social-edge-arrow" aria-hidden="true" style={{ transform: `rotate(${degrees}deg)` }}>➤</span>}
        {last && <small>最后位置</small>}
      </button> : <span className="social-last-position" style={style} key={point.id}>最后位置</span>;
    })}
  </div>;
}
