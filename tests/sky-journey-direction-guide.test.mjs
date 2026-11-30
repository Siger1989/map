import assert from 'node:assert/strict';
import test from 'node:test';
import { createJourneyPlayback, getJourneyPlaybackFrame, journeyCameraSettings } from '../modules/sky/journeyPlayback.ts';
import { metresBetween } from '../modules/navigation/types.ts';
import { shortestTurn } from '../modules/sky/skyPoseMotion.ts';

const origin = [103, 30];
const point = (eastM, northM, timeMs) => ({ coordinates: localCoordinate(eastM, northM), elevationM: 500, timeMs });

function localCoordinate(eastM, northM) {
  return [
    origin[0] + eastM / (111_320 * Math.cos(origin[1] * Math.PI / 180)),
    origin[1] + northM / 111_320,
  ];
}

function playback(points, name) {
  const model = createJourneyPlayback({ name, segments: [points] });
  const seconds = Math.max(1, model.totalDistanceM / 8);
  return {
    model,
    follow: journeyCameraSettings(model, seconds, 90, 'follow'),
    north: journeyCameraSettings(model, seconds, 90, 'north'),
  };
}

function loopAlongEastboundTrail(radiusM) {
  const points = [];
  const steps = Math.ceil(2 * Math.PI * radiusM / 4);
  const loopStartIndexes = [];
  for (let eastM = -120; eastM <= 0; eastM += 8)
    points.push(point(eastM, -radiusM, points.length * 1_000));
  for (const centerEastM of [0, 200]) {
    if (centerEastM > 0) {
      for (let eastM = 8; eastM <= centerEastM; eastM += 8)
        points.push(point(eastM, -radiusM, points.length * 1_000));
    }
    loopStartIndexes.push(points.length - 1);
    for (let index = 1; index <= steps; index++) {
      const angle = -Math.PI / 2 + index / steps * Math.PI * 2;
      points.push(point(centerEastM + Math.cos(angle) * radiusM, Math.sin(angle) * radiusM, points.length * 1_000));
    }
  }
  for (let eastM = 208; eastM <= 320; eastM += 8)
    points.push(point(eastM, -radiusM, points.length * 1_000));
  return { points, loopStartIndexes };
}

function zigzagTrail() {
  return Array.from({ length: 121 }, (_, index) => {
    const eastM = index * 6;
    const northM = index === 0 || index === 120 ? 0 : (index % 2 ? 4 : -4);
    return point(eastM, northM, index * 1_000);
  });
}

function uTurnTrail() {
  const points = [];
  for (let eastM = -120; eastM <= 0; eastM += 5)
    points.push(point(eastM, -40, points.length * 1_000));
  const arcSteps = 32;
  for (let index = 1; index <= arcSteps; index++) {
    const angle = -Math.PI / 2 + index / arcSteps * Math.PI;
    points.push(point(Math.cos(angle) * 40, Math.sin(angle) * 40, points.length * 1_000));
  }
  for (let eastM = -5; eastM >= -120; eastM -= 5)
    points.push(point(eastM, 40, points.length * 1_000));
  return points;
}

function framesAt(model, settings, distances) {
  return distances.map(distanceM => getJourneyPlaybackFrame(model, distanceM, settings));
}

function headingMetrics(headings) {
  const originHeading = headings[0] ?? 0;
  return {
    spread: Math.max(...headings.map(heading => Math.abs(shortestTurn(originHeading, heading)))),
    cumulative: headings.slice(1).reduce((total, heading, index) =>
      total + Math.abs(shortestTurn(headings[index], heading)), 0),
  };
}

function assertActorAndTimeUnchanged(model, followSettings, northSettings) {
  for (const item of model.segments.flatMap(segment => segment.points)) {
    const station = item.distanceM;
    const follow = getJourneyPlaybackFrame(model, station, followSettings);
    const north = getJourneyPlaybackFrame(model, station, northSettings);
    assert.deepEqual(follow.coordinates, item.coordinates, `original GPS position at ${station}m`);
    assert.equal(follow.timeMs, item.timeMs, `original recording time at ${station}m`);
    assert.deepEqual(follow.coordinates, north.coordinates, `actor coordinates at ${station.toFixed(2)}m`);
    assert.equal(follow.timeMs, north.timeMs, `actor time at ${station.toFixed(2)}m`);
    assert.equal(follow.headingDeg, north.headingDeg, `source heading at ${station.toFixed(2)}m`);
    assert.equal(follow.arrowHeadingDeg, north.arrowHeadingDeg, `arrow heading at ${station.toFixed(2)}m`);
  }
}

test('camera direction stays on the eastbound guide through broad repeated-circle detours', () => {
  for (const radiusM of [35, 55]) {
    const fixture = loopAlongEastboundTrail(radiusM);
    const { model, follow, north } = playback(fixture.points, `${radiusM}m eastbound circles`);
    const segment = model.segments[0];
    const loopLengthM = 2 * Math.PI * radiusM;
    const loopFrames = fixture.loopStartIndexes.map(startIndex => {
      const startM = segment.points[startIndex].distanceM;
      const stations = Array.from({ length: 49 }, (_, index) => startM + loopLengthM * index / 48);
      return framesAt(model, follow, stations);
    });
    const followFrames = loopFrames.flat();
    const cameraDeviation = Math.max(...followFrames.map(frame => Math.abs(shortestTurn(90, frame.cameraHeadingDeg))));
    const sourceMetrics = headingMetrics(followFrames.map(frame => frame.headingDeg ?? 90));
    const cameraMetrics = headingMetrics(followFrames.map(frame => frame.cameraHeadingDeg));

    assert.ok(cameraDeviation < 60,
      `${radiusM}m radius camera yaw remains within 60° of the eastbound guide (max ${cameraDeviation.toFixed(1)}°)`);
    assert.ok(cameraMetrics.spread < sourceMetrics.spread && cameraMetrics.cumulative < sourceMetrics.cumulative,
      `${radiusM}m circles reduce yaw spread/cumulative turn at matched stations ` +
      `(source ${sourceMetrics.spread.toFixed(1)}°/${sourceMetrics.cumulative.toFixed(1)}°, ` +
      `camera ${cameraMetrics.spread.toFixed(1)}°/${cameraMetrics.cumulative.toFixed(1)}°)`);
    for (const [index, frames] of loopFrames.entries()) {
      const arrowSwing = Math.max(...frames.map(frame => Math.abs(shortestTurn(90, frame.arrowHeadingDeg ?? 90))));
      assert.ok(arrowSwing > 150, `${radiusM}m loop ${index + 1} arrow retains loop direction (${arrowSwing.toFixed(1)}° swing)`);
    }
    assertActorAndTimeUnchanged(model, follow, north);
  }
});

test('camera yaw suppresses alternating zigzag noise while the source arrow still reacts at each station', () => {
  const { model, follow, north } = playback(zigzagTrail(), 'eastbound zigzag noise');
  const stations = model.segments[0].points.map(item => item.distanceM);
  const followFrames = framesAt(model, follow, stations);
  const cameraOffsets = followFrames.map(frame => Math.abs(shortestTurn(90, frame.cameraHeadingDeg)));
  const arrowOffsets = followFrames.map(frame => Math.abs(shortestTurn(90, frame.arrowHeadingDeg ?? 90)));
  const cameraSpread = Math.max(...cameraOffsets);
  const arrowSpread = Math.max(...arrowOffsets);
  const cameraSteps = followFrames.slice(1).map((frame, index) =>
    Math.abs(shortestTurn(followFrames[index].cameraHeadingDeg, frame.cameraHeadingDeg)));
  const arrowSteps = followFrames.slice(1).map((frame, index) =>
    Math.abs(shortestTurn(followFrames[index].arrowHeadingDeg ?? 90, frame.arrowHeadingDeg ?? 90)));
  const sourceMetrics = headingMetrics(followFrames.map(frame => frame.headingDeg ?? 90));
  const cameraMetrics = headingMetrics(followFrames.map(frame => frame.cameraHeadingDeg));

  assert.ok(cameraSpread < 22, `camera yaw suppresses zigzag: max offset ${cameraSpread.toFixed(1)}°`);
  assert.ok(arrowSpread > cameraSpread + 12, 'the arrow remains more responsive than the camera guide');
  assert.ok(Math.max(...cameraSteps) < Math.max(...arrowSteps), 'camera yaw changes less per source station than the arrow');
  assert.ok(cameraMetrics.spread < sourceMetrics.spread && cameraMetrics.cumulative < sourceMetrics.cumulative,
    `zigzag guide reduces matched-station yaw spread/cumulative turn ` +
    `(source ${sourceMetrics.spread.toFixed(1)}°/${sourceMetrics.cumulative.toFixed(1)}°, ` +
    `camera ${cameraMetrics.spread.toFixed(1)}°/${cameraMetrics.cumulative.toFixed(1)}°)`);
  assertActorAndTimeUnchanged(model, follow, north);
});

test('camera guide keeps smoothing gradual but follows a sustained U-turn', () => {
  const { model, follow, north } = playback(uTurnTrail(), 'eastbound U-turn westbound exit');
  const turnStartM = 120;
  const turnLengthM = 40 * Math.PI;
  const stations = Array.from({ length: 61 }, (_, index) => turnStartM + turnLengthM * index / 60);
  const turnFrames = framesAt(model, follow, stations);
  const cameraSteps = turnFrames.slice(1).map((frame, index) =>
    Math.abs(shortestTurn(turnFrames[index].cameraHeadingDeg, frame.cameraHeadingDeg)));
  assert.ok(Math.max(...cameraSteps) < 18, 'camera yaw eases through the genuine turn');

  const outbound = getJourneyPlaybackFrame(model, turnStartM + turnLengthM + 70, follow);
  assert.ok(Math.abs(shortestTurn(270, outbound.cameraHeadingDeg)) < 20,
    `camera yaw preserves the sustained westbound exit (${outbound.cameraHeadingDeg.toFixed(1)}°)`);
  assert.ok(Math.abs(shortestTurn(270, outbound.arrowHeadingDeg ?? 270)) < 8,
    'arrow points west after the U-turn');
  assertActorAndTimeUnchanged(model, follow, north);
});

test('camera guide follows a sustained northbound change after an eastbound circle', () => {
  const points = loopAlongEastboundTrail(35).points;
  for (let northM = -27; northM <= 120; northM += 5)
    points.push(point(320, northM, points.length * 1_000));
  const { model, follow, north } = playback(points, 'loop then sustained northbound trail');
  const outbound = getJourneyPlaybackFrame(model, model.totalDistanceM - 15, follow);
  assert.ok(Math.abs(shortestTurn(0, outbound.cameraHeadingDeg)) < 18,
    `camera yaw follows the sustained northbound leg (${outbound.cameraHeadingDeg.toFixed(1)}°)`);
  assert.ok(Math.abs(shortestTurn(0, outbound.arrowHeadingDeg ?? 0)) < 8,
    'arrow points north on the changed route');
  assertActorAndTimeUnchanged(model, follow, north);
});

test('two short straight legs within a compact area retain a genuine reversal', () => {
  const distances = [0, 20, 40, 60, 80, 60, 40, 20, 0];
  const fixture = distances.map((east, i) => point(east, 0, i * 1000));
  const { model, follow } = playback(fixture, '80m east then back west');
  const start = getJourneyPlaybackFrame(model, 0, follow);
  const end = getJourneyPlaybackFrame(model, model.totalDistanceM, follow);
  assert.ok(Math.abs(shortestTurn(90, start.cameraHeadingDeg)) < 2);
  assert.ok(Math.abs(shortestTurn(270, end.cameraHeadingDeg)) < 2);
});

test('guide across the dateline is identical on seeking and at different playback speeds', () => {
  const source = loopAlongEastboundTrail(55).points;
  const offset = 180 - source[Math.floor(source.length / 2)].coordinates[0];
  const points = source.map(p => ({
    ...p, coordinates: [((p.coordinates[0] + offset + 540) % 360) - 180, p.coordinates[1]],
  }));
  const { model, follow } = playback(points, 'two loops across longitude 180');
  const fast = journeyCameraSettings(model, 15, 90, 'follow');
  const slow = journeyCameraSettings(model, 90, 90, 'follow');
  const reference = model.segments[0].points.map(p => getJourneyPlaybackFrame(model, p.distanceM, follow));
  for (const frame of reference.reverse()) {
    for (const settings of [fast, slow]) {
      const actual = getJourneyPlaybackFrame(model, frame.distanceM, settings);
      assert.ok(Math.abs(shortestTurn(90, actual.cameraHeadingDeg)) < 1);
      assert.equal(actual.cameraHeadingDeg, frame.cameraHeadingDeg);
      assert.deepEqual(actual.coordinates, frame.coordinates);
      assert.equal(actual.timeMs, frame.timeMs);
    }
  }
});


test('the replay camera rotates continuously through adjoining GPS segments at every playback speed', () => {
  const segment = (...points) => points.map(([east, north]) => point(east, north));
  const model = createJourneyPlayback({ name: 'right-angle corner, then a reversal', segments: [
    segment([0, 0], [500, 0]),
    segment([500, 0], [500, 400]),
    segment([500, 403], [500, 103]),
  ] });
  for (const seconds of [15, 30, 60, 90]) {
    const settings = journeyCameraSettings(model, seconds, 90, 'follow');
    const step = model.totalDistanceM / (24 * seconds);
    const at = station => getJourneyPlaybackFrame(model, station, settings);
    let previous = at(0);
    for (let frame = 1; frame <= 24 * seconds; frame++) {
      const current = at(step * frame);
      assert.ok(Math.abs(shortestTurn(previous.cameraHeadingDeg, current.cameraHeadingDeg)) <= 2.00001,
        'yaw advances by at most 2 degrees per 24 fps video frame');
      previous = current;
    }
    for (const { endDistanceM } of model.segments.slice(0, -1)) {
      const before = at(endDistanceM - .01), after = at(endDistanceM + .01);
      assert.notEqual(before.segmentIndex, after.segmentIndex);
      const actorStep = metresBetween(before.coordinates, after.coordinates);
      assert.ok(metresBetween(before.cameraCoordinates, after.cameraCoordinates) < actorStep + .5,
        'the camera boom stays on a continuous arc when the actor crosses the seam');
      assert.ok(Math.abs(shortestTurn(before.cameraHeadingDeg, after.cameraHeadingDeg)) < .1);
      assert.equal(at(endDistanceM - .01).cameraHeadingDeg, before.cameraHeadingDeg);
    }
    assert.ok(Math.abs(shortestTurn(180, previous.cameraHeadingDeg)) < 1);
  }
});

test('a seam crossing north takes the short arc while the source arrow changes immediately', () => {
  const model = createJourneyPlayback({ name: 'two northbound segments', segments: [
    [point(35, -200), point(0, 0)], [point(0, 0), point(35, 200)],
  ] });
  const settings = journeyCameraSettings(model, 15, 90, 'follow');
  const seam = model.segments[0].endDistanceM;
  const frames = [-.1, 0, .1].map(d => getJourneyPlaybackFrame(model, seam + d, settings));
  assert.ok(frames.every(f => Math.abs(shortestTurn(0, f.cameraHeadingDeg)) < 2));
  assert.ok(Math.abs(shortestTurn(frames[0].arrowHeadingDeg, frames[2].arrowHeadingDeg)) > 18);
});
