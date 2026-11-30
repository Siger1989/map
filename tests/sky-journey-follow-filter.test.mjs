import assert from 'node:assert/strict';
import test from 'node:test';
import { metresBetween } from '../modules/navigation/types.ts';
import { createJourneyPlayback, getJourneyPlaybackFrame, journeyCameraSettings } from '../modules/sky/journeyPlayback.ts';
import { shortestTurn } from '../modules/sky/skyPoseMotion.ts';

const point = (coordinates, timeMs, elevationM = 550) => ({ coordinates, timeMs, elevationM });
const circle = (count = 65, loops = 1, center = [103, 30], radiusX = .0001, radiusY = .00008) =>
  Array.from({ length: (count - 1) * loops + 1 }, (_, index) => {
    const angle = index / (count - 1) * Math.PI * 2;
    return point([center[0] + Math.cos(angle) * radiusX, center[1] + Math.sin(angle) * radiusY], index * 1000);
  });

function makeFollow(model) {
  return journeyCameraSettings(model, Math.max(1, model.totalDistanceM / 8), 90, 'follow');
}

test('follow locks camera center, heading, hold station, and elevation through a local loop while actor keeps moving', () => {
  const points = circle();
  const model = createJourneyPlayback({ name: 'local loop', segments: [points] });
  const settings = makeFollow(model);
  const frames = [.08, .24, .43, .62, .81, .97].map(fraction =>
    getJourneyPlaybackFrame(model, model.totalDistanceM * fraction, settings));
  assert.ok(frames.every(frame => (frame.cameraHoldWeight ?? 0) > .99));
  assert.ok(frames.every(frame => frame.cameraHoldStationM === frames[0].cameraHoldStationM));
  assert.ok(frames.every(frame => metresBetween([...frames[0].cameraTarget], [...frame.cameraTarget]) < .01));
  assert.ok(frames.every(frame => Math.abs(frame.cameraHeadingDeg - frames[0].cameraHeadingDeg) < 1e-8));
  assert.ok(frames.every(frame => frame.cameraElevationM === frames[0].cameraElevationM));
  assert.ok(frames.some(frame => metresBetween(frames[0].coordinates, frame.coordinates) > 10),
    'the actor keeps advancing around the loop while the camera stays fixed');
  assert.ok(frames.at(-1).timeMs > frames[0].timeMs);
  assert.ok(frames.some(frame => Math.abs(frame.arrowHeadingDeg - frames[0].arrowHeadingDeg) > 30),
    'the route arrow continues turning while camera yaw remains held');
});

test('follow smoothly exits a local loop and restores the actual outbound direction', () => {
  const points = circle();
  const last = points.at(-1).coordinates;
  points.push(point([last[0] + .0004, last[1]], 70_000));
  const model = createJourneyPlayback({ name: 'loop and exit', segments: [points] });
  const settings = makeFollow(model);
  const end = model.segments[0].points[64].distanceM;
  const frames = Array.from({ length: 31 }, (_, index) => getJourneyPlaybackFrame(model, end - 12 + index, settings));
  const weights = frames.map(frame => frame.cameraHoldWeight ?? 0);
  assert.ok(weights[0] > .95 && weights.at(-1) === 0);
  assert.ok(weights.every((weight, index) => index === 0 || weight <= weights[index - 1] + 1e-8));
  assert.ok(frames.slice(1).every((frame, index) =>
    Math.abs(shortestTurn(frames[index].cameraHeadingDeg, frame.cameraHeadingDeg)) < 20));
  assert.ok(frames.at(-1).cameraHeadingDeg > 70 && frames.at(-1).cameraHeadingDeg < 110,
    'camera yaw returns to the real eastbound exit');
});

test('repeated laps and a compact figure eight use one stable camera anchor', () => {
  const repeated = createJourneyPlayback({ name: 'three laps', segments: [circle(65, 3, [103, 30], .00006, .00005)] });
  const settings = makeFollow(repeated);
  const frames = [.05, .22, .48, .72, .96].map(fraction =>
    getJourneyPlaybackFrame(repeated, repeated.totalDistanceM * fraction, settings));
  assert.ok(frames.every(frame => (frame.cameraHoldWeight ?? 0) > .99));
  assert.ok(frames.every(frame => frame.cameraHoldStationM === frames[0].cameraHoldStationM));
  assert.ok(frames.every(frame => Math.abs(frame.cameraHeadingDeg - frames[0].cameraHeadingDeg) < 1e-8));

  const figureEight = Array.from({ length: 129 }, (_, index) => {
    const angle = index / 128 * Math.PI * 2;
    return point([103 + Math.sin(angle) * .0001, 30 + Math.sin(angle * 2) * .00005], index * 1000);
  });
  const eight = createJourneyPlayback({ name: 'figure eight', segments: [figureEight] });
  const eightSettings = makeFollow(eight);
  const eightFrames = [.15, .35, .62, .85].map(fraction =>
    getJourneyPlaybackFrame(eight, eight.totalDistanceM * fraction, eightSettings));
  assert.ok(eightFrames.every(frame => (frame.cameraHoldWeight ?? 0) > .99),
    'opposite signed turns still lock through the small figure eight');
  assert.ok(eightFrames.every(frame => frame.cameraHoldStationM === eightFrames[0].cameraHoldStationM));
});

test('a genuine 180 degree out-and-back and two disconnected half loops are not hidden', () => {
  const outAndBack = Array.from({ length: 21 }, (_, index) => {
    const offset = (index <= 10 ? index : 20 - index) * .0001;
    return point([103 + offset, 30], index * 1000);
  });
  const turnaround = createJourneyPlayback({ name: 'real turnaround', segments: [outAndBack] });
  const turnaroundSettings = makeFollow(turnaround);
  assert.equal(getJourneyPlaybackFrame(turnaround, turnaround.totalDistanceM * .5, turnaroundSettings).cameraHoldWeight, undefined);

  const half = radius => Array.from({ length: 41 }, (_, index) => {
    const angle = index / 40 * Math.PI;
    return point([103 + Math.cos(angle) * radius, 30 + Math.sin(angle) * radius], index * 1000);
  });
  const separated = createJourneyPlayback({ name: 'two broken halves', segments: [half(.0001), half(.0001).reverse()] });
  const separatedSettings = makeFollow(separated);
  for (const segment of separated.segments) {
    const middle = (segment.startDistanceM + segment.endDistanceM) / 2;
    assert.equal(getJourneyPlaybackFrame(separated, middle, separatedSettings).cameraHoldWeight, undefined);
  }
});

test('two loop regions separated by real directed travel receive independent holds', () => {
  const first = circle(65, 1, [103, 30], .0001, .00008);
  const firstEnd = first.at(-1).coordinates;
  const secondStart = [103.0016, 30];
  const connector = Array.from({ length: 24 }, (_, index) => {
    const weight = (index + 1) / 24;
    return point([
      firstEnd[0] + (secondStart[0] - firstEnd[0]) * weight,
      firstEnd[1] + (secondStart[1] - firstEnd[1]) * weight,
    ], first.length * 1000 + index * 1000);
  });
  const second = circle(65, 1, secondStart, .0001, .00008).slice(1)
    .map((item, index) => ({ ...item, timeMs: (first.length + connector.length + index) * 1000 }));
  const route = createJourneyPlayback({ name: 'two local loops', segments: [[...first, ...connector, ...second]] });
  const settings = makeFollow(route);
  const firstFrame = getJourneyPlaybackFrame(route, route.segments[0].points[32].distanceM, settings);
  const secondIndex = first.length + connector.length + 31;
  const secondFrame = getJourneyPlaybackFrame(route, route.segments[0].points[secondIndex].distanceM, settings);
  assert.ok((firstFrame.cameraHoldWeight ?? 0) > .99);
  assert.ok((secondFrame.cameraHoldWeight ?? 0) > .99);
  assert.ok(Math.abs(firstFrame.cameraHoldStationM - secondFrame.cameraHoldStationM) > 50,
    'the second loop keeps its own stable camera station after the exit between loops');
});

test('loop filtering is deterministic under random seek and different sample rates', () => {
  const route = createJourneyPlayback({ name: 'deterministic replay', segments: [circle(97, 2, [103, 30], .0001, .00008)] });
  const settings = makeFollow(route);
  const samples = Array.from({ length: 121 }, (_, index) => index / 120);
  const reference = samples.map(fraction => getJourneyPlaybackFrame(route, route.totalDistanceM * fraction, settings));
  for (const fraction of [...samples].reverse().filter((_, index) => index % 3 === 0)) {
    const actual = getJourneyPlaybackFrame(route, route.totalDistanceM * fraction, settings);
    const expected = reference[Math.round(fraction * 120)];
    assert.deepEqual(actual, expected);
  }
});
