import { DEFAULT_LAYERS, TRUE_TERRAIN_SCALE, type LayerSettings } from './types.ts';

export const LAYER_PREFERENCES_KEY = 'shantu.map.layer-preferences.v1';
const CURRENT_VERSION = 1;
type PersistedLayers = Omit<LayerSettings, 'rasterDatums' | 'offlineMaxZoom'>;

function normalizeLayerPreferences(settings: LayerSettings): LayerSettings {
  const result = { ...settings, exaggeration: TRUE_TERRAIN_SCALE } as LayerSettings & Record<string, unknown>;
  for (const key of ['clouds', 'cloudOpacity', 'cloudTime', 'rain', 'temperature', 'opacity']) delete result[key];
  result.imageryMode = 'detail';
  return result;
}
function bounded(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

/** Parse user-selected map display settings; unknown and malformed fields use defaults. */
export function parseLayerPreferences(raw: string | null, fallback: LayerSettings = DEFAULT_LAYERS): LayerSettings | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const envelope = parsed as { version?: unknown; layers?: unknown };
    if (envelope.version !== 1 || !envelope.layers || typeof envelope.layers !== 'object' || Array.isArray(envelope.layers)) return null;
    const value = envelope.layers as Record<string, unknown>;
    const result = normalizeLayerPreferences(fallback);
    const booleans = ['terrain', 'atmosphericHaze', 'microHillshade', 'satellite', 'offlineBasemap', 'tiandituBoundaries', 'contours', 'outdoorContours', 'elevationColors', 'geology', 'roads', 'labels'] as const;
    for (const key of booleans) if (typeof value[key] === 'boolean') Object.assign(result, { [key]: value[key] });
    if (value.elevationPalette === 'natural' || value.elevationPalette === 'vivid') result.elevationPalette = value.elevationPalette;
    if (value.satelliteProvider === 'sentinel' || value.satelliteProvider === 'tianditu') result.satelliteProvider = value.satelliteProvider;
    if (value.tiandituBase === 'vec' || value.tiandituBase === 'img' || value.tiandituBase === 'ter') result.tiandituBase = value.tiandituBase;
    if (['auto', 'cva', 'cia', 'cta', 'vector', 'none'].includes(String(value.tiandituLabels))) result.tiandituLabels = value.tiandituLabels as LayerSettings['tiandituLabels'];
    // Retain the legacy field in the versioned format for compatibility, but
    // migrate its retired detailed source choice back to the public world map.
    result.geologySource = 'world';
    if (value.contourInterval === 30 || value.contourInterval === 50 || value.contourInterval === 100 || value.contourInterval === 200) result.contourInterval = value.contourInterval;
    if (bounded(value.elevationColorsOpacity, 0, 1)) result.elevationColorsOpacity = value.elevationColorsOpacity;
    if (bounded(value.geologyOpacity, 0, 1)) result.geologyOpacity = value.geologyOpacity;
    if (bounded(value.roadsOpacity, 0, 1)) result.roadsOpacity = value.roadsOpacity;
    if (value.rasterLevel === null || bounded(value.rasterLevel, 0, 24)) result.rasterLevel = value.rasterLevel;
    if (value.rasterQuality === 'standard' || value.rasterQuality === 'high') result.rasterQuality = value.rasterQuality;
    // Retired weather keys and offline package caps are intentionally ignored.
    delete result.offlineMaxZoom;
    return result;
  } catch { return null; }
}

export function readLayerPreferences(fallback: LayerSettings = DEFAULT_LAYERS): LayerSettings {
  try {
    const raw = localStorage.getItem(LAYER_PREFERENCES_KEY);
    const settings = parseLayerPreferences(raw, fallback) ?? normalizeLayerPreferences(fallback);
    // Migrate retired values in place, preserving unknown/future user
    // settings and the existing preference envelope.
    if (raw) {
      try {
        const stored: unknown = JSON.parse(raw);
        if (stored && typeof stored === 'object' && !Array.isArray(stored)) {
          const envelope = stored as { version?: unknown; layers?: unknown };
          if (envelope.version === 1 && envelope.layers && typeof envelope.layers === 'object' && !Array.isArray(envelope.layers)) {
            const layers = envelope.layers as Record<string, unknown>;
            const patch: Partial<LayerSettings> = {};
            if (layers.geologySource === 'geocloud20w') patch.geologySource = 'world';
            if (layers.imageryMode === 'latest') patch.imageryMode = 'detail';
            if ('exaggeration' in layers && layers.exaggeration !== TRUE_TERRAIN_SCALE) patch.exaggeration = TRUE_TERRAIN_SCALE;
            if (Object.keys(patch).length) {
              localStorage.setItem(LAYER_PREFERENCES_KEY, JSON.stringify({ ...envelope, layers: { ...layers, ...patch } }));
            }
          }
        }
      } catch { /* The preference result remains safely normalized in memory. */ }
    }
    return { ...settings, geologySource: 'world' };
  }
  catch { return { ...normalizeLayerPreferences(fallback), geologySource: 'world' }; }
}

export function saveLayerPreferences(settings: LayerSettings): void {
  const { rasterDatums: _rasterDatums, offlineMaxZoom: _offlineMaxZoom, ...layers } = settings;
  try {
    const current = localStorage.getItem(LAYER_PREFERENCES_KEY);
    if (current) {
      try {
        const stored: unknown = JSON.parse(current);
        const version = stored && typeof stored === 'object' && !Array.isArray(stored)
          ? (stored as { version?: unknown }).version
          : undefined;
        if (typeof version === 'number' && Number.isFinite(version) && version > CURRENT_VERSION) return;
      } catch { /* Corrupt current data is safe to replace with a valid snapshot. */ }
    }
    const persisted: PersistedLayers = { ...normalizeLayerPreferences(layers), geologySource: 'world' };
    localStorage.setItem(LAYER_PREFERENCES_KEY, JSON.stringify({ version: CURRENT_VERSION, layers: persisted satisfies PersistedLayers }));
  }
  catch { /* A full or disabled store must not interrupt map controls. */ }
}
