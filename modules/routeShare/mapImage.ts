import type { Map } from 'maplibre-gl';
import { addCartography, syncCartography } from '../cartography/cartography';
import { DEFAULT_LAYERS } from '../map/types';
import { routeBounds, shareImageTerminals, type ShareRoute } from './data';
import { coloredLineParts, edgeColorIndex } from '../tracks/edgeColors';
import { normalizeTrackStyle } from '../tracks/style';
import { metricLineParts } from '../routeAnalysis/metrics';
import type { ShareMapStyle } from './currentMapStyle';
import type { Coordinate } from '../navigation/types';
import {
  captureGuideCanvas, guideMapBounds, GUIDE_MAP_HEIGHT, GUIDE_MAP_PADDING, GUIDE_MAP_WIDTH,
  validateGuidePixels, type GuideBaseMap,
} from './guideBaseMap';
import { syncTrackNotes } from '../tracks/trackNotes';
import {
  drawShareHeaderCard,
  drawShareTerminalBadge,
  type ShareOverlayRect,
} from './terminalOverlay';

function ready(map: Map, event: 'load' | 'idle', signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const done = () => {
        cleanup();
        resolve();
      },
      cancel = () => {
        cleanup();
        reject(signal.reason);
      };
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error('分享底图或地名加载超时，请检查网络后重试'));
    }, 35000);
    const cleanup = () => {
      clearTimeout(timer);
      map.off(event, done);
      signal.removeEventListener('abort', cancel);
    };
    map.once(event, done);
    signal.addEventListener('abort', cancel, { once: true });
    if (signal.aborted) cancel();
  });
}

/** Captures the active basemap and projects guide geometry into the same frame. */
export async function renderGuideBaseMap(points: Coordinate[], signal: AbortSignal, current: ShareMapStyle): Promise<GuideBaseMap> {
  signal.throwIfAborted();
  if (current.renderNativeGuide) return current.renderNativeGuide(points, signal);
  if (current.renderNative || (typeof window !== 'undefined' && window.location?.origin === 'https://appassets.androidplatform.net' &&
      typeof window.ShantuNativeMap?.postMessage === 'function')) {
    throw new Error('原生地图尚未就绪，请稍后重试攻略出图');
  }
  if (!current.style.layers.length) throw new Error('当前攻略底图尚未就绪');
  const bounds = guideMapBounds(points);
  const [[west, south], [east, north]] = bounds;
  const longitude = (west + east) / 2;
  const ml = await import('maplibre-gl');
  signal.throwIfAborted();
  ml.setWorkerUrl('/vendor/maplibre/maplibre-gl-worker.mjs');
  const container = document.createElement('div');
  container.style.cssText = `position:fixed;left:-10000px;top:0;width:${GUIDE_MAP_WIDTH}px;height:${GUIDE_MAP_HEIGHT}px;pointer-events:none;`;
  document.body.appendChild(container);
  let map: Map | undefined;
  try {
    const printMap = new ml.Map({
      container, pixelRatio: 1, interactive: false, attributionControl: false,
      canvasContextAttributes: { preserveDrawingBuffer: true },
      style: { ...current.style, terrain: undefined },
      center: [longitude, (south + north) / 2],
      zoom: 16, fadeDuration: 0,
    });
    map = printMap;
    let failed = false;
    printMap.on('error', () => { failed = true; });
    if (west !== east || south !== north) {
      printMap.fitBounds(bounds, { padding: GUIDE_MAP_PADDING, maxZoom: 16, duration: 0 });
    }
    await ready(printMap, 'idle', signal);
    signal.throwIfAborted();
    if (failed || !printMap.areTilesLoaded()) throw new Error('攻略底图加载失败');
    const cameraLongitude = printMap.getCenter().lng;
    const pixels = points.map(([lng, lat]) => {
      const { x, y } = printMap.project([
        cameraLongitude + ((((lng - cameraLongitude + 180) % 360) + 360) % 360) - 180, lat,
      ]);
      return { x, y };
    });
    validateGuidePixels(pixels);
    return { canvas: captureGuideCanvas(printMap.getCanvas()), points: pixels };
  } finally {
    map?.remove();
    container.remove();
  }
}
/** Independent flat map with complete bounds and labels. The interactive map is never moved. */
export async function renderRouteMap(data: ShareRoute, signal: AbortSignal, current?: ShareMapStyle) {
  if (current?.renderNative) return current.renderNative(data, signal);
  if (typeof window !== 'undefined' && window.location?.origin === 'https://appassets.androidplatform.net' &&
      typeof window.ShantuNativeMap?.postMessage === 'function') {
    throw new Error('原生地图尚未就绪，请稍后重试分享出图');
  }
  const ml = await import('maplibre-gl');
  signal.throwIfAborted();
  ml.setWorkerUrl('/vendor/maplibre/maplibre-gl-worker.mjs');
  const container = document.createElement('div');
  container.style.cssText =
    'position:fixed;left:-10000px;top:0;width:1200px;height:1250px;pointer-events:none;';
  document.body.appendChild(container);
  let map: Map | undefined;
  try {
    map = new ml.Map({
      container,
      pixelRatio: 1,
      interactive: false,
      attributionControl: false,
      canvasContextAttributes: { preserveDrawingBuffer: true },
      // A full-route print uses a top-down camera. Keep its visible map layers,
      // but not the live terrain camera elevation which can crop short routes.
      style: current ? { ...current.style, terrain: undefined } : {
        version: 8,
        glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
        sources: {},
        layers: [
          {
            id: 'background',
            type: 'background',
            paint: { 'background-color': '#203b3f' },
          },
          {
            id: 'hillshade',
            type: 'background',
            paint: { 'background-opacity': 0 },
          },
        ],
      },
      center: [0, 20],
      zoom: 1,
      fadeDuration: 0,
    });
    let failed = false;
    map.on('error', () => {
      failed = true;
    });
    await ready(map, 'load', signal);
    if (!current) {
      addCartography(map);
      syncCartography(map, { ...DEFAULT_LAYERS, terrain: false });
    }
    const bounds = routeBounds(data.segments),
      center = (bounds[0][0] + bounds[1][0]) / 2;
    const unwrap = ([lng, lat]: [number, number]): [number, number] => [
      center + ((((lng - center + 180) % 360) + 360) % 360) - 180,
      lat,
    ];
    const mode = data.track?.style?.colorMode;
    const lineParts =
      data.track && (mode === 'speed' || mode === 'slope')
        ? metricLineParts(data.track, mode)
        : data.segments.flatMap((s) =>
            coloredLineParts(
              s,
              edgeColorIndex(data.track ?? { segments: data.segments }),
              data.track
                ? normalizeTrackStyle(data.track.style).color
                : '#4dffb5',
            ),
          );
    map.addSource('share-line', {
      type: 'geojson',
      data: {
        type: 'FeatureCollection',
        features: lineParts.map((p) => ({
          type: 'Feature' as const,
          properties: { color: p.color },
          geometry: {
            type: 'LineString' as const,
            coordinates: p.coordinates.map(unwrap),
          },
        })),
      },
    });
    map.addLayer({
      id: 'share-outline',
      type: 'line',
      source: 'share-line',
      paint: { 'line-color': '#063537', 'line-width': 15 },
      layout: { 'line-cap': 'round', 'line-join': 'round' },
    });
    map.addLayer({
      id: 'share-line',
      type: 'line',
      source: 'share-line',
      paint: { 'line-color': ['get', 'color'], 'line-width': 9 },
      layout: { 'line-cap': 'round', 'line-join': 'round' },
    });
    const stops = data.stops.map((s, i) => ({
      type: 'Feature' as const,
      properties: {
        label:
          i === 0
            ? '起点'
            : i === data.stops.length - 1
              ? '终点'
              : `${data.approach && i === 1 ? '主体起点' : '途经点 ' + i}`,
      },
      geometry: { type: 'Point' as const, coordinates: unwrap(s.coordinates) },
    }));
    map.addSource('share-stops', {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: stops },
    });
    map.addLayer({
      id: 'share-stops',
      type: 'circle',
      source: 'share-stops',
      paint: {
        'circle-color': '#f1fff6',
        'circle-radius': 7,
        'circle-stroke-width': 3,
        'circle-stroke-color': '#157953',
      },
    });
    map.addLayer({
      id: 'share-stop-names',
      type: 'symbol',
      source: 'share-stops',
      filter: [
        'all',
        ['!=', ['get', 'label'], '起点'],
        ['!=', ['get', 'label'], '终点'],
      ],
      layout: {
        'text-field': ['get', 'label'],
        'text-font': ['Noto Sans Regular'],
        'text-size': 20,
        'text-offset': [0, 1.2],
        'text-allow-overlap': true,
      },
      paint: {
        'text-color': '#fff',
        'text-halo-color': '#173b3d',
        'text-halo-width': 2,
      },
    });
    if (data.markers?.length) {
      map.addSource('share-markers', {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: data.markers.map((m) => ({
            type: 'Feature',
            properties: { name: m.name, color: m.color },
            geometry: { type: 'Point', coordinates: unwrap(m.coordinates) },
          })),
        },
      });
      map.addLayer({
        id: 'share-markers',
        type: 'circle',
        source: 'share-markers',
        paint: {
          'circle-color': ['get', 'color'],
          'circle-radius': 8,
          'circle-stroke-color': '#ffffff',
          'circle-stroke-width': 2,
        },
      });
      map.addLayer({
        id: 'share-marker-labels',
        type: 'symbol',
        source: 'share-markers',
        layout: {
          'text-field': ['get', 'name'],
          'text-font': ['Noto Sans Regular'],
          'text-size': 18,
          'text-offset': [0, -1.2],
          'text-anchor': 'bottom',
        },
        paint: {
          'text-color': '#ffffff',
          'text-halo-color': '#173b3d',
          'text-halo-width': 2,
        },
      });
    }
    if (data.track) syncTrackNotes(map, [data.track], 2);
    const idle = ready(map, 'idle', signal);
    map.fitBounds(bounds, {
      padding: { top: 165, bottom: 85, left: 85, right: 85 },
      maxZoom: 16,
      duration: 0,
      bearing: 0,
      pitch: 0,
    });
    await idle;
    signal.throwIfAborted();
    if (!map.queryRenderedFeatures({ layers: ['share-line'] }).length)
      throw new Error('路线未完整绘制，请重试');
    if (failed) throw new Error('部分地图或地名加载失败，请重试后生成完整图片');
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 1250;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('无法生成地图图片');
    ctx.drawImage(map.getCanvas(), 0, 0, 1200, 1250);
    const endpoints = shareImageTerminals(data);
    const projectedEndpoints = endpoints.map((endpoint) => {
      const p = map!.project(unwrap(endpoint.point));
      if (p.x < 0 || p.y < 0 || p.x > 1200 || p.y > 1250)
        throw new Error('已确定的起终点未完整纳入图片，请重试');
      return { endpoint, p };
    });
    const scale = 1.5;
    const headerLines = endpoints.map(
      (p) =>
        `${p.name === p.label ? p.label : p.label + '：' + p.name} · ${p.point[1].toFixed(5)}, ${p.point[0].toFixed(5)}`,
    );
    const header = drawShareHeaderCard(ctx, headerLines, 1200, scale);
    const occupied: ShareOverlayRect[] = [];
    for (const { endpoint, p } of projectedEndpoints) {
      const label =
        endpoint.name === endpoint.label
          ? endpoint.label
          : endpoint.label + ' · ' + endpoint.name;
      const rect = drawShareTerminalBadge(ctx, {
        x: p.x,
        y: p.y,
        label,
        accentColor: endpoint.color,
        canvasWidth: 1200,
        canvasHeight: 1250,
        scale,
        safeTop: header.y + header.height + 12,
        safeBottom: 24,
        occupied,
      });
      occupied.push(rect);
    }
    return canvas;
  } finally {
    map?.remove();
    container.remove();
  }
}
