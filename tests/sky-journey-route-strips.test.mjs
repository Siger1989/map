import assert from 'node:assert/strict';
import test from 'node:test';
import { metresBetween } from '../modules/navigation/types.ts';
import { createJourneyPlayback, getJourneyPlaybackFrame } from '../modules/sky/journeyPlayback.ts';
import { earthAxis, earthPosition } from '../modules/sky/satelliteTerrainGeometry.ts';
import { buildJourneyRouteOverlay, routeImageryFocus, routeSamples } from '../modules/sky/journeyRouteOverlay.ts';

const origin = [103, 30];
const eastCoordinate = eastM => [
  origin[0] + eastM / (111_320 * Math.cos(origin[1] * Math.PI / 180)), origin[1],
];

function segmentedEastRoute(segmentCount = 9, segmentLengthM = 400, gapM = 3) {
  return createJourneyPlayback({
    name: 'long eastbound route with short recorded segment breaks',
    segments: Array.from({ length: segmentCount }, (_, segmentIndex) => {
      const start = segmentIndex * (segmentLengthM + gapM);
      return Array.from({ length: segmentLengthM / 20 + 1 }, (_, index) => ({
        coordinates: eastCoordinate(start + index * 20),
        elevationM: 500,
        timeMs: (segmentIndex * (segmentLengthM / 20 + 1) + index) * 1_000,
      }));
    }),
  });
}

function projectionAt(frame) {
  const [longitude, latitude] = frame.coordinates;
  return {
    eye: earthPosition(longitude, latitude, 8_000),
    right: earthAxis(longitude, latitude, 180, 0),
    up: earthAxis(longitude, latitude, 90, 75),
    forward: earthAxis(longitude, latitude, 90, -15),
    tanX: Math.tan(40 * Math.PI / 180),
    tanY: Math.tan(32.5 * Math.PI / 180),
    near: .75,
    far: 100_000,
    width: 390,
    height: 780,
  };
}

function geometryAt(model, distanceM) {
  const frame = getJourneyPlaybackFrame(model, distanceM);
  const geometry = buildJourneyRouteOverlay({ model, frame }, projectionAt(frame), () => 500, 500);
  return { frame, samples: routeSamples({ model, frame }), geometry };
}

function expectedFutureSegments(samples, frameDistanceM) {
  let count = 0;
  for (let index = 1; index < samples.length; index++) {
    const prior = samples[index - 1], current = samples[index];
    if (prior.segmentIndex === current.segmentIndex && current.distance > frameDistanceM) count++;
  }
  return count;
}

test('overlay geometry remains continuous before, at, and after a 3m segmented route seam', () => {
  const model = segmentedEastRoute();
  const boundary = model.segments[0].endDistanceM;
  const cases = [boundary - .1, boundary, boundary + .1].map(distanceM => geometryAt(model, distanceM));
  assert.deepEqual(cases.map(({ frame }) => frame.segmentIndex), [0, 0, 1]);

  for (const { frame, samples, geometry } of cases) {
    assert.ok(samples.some(sample => sample.segmentIndex > frame.segmentIndex),
      `future samples include the next route strip at ${frame.distanceM.toFixed(1)}m`);
    assert.ok(samples.some(sample => sample.distance > frame.distanceM + 520),
      'the fixed detailed-ahead boundary does not terminate the full preview horizon');
    assert.deepEqual(samples.find(sample => sample.segmentIndex === frame.segmentIndex &&
      sample.distance === frame.distanceM)?.coordinate, frame.coordinates,
    'the active segment still uses the exact sampled actor position');

    const expected = expectedFutureSegments(samples, frame.distanceM);
    assert.equal(geometry.future.length / 18, expected,
      `future line count matches within-strip edges only at ${frame.distanceM.toFixed(1)}m`);
    assert.ok(geometry.future.length > 0, 'forward route geometry is present on either side of the seam');
    assert.ok(Object.values(geometry).flat().every(Number.isFinite));
  }
});

test('segmented prefetch reaches route points 100m and 180m ahead across the active seam', () => {
  const model = segmentedEastRoute();
  const frame = getJourneyPlaybackFrame(model, 350);
  const focus = routeImageryFocus({ model, frame });
  assert.equal(focus.length, 3);
  assert.ok(Math.abs(metresBetween([...frame.coordinates], [...focus[1]]) - 100) < .05,
    'first imagery focus is 100m down the combined forward route');
  assert.ok(Math.abs(metresBetween([...frame.coordinates], [...focus[2]]) - 180) < .05,
    'second imagery focus is 180m down the combined forward route');
  assert.ok(focus[1][0] > eastCoordinate(400)[0] && focus[2][0] > focus[1][0],
    'both focus points lie beyond the first segment boundary');
});

test('long straight preview passes the old 520m limit and its tip moves with the actor', () => {
  const model = segmentedEastRoute();
  const first = geometryAt(model, 100);
  const next = geometryAt(model, 200);
  const firstTip = Math.max(...first.samples.map(sample => sample.distance));
  const nextTip = Math.max(...next.samples.map(sample => sample.distance));
  assert.ok(firstTip > first.frame.distanceM + 3_000,
    `first route tip reaches ${Math.round(firstTip - first.frame.distanceM)}m ahead`);
  assert.ok(nextTip > next.frame.distanceM + 3_000,
    `next route tip reaches ${Math.round(nextTip - next.frame.distanceM)}m ahead`);
  assert.ok(Math.abs((nextTip - firstTip) - 100) < 1,
    `route tip advances with playback (observed ${(nextTip - firstTip).toFixed(1)}m)`);
  assert.ok(first.geometry.future.length > 1_800 && next.geometry.future.length > 1_800,
    'actual projected future geometry spans well beyond 520m at both stations');
});

test('separate route segments keep a real gap instead of drawing a connector', () => {
  const model = segmentedEastRoute(2, 400, 80);
  const { frame, samples, geometry } = geometryAt(model, 350);
  const seam = samples.findIndex((sample, index) => index > 0 && sample.segmentIndex !== samples[index - 1].segmentIndex);
  assert.ok(seam > 0, 'sample stream identifies the segment boundary');
  assert.ok(metresBetween([...samples[seam - 1].coordinate], [...samples[seam].coordinate]) > 79,
    'fixture contains a real 80m gap');
  assert.equal(geometry.future.length / 18, expectedFutureSegments(samples, frame.distanceM),
    'overlay draws each segment internally and no line across the real gap');
});
