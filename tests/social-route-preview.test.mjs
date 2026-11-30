import assert from 'node:assert/strict';
import test from 'node:test';
import { socialRouteChoice, socialRouteOverlay } from '../modules/social/mapRoutes.ts';
import { prepareRoute } from '../modules/social/routeAttachment.ts';

test('sharing a large route preserves each leg endpoint and keeps the original track intact', () => {
  const segments = [12, 13].map(lat => Array.from({ length: 600 }, (_, i) => [100 + i / 1000, lat]));
  const route = prepareRoute(socialRouteChoice({ id: 'source', name: '两段徒步', segments }));
  assert.equal(route.coordinates.length, 512);
  const other = { id: 'mine', segments: [[[1, 2], [3, 4]]] };
  const base = { visible: false, saved: [other], draft: other.segments, nodes: [] };
  const preview = socialRouteOverlay(base, route);
  assert.equal(preview.visible, true);
  assert.equal(preview.saved.length, 1);
  assert.deepEqual(preview.draft, []);
  assert.deepEqual(preview.saved[0].segments.map(segment => [segment[0], segment.at(-1)]),
    segments.map(segment => [segment[0], segment.at(-1)]));
  assert.equal(segments[0].length, 600);
  assert.deepEqual(base.saved, [other]);
  assert.equal(socialRouteOverlay(base, null), base);
  assert.deepEqual(socialRouteOverlay({ ...base, visible: true }, route).saved[0], other);
});
