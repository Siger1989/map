import type { NativeMapBridgeClient } from './client.ts';
import type { NativeMapViewport } from './types.ts';
import type { VisiblePhoto } from '../../photos/storage.ts';
import type { Coordinate } from '../../navigation/types.ts';
import type { TerrainMapProps } from '../TerrainMap.tsx';
import { projectNativeLocal } from './localGeometry.ts';

export type PhotoGroup = { photo: VisiblePhoto; groupIds: string[] };

export async function groupNativePhotos(photos: VisiblePhoto[], client: NativeMapBridgeClient, mapId: string, viewport: NativeMapViewport, signal?: AbortSignal): Promise<PhotoGroup[]> {
  if (!photos.length) return [];
  const frame = client.cameraFrame(mapId);
  const native = frame?.nativePhotoProjection || client.capability?.('nativePhotoProjection')?.status === 'ready';
  const groups = new Map<string, PhotoGroup>();
  // Linked photos have a real pin, not a screen-space grid cell. A cold start,
  // provisional tilted camera or late frame must not erase that pin's photo.
  // Keep the eager payload bounded; larger sets use viewport filtering below.
  const ungrouped: VisiblePhoto[] = [];
  let budget = 1_500_000;
  for (const photo of photos) {
    const key = photo.kind === 'annotation' && photo.annotationId ? 'marker:' + photo.annotationId : null;
    if (key && photo.preview instanceof Blob && (groups.has(key) || photo.preview.size <= budget)) {
      const group = groups.get(key);
      if (group) group.groupIds.push(photo.id);
      else {
        budget -= photo.preview.size;
        groups.set(key, { photo, groupIds: [photo.id] });
      }
    } else ungrouped.push(photo);
  }
  if (!ungrouped.length || (!frame && !native) || viewport.cssRect.width <= 0 || viewport.cssRect.height <= 0)
    return [...groups.values()];
  // Stored collections are bounded. For native projection, do not reject tilted
  // views or antimeridian crossings using a guessed flat-map radius.
  const candidates = native ? ungrouped : ungrouped.filter(photo => {
    const { center, zoom } = frame!.camera;
    const metersPerPixel = 40075016.68557849 * Math.cos(center[1] * Math.PI / 180) / (512 * 2 ** zoom);
    const radius = Math.max(150, metersPerPixel * Math.hypot(viewport.cssRect.width, viewport.cssRect.height) * 0.6) * 0.9;
    return !Number.isFinite(radius) || greatCircleMeters(center, photo.coordinates) <= radius;
  });
  // Only Vulkan keeps its DEM exclusively in the renderer. Use its active
  // camera and terrain, without sending image data or projecting at sea level.
  type Point = { x: number; y: number } | null;
  const points: Point[] = [];
  if (native) {
    for (let i = 0; i < candidates.length; i += 128) {
      const batch = candidates.slice(i, i + 128);
      try {
        const result = await client.request<{ points: Point[] }>(mapId, 'project', {
          coordinates: batch.map(photo => photo.coordinates),
        }, { signal, timeoutMs: 3000 });
        for (let j = 0; j < batch.length; j++) points.push(result.points?.[j] ?? null);
      } catch (error) {
        if (signal?.aborted) throw error;
        // A lost projection response must not prevent the rest of the scene loading.
        points.push(...batch.map(() => null));
      }
    }
  } else {
    for (const photo of candidates) points.push(projectNativeLocal(client, mapId, photo.coordinates));
  }
  candidates.forEach((photo, index) => {
    const point = points[index];
    if (!point) return;
    const { x, y } = point;
    if (typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y) || x < -50 || y < -50 || x > viewport.cssRect.width + 50 || y > viewport.cssRect.height + 50) return;
    const key = photo.kind === 'annotation'
      ? `marker:${photo.annotationId ?? photo.id}`
      : `grid:${Math.floor(x / 60)}/${Math.floor(y / 60)}`;
    const group = groups.get(key) ?? { photo, groupIds: [] };
    group.groupIds.push(photo.id);
    groups.set(key, group);
  });
  return [...groups.values()];
}

export function annotationsWithPhotoPinFallback(annotations: TerrainMapProps['annotations'], photos: readonly { photo: Pick<VisiblePhoto, 'annotationId'> }[]) {
  const represented = new Set(photos.map(({ photo }) => photo.annotationId).filter((id): id is string => !!id));
  return annotations.map((annotation) => {
    const hiddenByPhoto = (annotation as typeof annotation & { _hiddenByPhoto?: boolean })._hiddenByPhoto === true;
    if (!hiddenByPhoto) return annotation;
    const { _hiddenByPhoto: _ignored, ...clean } = annotation as typeof annotation & { _hiddenByPhoto?: boolean };
    return { ...clean, visible: !represented.has(annotation.id) };
  });
}

function greatCircleMeters(a: Coordinate, b: Coordinate): number {
  const radians = Math.PI / 180;
  const lat1 = a[1] * radians, lat2 = b[1] * radians;
  const deltaLat = lat2 - lat1;
  const deltaLng = (((b[0] - a[0] + 540) % 360) - 180) * radians;
  const sinLat = Math.sin(deltaLat / 2), sinLng = Math.sin(deltaLng / 2);
  const h = Math.min(1, Math.max(0, sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng));
  return 6371008.8 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}
