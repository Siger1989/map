'use client';

import { useCallback, useSyncExternalStore } from 'react';
import type { CSSProperties } from 'react';
import type { Annotation } from '../../annotations/data.ts';
import { markerSolidPath } from '../../annotations/icons.ts';
import { markerPresentation, markerScale } from '../../annotations/markerScale.ts';
import type { Coordinate } from '../../navigation/types.ts';
import type { NativeMapBridgeClient } from './client.ts';
import { projectNativeLocal, unprojectNativeLocal } from './localGeometry.ts';

export type NativeSelectedPinPulseOverlayProps = {
  client: NativeMapBridgeClient;
  mapId: string;
  annotations: Annotation[];
  selectedId: string | null;
  nativeSyncedSelectedId?: string | null;
};

/** Renders a lightweight ground sonar pulse under the currently selected visible pin on the native map. */
export function NativeSelectedPinPulseOverlay({
  client,
  mapId,
  annotations,
  selectedId,
  nativeSyncedSelectedId,
}: NativeSelectedPinPulseOverlayProps) {
  const activeId = selectedId ?? nativeSyncedSelectedId ?? null;
  const activePin = activeId
    ? annotations.find((item) => item.id === activeId && item.visible && item.kind === 'pin') ?? null
    : null;
  const isSelected = Boolean(selectedId && activeId === selectedId);
  const subscribe = useCallback(
    (onStoreChange: () => void) => (
      activePin && typeof activePin.teamAvatar !== 'string'
        ? client.subscribe(mapId, 'renderFrame', onStoreChange)
        : () => {}
    ),
    [client, mapId, activePin],
  );
  const frame = useSyncExternalStore(
    subscribe,
    () => (activePin && typeof activePin.teamAvatar !== 'string' ? client.cameraFrame(mapId) : null),
    () => null,
  );

  if (!activePin || typeof activePin.teamAvatar === 'string' || !frame || !Number.isFinite(frame.cssScale) || frame.cssScale <= 0) return null;
  const presentation = markerPresentation(frame.camera.zoom, false);
  if (presentation === 'dot') return null;
  if (presentation !== 'label' && !isSelected) return null;
  const scale = markerScale(frame.camera.zoom);

  const width = frame.viewport.width / frame.cssScale;
  const height = frame.viewport.height / frame.cssScale;
  if (!(width > 0 && height > 0)) return null;

  const projected = projectNativeLocal(client, mapId, activePin.coordinates);
  if (!projected) return null;
  const { x, y } = projected;
  if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x > width || y > height) return null;

  if (frame.terrainEnabled !== false && client.geometry(mapId).elevation(activePin.coordinates).status === 'ready') {
    const ground = unprojectNativeLocal(client, mapId, { x, y });
    const metersPerCssPixel =
      (156543.03392 * Math.cos((activePin.coordinates[1] * Math.PI) / 180)) /
      Math.pow(2, Math.max(0, Math.min(22, frame.camera.zoom)));
    const maxOcclusionMeters = Math.max(80, metersPerCssPixel * 6);
    if (ground && greatCircleMeters(activePin.coordinates, ground) > maxOcclusionMeters) return null;
  }

  return (
    <div
      className="native-selected-pin-overlay"
      style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none', zIndex: 3 }}
      aria-hidden="true"
    >
      {presentation === 'label' ? (
        <div
          key={activePin.id}
          className={`annotation-marker is-point${isSelected ? ' is-selected' : ''} native-selected-pin-marker`}
          data-presentation="label"
          style={{
            left: 0,
            top: 0,
            transform: `translate3d(${x}px, ${y}px, 0) translate(-50%, -100%)`,
            '--marker-color': activePin.color,
            '--marker-ink': markerInkForColor(activePin.color),
            '--marker-scale': scale.toFixed(3),
          } as CSSProperties}
        >
          <span className="annotation-marker-visual">
            <span className="annotation-marker-body">
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                <path d={markerSolidPath(activePin.icon)} fill="currentColor" fillRule="evenodd" />
              </svg>
              <span className="annotation-marker-name">
                {`${activePin.placement === 'underground' ? '▽ ' : ''}${activePin.name || '未命名'}`}
              </span>
            </span>
          </span>
        </div>
      ) : (
        <span
          className="native-pin-selected-pulse"
          style={{ left: x, top: y, '--marker-color': activePin.color } as CSSProperties}
        />
      )}
    </div>
  );
}

function markerInkForColor(color: string): string {
  const rgb = /^#([0-9a-f]{6})$/i.exec(color)?.[1];
  if (!rgb) return '#fff';
  const channels = [0, 2, 4].map((index) => parseInt(rgb.slice(index, index + 2), 16) / 255);
  const light = channels.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return light[0] * 0.2126 + light[1] * 0.7152 + light[2] * 0.0722 > 0.45 ? '#17352b' : '#fff';
}

function greatCircleMeters(a: Coordinate, b: Coordinate): number {
  const toRadians = (value: number) => value * Math.PI / 180;
  const dLat = toRadians(b[1] - a[1]);
  const dLon = toRadians(b[0] - a[0]);
  const lat1 = toRadians(a[1]);
  const lat2 = toRadians(b[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 6371008.8 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
}
