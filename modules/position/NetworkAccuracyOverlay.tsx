import { useEffect, useRef } from 'react';
import type { MapHandle } from '../map/TerrainMap';
import type { PositionFix } from './types';

/** Screen-space outline for the web map, matching the native terrain circle. */
export function NetworkAccuracyOverlay({ map, mapReady, fix }: {
  map: { current: MapHandle | null }; mapReady: number; fix: PositionFix;
}) {
  const ring = useRef<SVGPathElement>(null);
  useEffect(() => {
    if ('ShantuNativeMap' in window || fix.accuracy <= 0) return;
    const current = map.current;
    const path = ring.current;
    if (!current || !path) return;
    const [lng, lat] = fix.coordinates;
    const dLat = Math.min(fix.accuracy, 50_000) / 111_320;
    const dLng = dLat / Math.max(0.01, Math.cos(lat * Math.PI / 180));
    let animation = 0;
    function update() {
      animation = 0;
      if (!current || !path) return;
      const points = Array.from({ length: 32 }, (_, index) => {
        const angle = index * Math.PI / 16;
        return current.toScreen([lng + dLng * Math.sin(angle), lat + dLat * Math.cos(angle)]);
      });
      if (!points.every(point => point && Number.isFinite(point.x) && Number.isFinite(point.y))) {
        path.removeAttribute('d');
        return;
      }
      path.setAttribute('d', 'M' + points.map(point => point!.x.toFixed(1) + ' ' + point!.y.toFixed(1)).join('L') + 'Z');
    }
    const schedule = () => { if (!animation) animation = requestAnimationFrame(update); };
    const stop = current.watchObjectProjection(schedule);
    schedule();
    return () => { stop(); cancelAnimationFrame(animation); };
  }, [map, mapReady, fix.coordinates[0], fix.coordinates[1], fix.accuracy]);
  return <svg className="network-accuracy-outline" aria-hidden="true"><path ref={ring} /></svg>;
}
