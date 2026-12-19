import type { GeoJSONSource, Map } from 'maplibre-gl';
import { Body, Equator, Horizon, Observer, SiderealTime } from 'astronomy-engine';

type SkySpecification = NonNullable<Parameters<Map['setSky']>[0]>;
type Rgb = [number, number, number];

/** Clear daytime sky synced with SkyViewer (`modules/sky/skyScene.ts`). */
export const CLEAR_DAY_SKY: SkySpecification = {
  'sky-color': '#266eb8',
  'horizon-color': '#b8d6eb',
  'fog-color': '#cfe0ee',
  'sky-horizon-blend': 0.56,
  'horizon-fog-blend': 0.82,
  'fog-ground-blend': 0.42,
  'atmosphere-blend': 1,
};

/** Legacy clear sky without distant mountain haze for side-by-side comparison. */
export const CLEAR_DAY_SKY_NO_HAZE: SkySpecification = {
  'sky-color': '#266eb8',
  'horizon-color': '#b8d6eb',
  'fog-color': '#cfe0ee',
  'sky-horizon-blend': 0.65,
  'horizon-fog-blend': 0.25,
  'fog-ground-blend': 0.96,
  'atmosphere-blend': 1,
};

export const SOLAR_TERMINATOR_SOURCE_ID = 'solar-terminator';
export const SOLAR_PENUMBRA_LAYER_ID = 'solar-night-penumbra';
export const SOLAR_UMBRA_LAYER_ID = 'solar-night-umbra';
export const SOLAR_TERMINATOR_GLOW_LAYER_ID = 'solar-terminator-glow';

const NIGHT_HORIZON: Rgb = [0.018, 0.025, 0.044];
const DAY_HORIZON: Rgb = [0.72, 0.84, 0.92];
const DUSK_HORIZON: Rgb = [0.96, 0.51, 0.28];
const NIGHT_ZENITH: Rgb = [0.003, 0.005, 0.014];
const DAY_ZENITH: Rgb = [0.15, 0.43, 0.72];
const SPACE_DEEP: Rgb = [0.004, 0.007, 0.018];

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;
const MERCATOR_MAX_LAT = 85.05;

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function mixRgb(a: Rgb, b: Rgb, t: number): Rgb {
  const c = clamp(t, 0, 1);
  return [a[0] + (b[0] - a[0]) * c, a[1] + (b[1] - a[1]) * c, a[2] + (b[2] - a[2]) * c];
}

function rgbToHex(rgb: Rgb): string {
  const ch = rgb.map((v) => Math.round(clamp(v, 0, 1) * 255).toString(16).padStart(2, '0'));
  return `#${ch[0]}${ch[1]}${ch[2]}`;
}

function wrapLon(lon: number): number {
  let out = ((lon + 180) % 360 + 360) % 360 - 180;
  if (out === -180 && lon > 0) out = 180;
  return out;
}

/** Exact subsolar geographic coordinates (lat, lon in degrees) for the given UTC date. */
export function subsolarLatLon(date = new Date()): { lat: number; lon: number } {
  const observer = new Observer(0, 0, 0);
  const eq = Equator(Body.Sun, date, observer, true, false);
  const gastHours = SiderealTime(date);
  return {
    lat: eq.dec,
    lon: wrapLon((eq.ra - gastHours) * 15),
  };
}

/** Exact sublunar geographic coordinates (lat, lon in degrees) for the given UTC date. */
export function sublunarLatLon(date = new Date()): { lat: number; lon: number } {
  const observer = new Observer(0, 0, 0);
  const eq = Equator(Body.Moon, date, observer, true, false);
  const gastHours = SiderealTime(date);
  return {
    lat: eq.dec,
    lon: wrapLon((eq.ra - gastHours) * 15),
  };
}

/**
 * Solve latitude where solar altitude equals `altitudeDeg` along meridian `lonDeg`,
 * returning a value clamped to Web Mercator latitude bounds.
 */
function terminatorLatitudeAtLon(
  lonDeg: number,
  sunLatDeg: number,
  sunLonDeg: number,
  altitudeDeg: number,
): number {
  // Keep a tiny non-zero declination at exact equinox so the night polygon pole stays unambiguous.
  const safeSunLat = Math.abs(sunLatDeg) < 0.05 ? (sunLatDeg >= 0 ? 0.05 : -0.05) : sunLatDeg;
  const phiS = safeSunLat * RAD;
  const dLon = (lonDeg - sunLonDeg) * RAD;
  const A = Math.sin(phiS);
  const B = Math.cos(phiS) * Math.cos(dLon);
  const R = Math.hypot(A, B);
  const sinH = Math.sin(altitudeDeg * RAD);
  const darkPole = safeSunLat > 0 ? -MERCATOR_MAX_LAT : MERCATOR_MAX_LAT;

  if (R < 1e-9) return darkPole;
  if (sinH >= R) return -darkPole;
  if (sinH <= -R) return darkPole;

  const alpha = Math.atan2(B, A);
  const base = Math.asin(clamp(sinH / R, -1, 1));
  const candidates = [base - alpha, Math.PI - base - alpha, -Math.PI - base - alpha];
  for (const rad of candidates) {
    let wrapped = rad;
    while (wrapped > Math.PI) wrapped -= 2 * Math.PI;
    while (wrapped < -Math.PI) wrapped += 2 * Math.PI;
    if (wrapped >= -Math.PI / 2 - 1e-6 && wrapped <= Math.PI / 2 + 1e-6) {
      return clamp(wrapped * DEG, -MERCATOR_MAX_LAT, MERCATOR_MAX_LAT);
    }
  }
  return darkPole;
}

function buildNightBandCoordinates(
  sunLatDeg: number,
  sunLonDeg: number,
  altitudeDeg: number,
): [number, number][] {
  const curve: [number, number][] = [];
  for (let lon = -180; lon <= 180; lon += 3) {
    curve.push([lon, terminatorLatitudeAtLon(lon, sunLatDeg, sunLonDeg, altitudeDeg)]);
  }
  return curve;
}

function closeNightPolygon(curve: [number, number][], sunLatDeg: number): [number, number][][] {
  const darkPole = sunLatDeg >= 0 ? -MERCATOR_MAX_LAT : MERCATOR_MAX_LAT;
  return [[
    ...curve,
    [180, darkPole],
    [-180, darkPole],
    curve[0],
  ]];
}

/**
 * GeoJSON FeatureCollection representing Earth's real-time night hemisphere (penumbra + umbra)
 * and sunset/sunrise terminator curve for zoomed-out globe/world views.
 */
export function solarTerminatorGeoJson(date = new Date()) {
  const { lat: sunLat, lon: sunLon } = subsolarLatLon(date);
  const penumbraCurve = buildNightBandCoordinates(sunLat, sunLon, 2);
  const umbraCurve = buildNightBandCoordinates(sunLat, sunLon, -6);
  const terminatorCurve = buildNightBandCoordinates(sunLat, sunLon, 0);

  return {
    type: 'FeatureCollection' as const,
    features: [
      {
        type: 'Feature' as const,
        properties: { kind: 'penumbra' },
        geometry: {
          type: 'Polygon' as const,
          coordinates: closeNightPolygon(penumbraCurve, sunLat),
        },
      },
      {
        type: 'Feature' as const,
        properties: { kind: 'umbra' },
        geometry: {
          type: 'Polygon' as const,
          coordinates: closeNightPolygon(umbraCurve, sunLat),
        },
      },
      {
        type: 'Feature' as const,
        properties: { kind: 'terminator' },
        geometry: {
          type: 'LineString' as const,
          coordinates: terminatorCurve,
        },
      },
    ],
  };
}

/**
 * Astronomical solar sky palette synced 1:1 with `日月观星` (`modules/sky/skyScene.ts`):
 * uses exact `astronomy-engine` sun altitude & azimuth for the viewer's coordinates,
 * producing real sunrise/sunset orange-gold glow toward the sun, deep night sky after dusk,
 * and smooth cosmic space transition when zoomed far out.
 */
export function solarSkyForLocation(
  date = new Date(),
  coordinates: [number, number] = [104.06, 30.67],
  bearingDeg = 0,
  atmosphericHaze = true,
  zoom = 10,
): SkySpecification {
  const observer = new Observer(coordinates[1], coordinates[0], 0);
  const eq = Equator(Body.Sun, date, observer, true, true);
  const hor = Horizon(date, observer, eq.ra, eq.dec, 'normal');
  const sun = { altitudeDeg: hor.altitude, azimuthDeg: hor.azimuth };
  const sunSin = Math.sin(sun.altitudeDeg * RAD);
  const daylight = clamp((sun.altitudeDeg + 12) / 18, 0, 1);

  // Directional alignment between the 3D camera facing bearing and the real sun azimuth
  const azDeltaRad = (bearingDeg - sun.azimuthDeg) * RAD;
  const directionalAlign = clamp(0.45 + 0.55 * Math.cos(azDeltaRad) * Math.cos(sun.altitudeDeg * RAD), 0, 1);
  const dusk = (1 - smoothstep(0, 0.24, Math.abs(sunSin + 0.045))) * directionalAlign;

  const baseHorizon = mixRgb(NIGHT_HORIZON, DAY_HORIZON, daylight);
  let horizon = mixRgb(baseHorizon, DUSK_HORIZON, dusk);
  let zenith = mixRgb(NIGHT_ZENITH, DAY_ZENITH, daylight);

  // Smoothly blend sky toward deep cosmic space when zoomed far out to continental/globe scale
  const spaceBlend = 1 - smoothstep(2.5, 5.2, zoom);
  if (spaceBlend > 0.001) {
    horizon = mixRgb(horizon, [0.07, 0.16, 0.30], spaceBlend * 0.78);
    zenith = mixRgb(zenith, SPACE_DEEP, spaceBlend);
  }
  const fog = mixRgb(horizon, zenith, 0.16);

  return {
    'sky-color': rgbToHex(zenith),
    'horizon-color': rgbToHex(horizon),
    'fog-color': rgbToHex(fog),
    'sky-horizon-blend': atmosphericHaze ? 0.52 : 0.65,
    'horizon-fog-blend': atmosphericHaze ? 0.82 : 0.25,
    'fog-ground-blend': atmosphericHaze ? (daylight > 0.4 ? 0.44 : 0.58) : 0.96,
    'atmosphere-blend': 1,
  };
}

/** Sync the Web MapLibre day/night terminator layers (fades in smoothly when zoomed out < zoom 6). */
export function syncSolarTerminatorLayer(map: Map, date = new Date()): void {
  if (!map.isStyleLoaded()) return;
  const data = solarTerminatorGeoJson(date);
  const existing = map.getSource(SOLAR_TERMINATOR_SOURCE_ID) as GeoJSONSource | undefined;
  if (existing) {
    existing.setData(data);
    return;
  }

  map.addSource(SOLAR_TERMINATOR_SOURCE_ID, {
    type: 'geojson',
    data,
  });

  // Insert right above basemap/hillshade and below place labels/contours/routes.
  const styleLayers = map.getStyle()?.layers ?? [];
  const beforeLayer = styleLayers.find((layer) =>
    layer.id === 'domestic-labels-image'
    || layer.id === 'domestic-labels-map'
    || layer.id === 'tdt-cta'
    || layer.id === 'contours'
    || layer.type === 'symbol',
  )?.id;

  map.addLayer(
    {
      id: SOLAR_PENUMBRA_LAYER_ID,
      type: 'fill',
      source: SOLAR_TERMINATOR_SOURCE_ID,
      filter: ['==', ['get', 'kind'], 'penumbra'],
      paint: {
        'fill-color': '#09142c',
        'fill-opacity': ['interpolate', ['linear'], ['zoom'], 3.2, 0.26, 5.8, 0],
      },
    },
    beforeLayer,
  );
  map.addLayer(
    {
      id: SOLAR_UMBRA_LAYER_ID,
      type: 'fill',
      source: SOLAR_TERMINATOR_SOURCE_ID,
      filter: ['==', ['get', 'kind'], 'umbra'],
      paint: {
        'fill-color': '#040a1a',
        'fill-opacity': ['interpolate', ['linear'], ['zoom'], 3.2, 0.48, 5.6, 0],
      },
    },
    beforeLayer,
  );
  map.addLayer(
    {
      id: SOLAR_TERMINATOR_GLOW_LAYER_ID,
      type: 'line',
      source: SOLAR_TERMINATOR_SOURCE_ID,
      filter: ['==', ['get', 'kind'], 'terminator'],
      paint: {
        'line-color': '#f58434',
        'line-width': ['interpolate', ['linear'], ['zoom'], 2, 16, 5.5, 8],
        'line-blur': 14,
        'line-opacity': ['interpolate', ['linear'], ['zoom'], 3.2, 0.34, 5.8, 0],
      },
    },
    beforeLayer,
  );
}

/** Apply astronomical time-of-day sky & globe terminator synced with SkyViewer to the MapLibre 3D view. */
export function applyClearDaySky(map: Map, atmosphericHaze = true, date = new Date()): void {
  const center = map.getCenter();
  const bearing = map.getBearing();
  const zoom = map.getZoom();
  map.setSky(solarSkyForLocation(date, [center.lng, center.lat], bearing, atmosphericHaze, zoom));
  syncSolarTerminatorLayer(map, date);
}
