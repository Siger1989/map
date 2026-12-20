import type { StyleSpecification } from 'maplibre-gl';
import type { Coordinate } from '../navigation/types';
import type { GuideBaseMap } from './guideBaseMap';

export type ShareMapStyle = {
  style: StyleSpecification;
  attribution: string;
  /** Native hosts print an independent native map without moving the live camera. */
  renderNative?: (data: import('./data').ShareRoute, signal: AbortSignal) => Promise<HTMLCanvasElement>;
  renderNativeGuide?: (points: Coordinate[], signal: AbortSignal) => Promise<GuideBaseMap>;
};

/** Copy current basemap/thematic layers; route editing and location overlays are supplied separately. */
export function currentShareMapStyle(input: StyleSpecification): ShareMapStyle {
  const layers = input.layers.filter(layer => {
    if ((layer.type as string) === 'custom' || layer.layout?.visibility === 'none') return false;
    if (!('source' in layer)) return true;
    const source = input.sources[layer.source];
    return source && ['vector','raster','raster-dem','image'].includes(source.type);
  });
  const ids = new Set(layers.flatMap(layer => 'source' in layer ? [layer.source] : []));
  if (input.terrain) ids.add(input.terrain.source);
  const sources = Object.fromEntries(Object.entries(input.sources).filter(([id]) => ids.has(id)));
  const attribution = [...new Set(Object.values(sources).flatMap(source => 'attribution' in source && source.attribution
    ? [source.attribution.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&copy;/g, '©').trim()] : []))].join(' · ');
  return { style: structuredClone({ ...input, sources, layers }), attribution: attribution || '当前地图图源' };
}
