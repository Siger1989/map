import { newAnnotation, type Annotation } from '../annotations/data.ts';
import { placeMarkerDefaults, existingPlaceMarker } from '../annotations/placeMarker.ts';
import { collectData } from '../dataTransfer/storage.ts';
import { saveWorkbench } from '../collections/workbenchStore.ts';
import { coordinate, metresBetween, type RoutePlace } from '../navigation/types.ts';
import type { ManualTrack } from '../tracks/drawing.ts';
import type { TripAnswer } from './client.ts';

export type Stop = TripAnswer['stops'][number];
export type Match = Stop & { options: RoutePlace[]; selected: number };
export type Preview = { pins: Annotation[]; lines: ManualTrack[] };
export const emptyPreview: Preview = { pins: [], lines: [] };
const normalize = (s: string) => s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}]/gu, '');

export function matchStop(stop: Stop, hits: RoutePlace[]): Match {
  const term = normalize(stop.name);
  const city = normalize(stop.city).replace(/市$/, '');
  const options: RoutePlace[] = [];
  for (const p of hits) {
    if (!coordinate(p.coordinates) || !p.name || !term || !normalize(p.name).includes(term)) continue;
    if (options.some(q => normalize(q.name) === normalize(p.name) && metresBetween(q.coordinates, p.coordinates) < 45)) continue;
    options.push(p);
  }
  const exact = options.filter(p => normalize(p.name) === term);
  const p = exact[0];
  const certain = exact.length === 1 && p?.precision === 'poi' && city && normalize(p.name + (p.detail || '')).includes(city);
  return { ...stop, options: [...exact, ...options.filter(p => !exact.includes(p))].slice(0, 8), selected: certain ? 0 : -1 };
}

export function previewOf(rows: Match[]): Preview {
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
      ...placeMarkerDefaults(place), color: '#4cddbd',
      note: [place.detail, row.note].filter(Boolean).join('\n').slice(0, 500) };
    pins.push(pin);
    if (!part.length || metresBetween(part[part.length-1]!,place.coordinates) > 1) part.push(place.coordinates);
  }
  if (part.length > 1) segments.push(part);
  const name = ('攻略示意线 · ' + pins.map(p => p.name).join(' → ')).slice(0,60);
  const lines: ManualTrack[] = segments.length ? [{ id:'trip-preview-line', name, segments, createdAt:0,
    source:'manual', style:{color:'#4cddbd',width:4} }] : [];
  return { pins, lines };
}

export function savePreview(preview: Preview, storage: Storage = localStorage) {
  if (!preview.pins.length) throw new Error('请先核对地点');
  const before = collectData(storage);
  const annotations = [...before.annotations];
  const tracks = [...before.tracks];
  const id = 'trip-' + Date.now() + '-' + Math.random().toString(36).slice(2);
  for (const [i,pin] of preview.pins.entries()) {
    const existing = existingPlaceMarker(annotations, pin);
    if (!existing) annotations.push({...pin, id: id + '-' + i});
    else if (existing.visible === false) {
      annotations[annotations.indexOf(existing)] = { ...existing, visible: true };
    }
  }
  const line = preview.lines[0];
  if (line) {
    const old = tracks.find(t => t.name === line.name && t.source === 'manual' && JSON.stringify(t.segments) === JSON.stringify(line.segments));
    if (!old) tracks.push({...line, id, createdAt:Date.now()});
    else if (old.hidden) tracks[tracks.indexOf(old)] = { ...old, hidden:false };
  }
  saveWorkbench(before, {...before, annotations, tracks}, storage);
}
