import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('map container resize refreshes layout without refitting the active collection', async () => {
  const source = await readFile(new URL('../modules/map/WebTerrainMap.tsx', import.meta.url), 'utf8');
  const observer = source.match(/const observer = new ResizeObserver\(\(\[entry\]\) => \{([\s\S]*?)\}\);/);

  assert.ok(observer, 'TerrainMap should observe its container size');
  assert.match(source, /mapResizeScheduler\(\(\) => mapRef\.current\?\.resize\(\{ focusLayoutResize: true \}\)\)/);
  assert.doesNotMatch(observer[1], /fitCollection|fitBounds|flyTo|easeTo|jumpTo|setZoom/);
  assert.doesNotMatch(source, /collectionTarget/);
});
