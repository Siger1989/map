export type ElevationPalette = 'natural' | 'vivid';
export type LayerSettings = {
  rasterDatums?: Record<string, import('../mapSources/coordinates').RasterDatum>;
  terrain: boolean;
  /** Soft distant horizon aerial perspective in 3D view; defaults to true. */
  atmosphericHaze?: boolean;
  /** Subtle DEM relief shading over satellite and terrain basemaps; defaults to true. */
  microHillshade?: boolean;
  satellite: boolean;
  satelliteProvider?: 'sentinel' | 'tianditu';
  offlineBasemap?: boolean;
  tiandituBase?: 'vec' | 'img' | 'ter';
  tiandituLabels?: 'auto' | 'cva' | 'cia' | 'cta' | 'vector' | 'none';
  tiandituBoundaries?: boolean;
  offlineMaxZoom?: number | null;
  contours: boolean;
  /** Native black-background outdoor contour presentation; leaves other layer preferences intact. */
  outdoorContours?: boolean;
  contourInterval?: import('../terrain/contourInterval').ContourInterval;
  elevationColors: boolean;
  elevationColorsOpacity: number;
  /** Elevation color ramp style: muted Swiss-like 'natural' or legacy high-contrast 'vivid'. */
  elevationPalette?: ElevationPalette;
  geology: boolean;
  geologySource: 'world' | 'geocloud20w';
  geologyOpacity: number;
  roads: boolean;
  roadsOpacity?: number;
  rasterLevel?: number | null;
  rasterQuality?: 'standard' | 'high';
  labels: boolean;
  exaggeration: number;
  /** The old 'latest' storage value is accepted by migration and treated as detail. */
  imageryMode: 'detail' | 'latest';
};
export const DEFAULT_TIANDITU_LABELS = 'vector' as const;
export const TRUE_TERRAIN_SCALE = 1;
export const DEFAULT_LAYERS: LayerSettings = {
  terrain: true,
  atmosphericHaze: true,
  microHillshade: true,
  satellite: false,
  satelliteProvider: 'sentinel',
  contours: false,
  outdoorContours: false,
  contourInterval: 30,
  elevationColors: false,
  elevationColorsOpacity: 1,
  elevationPalette: 'natural',
  geology: false,
  geologySource: 'world',
  geologyOpacity: 0.85,
  roads: true,
  roadsOpacity: 1,
  rasterLevel: null,
  rasterQuality: 'high',
  labels: true,
  tiandituLabels: DEFAULT_TIANDITU_LABELS,
  exaggeration: TRUE_TERRAIN_SCALE,
  imageryMode: 'detail',
};
/** Fixed raster levels take precedence; otherwise missing preferences use the high detail default. */
export function usesHighRasterQuality(settings: Pick<LayerSettings, 'rasterLevel' | 'rasterQuality'>): boolean {
  return settings.rasterLevel == null && (settings.rasterQuality ?? 'high') === 'high';
}
/** Apply display changes, keeping the original DEM scale and dropping retired weather controls. */
export function applyLayerPatch(
  current: LayerSettings,
  patch: Partial<LayerSettings>,
): LayerSettings {
  const next = { ...current, ...patch, exaggeration: TRUE_TERRAIN_SCALE } as LayerSettings & Record<string, unknown>;
  for (const key of ['clouds', 'cloudOpacity', 'cloudTime', 'rain', 'temperature', 'opacity']) delete next[key];
  next.imageryMode = 'detail';
  // Geology source selection is retired; old settings/clients always resolve
  // to the public global geology layer.
  next.geologySource = 'world';
  if (patch.tiandituBase) {
    next.satelliteProvider = patch.satelliteProvider ?? 'tianditu';
    next.satellite = patch.tiandituBase === 'img';
    next.offlineBasemap = patch.offlineBasemap ?? false;
  } else if (patch.satellite !== undefined) next.tiandituBase = patch.satellite ? 'img' : 'vec';
  if (patch.satellite === true && patch.offlineBasemap !== true) next.offlineBasemap = false;
  if (patch.geology === true) next.elevationColors = false;
  else if (patch.elevationColors === true) next.geology = false;
  return next;
}
export type Point = { lng: number; lat: number; elevation: number | null };
export type ViewState = { bearing: number; pitch: number; zoom: number };
export const INITIAL_VIEW = {
  center: [0, 20] as [number, number],
  zoom: 1,
  pitch: 0,
  bearing: 0,
};
