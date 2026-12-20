import type { NativeMapBridgeClient } from './client.ts';
import type { NativeMapRenderState } from './types.ts';
import type { ShareMapStyle } from '../../routeShare/currentMapStyle.ts';
import { routeBounds, shareImageTerminals, type ShareRoute } from '../../routeShare/data.ts';
import {
  drawShareHeaderCard,
  drawShareTerminalBadge,
  type ShareOverlayRect,
} from '../../routeShare/terminalOverlay.ts';
import { createNativeSceneGeometry } from './scene.ts';
import { usesSentinel, usesTianditu, SENTINEL_CREDIT } from '../../cartography/sentinel.ts';
import { basemapConfiguration, TIANDITU_CREDIT } from '../../cartography/basemaps.ts';
import { TERRAIN_CREDIT } from '../../terrain/terrain.ts';
import type { FeatureCollection } from 'geojson';
import {
  captureGuideCanvas, guideMapBounds, GUIDE_MAP_HEIGHT, GUIDE_MAP_WIDTH, validateGuidePixels,
} from '../../routeShare/guideBaseMap.ts';

export function createNativeShareStyle(
  client: NativeMapBridgeClient, mapId: string,
  readState: (signal: AbortSignal) => Promise<NativeMapRenderState>,
): ShareMapStyle {
  const share: ShareMapStyle = {
    // Native print is the rendering authority; no synthetic web basemap is created.
    style: { version: 8, sources: {}, layers: [] },
    attribution: '当前地图图源及其原始署名 · 地形 FABDEM / Mapzen / SRTM',
    renderNativeGuide: async (points, signal) => {
      const bounds = guideMapBounds(points);
      // The current bridge only accepts normalized, non-crossing bounds.
      if (bounds[1][0] > 180 + 1e-9 || bounds[1][0] - bounds[0][0] > 180) {
        throw new Error('原生攻略底图暂不支持该经度范围');
      }
      bounds[1][0] = Math.min(bounds[1][0], 180);
      const { settings, mapSource } = await readShareState(signal);
      const terminalIndexes = new Map<string, number>();
      const terminals: { point: typeof points[number] }[] = [];
      const indexes = points.map(point => {
        const key = point.join(',');
        const index = terminalIndexes.get(key);
        if (index !== undefined) return index;
        terminalIndexes.set(key, terminals.length);
        terminals.push({ point });
        return terminals.length - 1;
      });
      const payload = {
        state: { settings: { ...settings, terrain: false }, mapSource },
        bounds, terminals, width: GUIDE_MAP_WIDTH, height: GUIDE_MAP_HEIGHT,
      };
      // Leave headroom for the bridge envelope and keep exact projection on the same native frame.
      if (JSON.stringify(payload).length > 6 * 1024 * 1024) throw new Error('攻略地图坐标过多，超出原生出图容量');
      const result = await client.request<{ dataUrl: string; width: number; height: number; terminals?: Array<{ x: number; y: number }> }>(
        mapId, 'renderShareMap', payload, { signal, timeoutMs: 80_000 },
      );
      signal.throwIfAborted();
      if (!/^data:image\/(png|jpeg);base64,/.test(result?.dataUrl) ||
          result.width !== GUIDE_MAP_WIDTH || result.height !== GUIDE_MAP_HEIGHT ||
          !Array.isArray(result.terminals) || result.terminals.length !== terminals.length ||
          result.terminals.some(pixel => !pixel || typeof pixel !== 'object')) {
        throw new Error('原生攻略底图或坐标返回无效');
      }
      validateGuidePixels(result.terminals);
      const image = await decode(result.dataUrl, signal);
      signal.throwIfAborted();
      if (image.naturalWidth !== result.width || image.naturalHeight !== result.height) throw new Error('原生攻略底图尺寸无效');
      const pixels = result.terminals;
      return { canvas: captureGuideCanvas(image), points: indexes.map(index => pixels[index]) };
    },
    renderNative: async (data, signal) => {
      const state = await readShareState(signal);
      const track = data.track ? { ...data.track, segments: data.segments } : {
        id: 'share', name: data.name, createdAt: 0, segments: data.segments,
        style: { color: '#4dffb5', width: 4 },
      };
      const geometry = createNativeSceneGeometry({
        trackOverlay: { saved: [track], draft: [], visible: true, style: track.style ?? { color: '#4dffb5', width: 4 }, nodes: [], editing: false },
        guidanceOverlay: null, navigationCues: null,
        // Match the web print contract: only the requested track is exported.
        routeOverlay: { route: null, start: null, end: null, via: [] },
        position: null, positionNavigating: false,
      });
      geometry.tracks = withShareTrackStroke(geometry.tracks);
      const terminals = shareImageTerminals(data);
      const result = await client.request<{ dataUrl: string; width: number; height: number; terminals?: Array<{ x: number; y: number }> }>(mapId,
        'renderShareMap', {
          state: { ...state, settings: { ...state.settings, terrain: false }, photos: [], position: null },
          geometry, bounds: routeBounds(data.segments), terminals, markers: data.markers ?? [], width: 1200, height: 1250,
        // Native source readiness has its own 35s bound after the first frame;
        // allow that bounded work and capture to finish before the bridge deadline.
        }, { signal, timeoutMs: 80_000 });
      signal.throwIfAborted();
      if (!/^data:image\/(png|jpeg);base64,/.test(result.dataUrl) || result.width < 1 || result.height < 1) throw new Error('原生分享底图返回无效');
      const image = await decode(result.dataUrl, signal);
      signal.throwIfAborted();
      const canvas = document.createElement('canvas'); canvas.width = 1200; canvas.height = 1250;
      const context = canvas.getContext('2d'); if (!context) throw new Error('分享画布不可用');
      context.drawImage(image, 0, 0, 1200, 1250);
      drawTerminals(context, data, result, terminals);
      return canvas;
    },
  };
  return share;

  async function readShareState(signal: AbortSignal) {
    signal.throwIfAborted();
    const state = await readState(signal);
    const sourceCredit = state.mapSource?.attribution || (usesTianditu(state.settings, basemapConfiguration().domestic)
      ? TIANDITU_CREDIT : usesSentinel(state.settings) ? SENTINEL_CREDIT : '当前地形底图');
    share.attribution = [sourceCredit, state.settings.roads || state.settings.labels ? 'OpenFreeMap © OpenMapTiles · OpenStreetMap contributors' : '', TERRAIN_CREDIT]
      .filter(Boolean).join(' · ').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&copy;/g, '©');
    return state;
  }
}

/** Native print matches mapImage.ts: a 15px dark under-stroke plus 9px colored track. */
function withShareTrackStroke(collection: FeatureCollection): FeatureCollection {
  const lines = collection.features.filter(feature => feature.properties?.role === 'track');
  if (!lines.length) return collection;
  const halos = lines.map(feature => {
    const { nativePick: _nativePick, ...properties } = feature.properties ?? {};
    return { ...feature, properties: { ...properties, role: 'shareTrackHalo', color: '#063537', width: 15 } };
  });
  const colored = lines.map(feature => ({ ...feature, properties: { ...feature.properties, width: 9 } }));
  const rest = collection.features.filter(feature => feature.properties?.role !== 'track');
  return { ...collection, features: [...halos, ...colored, ...rest] };
}

function decode(url: string, signal: AbortSignal): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const abort = () => { cleanup(); image.src = ''; reject(signal.reason); };
    const cleanup = () => { image.onload = null; image.onerror = null; signal.removeEventListener('abort', abort); };
    image.onload = () => { cleanup(); resolve(image); };
    image.onerror = () => { cleanup(); reject(new Error('原生分享底图解码失败')); };
    signal.addEventListener('abort', abort, { once: true });
    if (signal.aborted) abort(); else image.src = url;
  });
}

function drawTerminals(context: CanvasRenderingContext2D, _data: ShareRoute,
  image: { width: number; height: number; terminals?: Array<{ x: number; y: number }> },
  terminals: ReturnType<typeof shareImageTerminals>) {
  const scale = 1.5;
  const headerLines = terminals.map(
    (terminal) =>
      `${terminal.name === terminal.label ? terminal.label : `${terminal.label}：${terminal.name}`} · ${terminal.point[1].toFixed(5)}, ${terminal.point[0].toFixed(5)}`,
  );
  const header = drawShareHeaderCard(context, headerLines, 1200, scale);
  const occupied: ShareOverlayRect[] = [];
  terminals.forEach((terminal, index) => {
    const pixel = image.terminals?.[index];
    if (pixel && Number.isFinite(pixel.x) && Number.isFinite(pixel.y)) {
      const x = pixel.x / image.width * 1200;
      const y = pixel.y / image.height * 1250;
      const label = terminal.name === terminal.label ? terminal.label : `${terminal.label} · ${terminal.name}`;
      const rect = drawShareTerminalBadge(context, {
        x,
        y,
        label,
        accentColor: terminal.color,
        canvasWidth: 1200,
        canvasHeight: 1250,
        scale,
        safeTop: header.y + header.height + 12,
        safeBottom: 24,
        occupied,
      });
      occupied.push(rect);
    }
  });
}
