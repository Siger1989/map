import { planRoute } from '../navigation/provider.ts';
import { coordinate, type PlannedRoute, type RoutePlace } from '../navigation/types.ts';
import type { Match } from './plan.ts';
import type { TripMode } from './client.ts';

type RoadMode = 'bicycle'|'pedestrian'|'auto';

export function isRoad(mode: TripMode): mode is RoadMode {
  return mode==='bicycle'||mode==='pedestrian'||mode==='auto';
}

function roadPlaces(rows: Match[]): RoutePlace[] | null {
  const places=rows.map(row=>row.options[row.selected]);
  if (places.length<2 || !places.every((p):p is RoutePlace=>!!p && coordinate(p.coordinates))) return null;
  return places;
}

export function roadKey(rows: Match[], mode: TripMode): string | null {
  const places=isRoad(mode) ? roadPlaces(rows) : null;
  return places ? JSON.stringify([mode, ...places.map(p=>p.coordinates)]) : null;
}

export async function buildRoad(rows: Match[], mode: RoadMode, signal: AbortSignal): Promise<PlannedRoute> {
  const places=roadPlaces(rows);
  if (!places) throw new Error('请先选择全部路线地点');
  return planRoute(places[0]!,places.at(-1)!,mode,signal,places.slice(1,-1));
}

export async function climbMetres(route: PlannedRoute, signal: AbortSignal): Promise<number|null> {
  const coords=route.coordinates.filter(coordinate);
  if (coords.length<2) return null;
  if(signal.aborted) throw new DOMException('Aborted','AbortError');
  const count=Math.min(80,coords.length), sampled: number[]=[];
  const points=Array.from({length:count},(_,i)=>coords[Math.round(i*(coords.length-1)/(count-1))]!);
  const locations=points.map(([longitude,latitude])=>`${latitude},${longitude}`).join('|');
  const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),7000);
  const abort=()=>controller.abort(); signal.addEventListener('abort',abort,{once:true});
  try {
    const response=await fetch(`https://api.open-elevation.com/api/v1/lookup?locations=${encodeURIComponent(locations)}`,{signal:controller.signal});
    if(!response.ok) return null;
    const body=await response.json() as {results?:{elevation?:number}[]};
    if(!Array.isArray(body.results)||body.results.length!==count||!body.results.every(x=>Number.isFinite(x.elevation))) return null;
    sampled.push(...body.results.map(x=>x.elevation!));
  } catch(e) { if(signal.aborted) throw e; return null; }
  finally { clearTimeout(timer); signal.removeEventListener('abort',abort); }
  let ascent=0; for(let i=1;i<sampled.length;i++) ascent+=Math.max(0,sampled[i]!-sampled[i-1]!);
  return ascent;
}
