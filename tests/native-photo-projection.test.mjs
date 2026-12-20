import test from 'node:test';
import assert from 'node:assert/strict';
import { groupNativePhotos, annotationsWithPhotoPinFallback } from '../modules/map/native/photoProjection.ts';

const viewport = { cssRect: { width: 400, height: 800 } };
const coords = [104.126, 30.657];
const linked = id => ({ id, kind: 'annotation', annotationId: 'pin', coordinates: coords });
const pins = [{ id: 'pin', visible: false, _hiddenByPhoto: true }, { id: 'hidden', visible: false }];
const frame = { camera: { center: coords, zoom: 16, pitch: 58 }, cssScale: 3, nativePhotoProjection: true };
const fixture = request => ({ cameraFrame: () => frame, request, geometry: () => { throw Error('no web DEM in Vulkan'); } });

test('Vulkan projects only coordinates, preserving annotation groups and independent photo grid buckets', async () => {
  const photos = [linked('a'), linked('b'), { id: 'c', coordinates: coords }, { id: 'd', coordinates: coords }];
  const client = fixture(async (id, op, payload) => {
    assert.equal(id, 'secondary'); assert.equal(op, 'project');
    assert.deepEqual(payload, { coordinates: photos.map(p => p.coordinates) });
    return { points: [{ x: 10, y: 100 }, { x: 11, y: 102 }, { x: 11, y: 102 }, null] };
  });
  const groups = await groupNativePhotos(photos, client, 'secondary', viewport);
  assert.deepEqual(groups.map(g => g.groupIds), [['a', 'b'], ['c']]);
  assert.deepEqual(annotationsWithPhotoPinFallback(pins, groups), [{ id: 'pin', visible: false }, pins[1]]);
});

test('missing or rejected projection restores only the visible pin replaced by a photo', async () => {
  for (const client of [{ cameraFrame: () => null }, fixture(async () => { throw Error('timed out'); }),
    fixture(async () => ({ points: [{ x: 900, y: 200 }] }))]) {
    const groups = await groupNativePhotos([linked('a')], client, 'main', viewport);
    assert.deepEqual(groups, []);
    assert.deepEqual(annotationsWithPhotoPinFallback(pins, groups), [{ id: 'pin', visible: true }, pins[1]]);
  }
});

test('batches stay bounded and a cancelled render does not commit an empty group', async () => {
  const counts = [];
  const client = fixture(async (_, __, { coordinates }) => {
    counts.push(coordinates.length);
    return { points: coordinates.map(() => ({ x: 100, y: 200 })) };
  });
  const result = await groupNativePhotos(Array.from({ length: 257 }, (_, i) => linked(String(i))), client, 'main', viewport);
  assert.deepEqual(counts, [128, 128, 1]);
  assert.equal(result[0].groupIds.length, 257);
  const abort = new AbortController();
  const cancelled = fixture(async () => { abort.abort(); throw abort.signal.reason; });
  await assert.rejects(groupNativePhotos([linked('a')], cancelled, 'main', viewport, abort.signal), { name: 'AbortError' });
});

test('Neo still projects locally without requests', async () => {
  const client = { cameraFrame: () => ({ ...frame, nativePhotoProjection: undefined }),
    geometry: () => ({ project: () => ({ status: 'ready', value: { x: 51, y: 56 } }) }) };
  assert.equal((await groupNativePhotos([linked('a')], client, 'main', viewport)).length, 1);
});

test('a linked photo renders before camera telemetry and keeps its annotation group', async () => {
  const client = { cameraFrame: () => null, capability: () => ({ status: 'ready' }) };
  const photos = [linked('old'), linked('new')].map(p => ({ ...p, preview: new Blob(['fixture']) }));
  const result = await groupNativePhotos(photos, client, 'main', viewport);
  assert.deepEqual(result.map(g => g.groupIds), [['old', 'new']]);
  assert.equal(annotationsWithPhotoPinFallback(pins, result)[0].visible, false);
});
