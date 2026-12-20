import { freeMap } from './presets.ts';
import type { MapSource } from './types.ts';
import { applyLayerPatch, TRUE_TERRAIN_SCALE, type LayerSettings } from '../map/types.ts';

/** Restore a selected built-in or local map only while its definition still exists. */
export function resolveAvailableMapSelection(id: string | null, maps: MapSource[]): string {
  return id && (freeMap(id) || maps.some((map) => map.id === id)) ? id : '';
}

/** Map IDs are assigned per device. Resolve the bundled presets after seeding. */
export function resolveInitialMapSelection(
  id: string | null, maps: MapSource[], hasLayerPreferences: boolean,
  upgrade?: Pick<LayerSettings, 'satellite' | 'satelliteProvider' | 'tiandituBase' | 'offlineBasemap'> | null,
): string {
  const fresh = id === null && !hasLayerPreferences;
  const bing = maps.find(map => map.kind === 'online' && map.ovmap?.sourceId === 201 && map.name === '必应卫星图（19级）');
  const previousSatellite = !!upgrade && !upgrade.offlineBasemap && (
    (!!bing && id === bing.id) ||
    (!id && upgrade.satelliteProvider === 'tianditu' && (upgrade.tiandituBase ?? (upgrade.satellite ? 'img' : 'vec')) === 'img') ||
    maps.some(map => map.id === id && map.kind === 'online' && map.ovmap?.sourceId === 235 && map.name === '【天地图】卫星图2025')
  );
  if (fresh || previousSatellite) {
    const tencent = maps.find(map => map.kind === 'online' && map.ovmap?.sourceId === 243 && map.name === '【腾讯】卫星地图');
    if (tencent) return tencent.id;
  }
  return fresh ? bing?.id ?? '' : resolveAvailableMapSelection(id, maps);
}

type BasemapOverlays = Pick<LayerSettings,
  | 'terrain'
  | 'contours'
  | 'contourInterval'
  | 'elevationColors'
  | 'elevationColorsOpacity'
  | 'geology'
  | 'geologySource'
  | 'geologyOpacity'
  | 'roads'
  | 'roadsOpacity'
  | 'labels'
  | 'tiandituLabels'
  | 'tiandituBoundaries'
>;

/** Switch source-owned basemap settings while retaining this map's independent layers. */
export function settingsForBasemapSource(
  target: LayerSettings,
  current: LayerSettings,
): LayerSettings {
  const overlays: BasemapOverlays = {
    terrain: current.terrain,
    contours: current.contours,
    contourInterval: current.contourInterval,
    elevationColors: current.elevationColors,
    elevationColorsOpacity: current.elevationColorsOpacity,
    geology: current.geology,
    geologySource: 'world',
    geologyOpacity: current.geologyOpacity,
    roads: current.roads,
    roadsOpacity: current.roadsOpacity,
    labels: current.labels,
    tiandituLabels: current.tiandituLabels,
    tiandituBoundaries: current.tiandituBoundaries,
  };
  return { ...target, ...overlays, exaggeration: TRUE_TERRAIN_SCALE, imageryMode: 'detail' };
}

/** Apply source-panel changes without treating its layer controls as a basemap switch. */
export function sourcePanelSettings(
  patch: Partial<LayerSettings>,
  current: LayerSettings,
): { settings: LayerSettings; sourceChanged: boolean } {
  const target = applyLayerPatch(current, patch);
  const sourceChanged = (
    patch.satellite !== undefined ||
    patch.satelliteProvider !== undefined ||
    patch.imageryMode !== undefined ||
    patch.tiandituBase !== undefined ||
    patch.offlineBasemap !== undefined
  );
  return {
    settings: sourceChanged ? settingsForBasemapSource(target, current) : target,
    sourceChanged,
  };
}
