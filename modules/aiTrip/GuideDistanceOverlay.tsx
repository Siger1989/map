import { useEffect, useRef, type RefObject } from 'react';
import type { MapHandle } from '../map/TerrainMap';
import type { Coordinate } from '../navigation/types';
import type { guideDistances } from './guideDistances';
import './guideDistances.css';

export function GuideDistanceOverlay({ map, labels, stops, epoch }: {
  map: RefObject<MapHandle | null>;
  labels: ReturnType<typeof guideDistances>;
  stops: Coordinate[];
  epoch: number;
}) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = root.current, view = map.current;
    if (!host || !view || !labels.length) return;
    const nodes = Array.from(host.children) as HTMLElement[];
    let frame = 0;
    const draw = () => {
      frame = 0;
      const width = host.clientWidth, height = host.clientHeight;
      const used: Array<[number, number, number, number]> = [];
      for (const stop of stops) {
        const p = view.toScreen(stop);
        if (p) used.push([p.x - 42, p.y - 39, p.x + 42, p.y + 6]);
      }
      labels.forEach((label, i) => {
        const node = nodes[i], p = view.toScreen(label.coordinates);
        if (!p || p.x < 0 || p.y < 0 || p.x > width || p.y > height) {
          node.hidden = true;
          return;
        }
        // Offset coincident outbound/return labels. Keep the badge close to its leg
        // and suppress collisions at overview zoom until there is room.
        const half = label.text.startsWith('直线') ? 50 : 37;
        const x = Math.round(Math.min(width - half, Math.max(half, p.x)));
        const y = [0, 25, -25, 50, -50].map(d => Math.round(p.y + d)).find(y =>
          y > 11 && y < height - 11 && !used.some(([l,t,r,b]) =>
            x + half > l && x - half < r && y + 12 > t && y - 12 < b));
        node.hidden = y === undefined;
        if (y === undefined) return;
        used.push([x - half, y - 12, x + half, y + 12]);
        node.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%,-50%)';
        node.style.setProperty('--leg-dy', (p.y - y) + 'px');
        node.style.setProperty('--leg-dx', (p.x - x) + 'px');
      });
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(draw); };
    const unsubscribe = view.watchObjectProjection(schedule);
    const resize = new ResizeObserver(schedule);
    resize.observe(host);
    schedule();
    return () => { unsubscribe(); resize.disconnect(); cancelAnimationFrame(frame); };
  }, [map, labels, stops, epoch]);
  return labels.length ? <div className="guide-leg-labels" ref={root} aria-label="攻略分段距离">
    {labels.map(label => <span key={label.id} hidden>{label.text}</span>)}
  </div> : null;
}
