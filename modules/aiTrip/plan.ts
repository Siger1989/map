import { newAnnotation, type Annotation } from '../annotations/data.ts';
import { placeMarkerDefaults, existingPlaceMarker } from '../annotations/placeMarker.ts';
import { collectData } from '../dataTransfer/storage.ts';
import { saveWorkbench } from '../collections/workbenchStore.ts';
import { coordinate, metresBetween, type Coordinate, type RoutePlace } from '../navigation/types.ts';
import type { ManualTrack } from '../tracks/drawing.ts';
import type { TripAnswer } from './client.ts';
import { closeBoundary, type MapArea } from '../areas/data.ts';
import type { PlannedRoute } from '../navigation/types.ts';
import { MARKER_ICONS } from '../annotations/icons.ts';

export type Stop = TripAnswer['stops'][number];
export type Match = Stop & { options: RoutePlace[]; selected: number };
export type GuideLeg = { coordinates: Coordinate; metres: number; straight: boolean };
export type Preview = { pins: Annotation[]; lines: (ManualTrack & { guideLegs?: GuideLeg[] })[]; areas?: MapArea[] };
export type GuideRouteStyle = { color: string; width: number };
export const defaultGuideRouteStyle: GuideRouteStyle = { color: '#4cddbd', width: 4 };
export const emptyPreview: Preview = { pins: [], lines: [] };
const normalize = (s: string) => s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}]/gu, '');

export function matchStop(stop: Stop, hits: RoutePlace[]): Match {
  const city = normalize(stop.city).replace(/市$/, '');
  const canonical=(name:string)=>{
    const n=normalize(name);
    if(!city || !n.startsWith(city))return n;
    const short=n.slice(city.length).replace(/^市/,'');
    return short.length>=2?short:n;
  };
  const term=canonical(stop.name);
  const options:RoutePlace[]=[];
  const inCity=(p:RoutePlace)=>!!city && (normalize(p.name).startsWith(city)||normalize(p.detail||'').includes(city));
  for (const p of hits) {
    if (!coordinate(p.coordinates) || !p.name || !term || !canonical(p.name).includes(term)) continue;
    const duplicate=options.findIndex(q=>canonical(q.name)===canonical(p.name) && metresBetween(q.coordinates,p.coordinates)<45);
    if(duplicate<0)options.push(p);
    else if(inCity(p)&&!inCity(options[duplicate]!))options[duplicate]=p;
  }
  const exact=options.filter(p=>canonical(p.name)===term);
  const p=exact[0];
  const certain=exact.length===1 && p && (inCity(p)||(!city && p.precision==='poi')) &&
    (p.precision==='poi'||p.precision==='address'||!p.precision);
  return { ...stop, options: [...exact, ...options.filter(p => !exact.includes(p))].slice(0, 8), selected: certain ? 0 : -1 };
}

export function previewOf(rows: Match[], mode: 'line'|'area'|'pins'|'bicycle'|'pedestrian'|'auto' = 'line', route: PlannedRoute|null = null, style: GuideRouteStyle = defaultGuideRouteStyle): Preview {
  const pins: Annotation[] = [];
  const segments: ManualTrack['segments'] = [];
  let part: ManualTrack['segments'][number] = [];
  for (const [i, row] of rows.entries()) {
    const place = row.options[row.selected];
    if (!place) {
      // A missing stop must not invent a shortcut through an unknown location.
      if (part.length > 1) segments.push(part);
      part = [];
      continue;
    }
    const pin = { ...newAnnotation('pin', place.coordinates, null, 'trip-preview-' + i),
      ...placeMarkerDefaults(place), color: row.color && /^#[0-9a-f]{6}$/i.test(row.color) ? row.color : '#4cddbd', icon: row.icon && Object.hasOwn(MARKER_ICONS,row.icon) ? row.icon : placeMarkerDefaults(place).icon, name: (row.name || place.name).slice(0,60),
      note: row.note.trim().slice(0,500) || (place.detail || '').slice(0,500) };
    pins.push(pin);
    if (mode === 'line' && (!part.length || metresBetween(part[part.length-1]!,place.coordinates) > 1)) part.push(place.coordinates);
  }
  if (part.length > 1) segments.push(part);
  const routeTitle = {bicycle:'骑行',pedestrian:'步行',auto:'驾车',line:'示意线',area:'区域',pins:'标记'}[mode];
  const name = ('攻略' + routeTitle + ' · ' + pins.map(p => p.name).join(' → ')).slice(0,60);
  if (mode === 'area' && rows.length && rows.every(r => r.options[r.selected])) {
    try { const boundary = closeBoundary(rows.map(r=>r.options[r.selected]!.coordinates)); return { pins, lines:[], areas:[{id:'trip-preview-area',name,note:rows.map(r=>r.note).filter(Boolean).join('\n').slice(0,500),color:'#4cddbd',visible:true,boundary,createdAt:0}] }; } catch { return {pins,lines:[]}; }
  }
  const lines: ManualTrack[] = mode === 'line' && segments.length ? [{ id:'trip-preview-line', name, segments, createdAt:0, source:'manual', style }] : [];
  if (mode === 'bicycle' || mode === 'pedestrian' || mode === 'auto') return {pins,lines:route?.coordinates?.length ? [{id:'trip-preview-line',name,segments:[route.coordinates],createdAt:0,source:'manual',style }] : []};
  return { pins, lines };
}

export function savePreview(preview: Preview, storage: Storage = localStorage, replaceNotes = false) {
  if (!preview.pins.length && !preview.areas?.length) throw new Error('请先核对地点');
  const before = collectData(storage);
  const annotations = [...before.annotations];
  const tracks = [...before.tracks];
  const id = 'trip-' + Date.now() + '-' + Math.random().toString(36).slice(2);
  for (const [i,pin] of preview.pins.entries()) {
    const existing = existingPlaceMarker(annotations, pin);
    if (!existing) annotations.push({...pin, id: id + '-' + i});
    else if (replaceNotes) annotations[annotations.indexOf(existing)] = {...existing,color:pin.color,icon:pin.icon,note:pin.note,visible:true};
    else if (existing.visible === false) annotations[annotations.indexOf(existing)] = { ...existing, visible: true };
  }
  const line = preview.lines[0];
  if (line) {
    const old = tracks.find(t => t.name === line.name && t.source === 'manual' && JSON.stringify(t.segments) === JSON.stringify(line.segments));
    if (!old) tracks.push({...line, id, createdAt:Date.now()});
    else if (old.hidden) tracks[tracks.indexOf(old)] = { ...old, hidden:false };
  }
  const areas = [...(before.areas || [])];
  for (const [i, area] of (preview.areas || []).entries()) {
    if (!areas.some(a=>a.name===area.name && JSON.stringify(a.boundary)===JSON.stringify(area.boundary))) {
      areas.push({...area,id:id+'-area-'+i,createdAt:Date.now()});
    }
  }
  saveWorkbench(before, {...before, annotations, tracks, ...(preview.areas?.length ? {areas} : {})}, storage);
}

export function hasPinChanges(preview: Preview, storage: Storage = localStorage): boolean {
 const existing=collectData(storage).annotations;
 return preview.pins.some(pin=>{const old=existingPlaceMarker(existing,pin);return !!old && (old.color!==pin.color||old.icon!==pin.icon||old.note!==pin.note||old.name!==pin.name);});
}
