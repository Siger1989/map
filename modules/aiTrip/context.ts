import type { RoutePlace } from '../navigation/types';
export type TripExtras = {
  origin?:RoutePlace; text?:string; weather?:string; references?:RoutePlace[];
};
export function selectedContext(x:TripExtras) {
  return [x.origin && x.text, x.origin && x.weather, ...(x.references || []).map(p =>
    [p.name, p.detail?.slice(0,250), '经纬度 '+p.coordinates.map(n=>n.toFixed(5)).join(', ')].filter(Boolean).join(' · '))].filter(Boolean).join('\n');
}
