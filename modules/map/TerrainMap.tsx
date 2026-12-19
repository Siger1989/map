'use client';
import { forwardRef, lazy, Suspense } from 'react';
import { NativeTerrainMap } from './native/NativeTerrainMap';
import type { MapHandle, NavigationCameraRequest, TerrainMapProps } from './WebTerrainMap';

export type { MapHandle, NavigationCameraRequest, TerrainMapProps };

const WebTerrainMap = lazy(() =>
  import('./WebTerrainMap').then((module) => ({ default: module.WebTerrainMap })),
);

/** Use the WorldWind host only inside its registered native WebView bridge; defer MapLibre off Android startup. */
export const TerrainMap = forwardRef<MapHandle, TerrainMapProps>(function TerrainMap(props, ref) {
  if (typeof window !== 'undefined' && window.ShantuNativeMap) {
    return <NativeTerrainMap {...props} ref={ref} />;
  }
  return (
    <Suspense
      fallback={
        <div
          className={`map-canvas${props.className ? ` ${props.className}` : ''}`}
          aria-label="全球三维地形地图"
        />
      }
    >
      <WebTerrainMap {...props} ref={ref} />
    </Suspense>
  );
});
