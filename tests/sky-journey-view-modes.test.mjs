import assert from 'node:assert/strict';
import test from 'node:test';
import { metresBetween } from '../modules/navigation/types.ts';
import { createJourneyCameraRail } from '../modules/sky/journeyCameraRail.ts';
import { createJourneyPlayback, getJourneyPlaybackFrame, journeyCameraSettings } from '../modules/sky/journeyPlayback.ts';
import { journeyGroundFootprint } from '../modules/sky/journeyTerrainBuffer.ts';
import { earthAxis, earthPosition } from '../modules/sky/satelliteTerrainGeometry.ts';
import { shortestTurn } from '../modules/sky/skyPoseMotion.ts';

const optics = { horizontalFov: 34, verticalFov: 65 };
const terrain = { heightAt: () => 500, horizonAt: () => 0 };

function circleJourney() {
  const points = Array.from({ length: 65 }, (_, index) => {
    const angle = index / 64 * Math.PI * 2;
    return {
      coordinates: [103 + Math.cos(angle) * .01, 30 + Math.sin(angle) * .01],
      elevationM: 500,
      timeMs: index * 10_000,
    };
  });
  return createJourneyPlayback({ name: 'synthetic circle fixture', segments: [points] });
}

function repeatedSmallLoopJourney() {
  const points = Array.from({ length: 2 * 64 + 1 }, (_, index) => {
    const angle = index / 64 * Math.PI * 2;
    return {
      coordinates: [103 + Math.cos(angle) * .000108, 30 + Math.sin(angle) * .000108],
      elevationM: 500,
      timeMs: index * 2_000,
    };
  });
  return createJourneyPlayback({ name: 'synthetic repeated loop fixture', segments: [points] });
}

function rollingTerrain() {
  return {
    heightAt(longitude, latitude) {
      const east = (longitude - 103) * 96_000;
      const north = (latitude - 30) * 111_000;
      return 500 + 12 * Math.sin(east / 8) + 7 * Math.cos(north / 6) + 3 * Math.sin((east + north) / 5);
    },
    horizonAt: () => 0,
  };
}

function approachLoopExitJourney() {
  const center = [103, 30];
  const coordinate = (eastM, northM) => [
    center[0] + eastM / (111_320 * Math.cos(center[1] * Math.PI / 180)),
    center[1] + northM / 111_320,
  ];
  const points = [];
  for (let eastM = -80; eastM <= 0; eastM += 5)
    points.push({ coordinates: coordinate(eastM, -20), elevationM: 500, timeMs: points.length * 1_000 });
  for (let index = 1; index <= 128; index++) {
    const angle = -Math.PI / 2 + index / 64 * Math.PI * 2;
    points.push({ coordinates: coordinate(Math.cos(angle) * 20, Math.sin(angle) * 20), elevationM: 500, timeMs: points.length * 1_000 });
  }
  for (let eastM = 5; eastM <= 80; eastM += 5)
    points.push({ coordinates: coordinate(eastM, -20), elevationM: 500, timeMs: points.length * 1_000 });
  return createJourneyPlayback({ name: 'eastbound approach, two 20m loops, eastbound exit', segments: [points] });
}

const journey = circleJourney();
const durationSeconds = 640;
const distanceM = 90;
const follow = journeyCameraSettings(journey, durationSeconds, distanceM, 'follow');
const north = journeyCameraSettings(journey, durationSeconds, distanceM, 'north');

function frameAt(fraction, settings) {
  return getJourneyPlaybackFrame(journey, journey.totalDistanceM * fraction, settings);
}

function cameraAt(rail, fraction, settings, revision = 0) {
  const frame = frameAt(fraction, settings);
  return { frame, camera: rail.resolve(journey, frame, optics, terrain, revision) };
}

function sameCamera(actual, expected, label) {
  assert.ok(metresBetween(actual.position, expected.position) < .001, `${label}: camera location`);
  assert.ok(Math.abs(actual.altitude - expected.altitude) < .0001, `${label}: camera height`);
  assert.ok(Math.abs(shortestTurn(actual.pose.azimuth, expected.pose.azimuth)) < .00001, `${label}: camera bearing`);
  assert.ok(Math.abs(actual.pose.altitude - expected.pose.altitude) < .0001, `${label}: camera pitch`);
}

function subjectScreenY(frame, camera) {
  const eye = earthPosition(...camera.position, camera.altitude);
  const subject = earthPosition(...frame.coordinates, camera.subjectAltitude + 2.5);
  const vector = subject.map((value, index) => value - eye[index]);
  const forward = earthAxis(...camera.position, camera.pose.azimuth, camera.pose.altitude);
  const up = earthAxis(...camera.position, camera.pose.azimuth, camera.pose.altitude + 90);
  const dot = (a, b) => a.reduce((sum, value, index) => sum + value * b[index], 0);
  const ndcY = dot(vector, up) / dot(vector, forward) / Math.tan(optics.verticalFov * Math.PI / 360);
  return .5 - ndcY / 2;
}

function subjectScreenX(frame, camera, horizontalFov = optics.horizontalFov) {
  const eye = earthPosition(...camera.position, camera.altitude);
  const subject = earthPosition(...frame.coordinates, camera.subjectAltitude + 2.5);
  const vector = subject.map((value, index) => value - eye[index]);
  const forward = earthAxis(...camera.position, camera.pose.azimuth, camera.pose.altitude);
  const right = earthAxis(...camera.position, camera.pose.azimuth + 90, 0);
  const dot = (a, b) => a.reduce((sum, value, index) => sum + value * b[index], 0);
  const ndcX = dot(vector, right) / dot(vector, forward) / Math.tan(horizontalFov * Math.PI / 360);
  return .5 + ndcX / 2;
}

test('follow and north modes load distinct camera headings while preserving route position and arrow heading', () => {
  const samples = [.04, .27, .51, .76, .94].map(fraction => {
    const followFrame = frameAt(fraction, follow);
    const northFrame = frameAt(fraction, north);
    assert.deepEqual(northFrame.coordinates, followFrame.coordinates);
    assert.equal(northFrame.timeMs, followFrame.timeMs);
    assert.equal(northFrame.headingDeg, followFrame.headingDeg);
    assert.equal(northFrame.arrowHeadingDeg, followFrame.arrowHeadingDeg);
    assert.equal(northFrame.cameraHeadingDeg, 0);
    return { followFrame, northFrame };
  });

  const followHeadings = samples.map(sample => sample.followFrame.cameraHeadingDeg);
  assert.ok(followHeadings.every(Number.isFinite));
  assert.ok(Math.max(...followHeadings) - Math.min(...followHeadings) > 200,
    'follow camera bearing changes around the synthetic circle');
  assert.ok(samples.every(sample => sample.northFrame.cameraHeadingDeg === 0),
    'north-up keeps the real camera bearing fixed');
});

test('one real rail can switch follow → north → follow without stale camera controls', () => {
  const rail = createJourneyCameraRail();
  for (const fraction of [.12, .39, .68, .88]) {
    const followBefore = cameraAt(rail, fraction, follow).camera;
    const northCamera = cameraAt(rail, fraction, north).camera;
    const followAfter = cameraAt(rail, fraction, follow).camera;
    sameCamera(followAfter, followBefore, `follow restored at ${fraction}`);

    const freshNorth = cameraAt(createJourneyCameraRail(), fraction, north).camera;
    const freshFollow = cameraAt(createJourneyCameraRail(), fraction, follow).camera;
    sameCamera(northCamera, freshNorth, `north mode at ${fraction}`);
    sameCamera(followAfter, freshFollow, `follow mode at ${fraction}`);
  }
});

test('playback and direct seeks resolve the same real camera in both modes', () => {
  const fractions = Array.from({ length: 41 }, (_, index) => index / 40);
  for (const [mode, settings] of [['follow', follow], ['north', north]]) {
    const playbackRail = createJourneyCameraRail();
    const playback = fractions.map((fraction, index) => cameraAt(playbackRail, fraction, settings, index));
    const seekRail = createJourneyCameraRail();
    for (const index of [31, 4, 27, 12, 39, 0, 20]) {
      const sought = cameraAt(seekRail, fractions[index], settings, index);
      assert.deepEqual(sought.frame.coordinates, playback[index].frame.coordinates, `${mode}: seek coordinates ${index}`);
      assert.equal(sought.frame.timeMs, playback[index].frame.timeMs, `${mode}: seek time ${index}`);
      sameCamera(sought.camera, playback[index].camera, `${mode}: seek camera ${index}`);
    }
  }
});

test('north-up keeps the traveler around the 54 percent screen-height target', () => {
  const rail = createJourneyCameraRail();
  for (const fraction of [.1, .33, .57, .81]) {
    const { frame, camera } = cameraAt(rail, fraction, north);
    assert.equal(frame.cameraHeadingDeg, 0);
    const y = subjectScreenY(frame, camera);
    assert.ok(y > .44 && y < .64, `north-up subject y=${y.toFixed(3)} at ${fraction}`);
  }
});

test('north-up projected centering remains stable over rolling synthetic terrain', () => {
  const rail = createJourneyCameraRail();
  const samples = [.12, .34, .58, .82].map((fraction, index) =>
    cameraAt(rail, fraction, north, index));
  const terrain = rollingTerrain();
  for (const { frame } of samples) {
    const camera = rail.resolve(journey, frame, optics, terrain, 0);
    const y = subjectScreenY(frame, camera);
    assert.ok(y > .43 && y < .65, `rolling-terrain north-up subject y=${y.toFixed(3)}`);
  }
});

test('ground-footprint lookahead follows the selected camera bearing', () => {
  const fraction = .25;
  const followFrame = frameAt(fraction, follow);
  const northFrame = frameAt(fraction, north);
  const keys = settings => journeyGroundFootprint({ model: journey, frame: settings }, optics.horizontalFov)
    .horizon.map(tile => tile.key).sort();

  assert.notDeepEqual(keys(followFrame), keys(northFrame),
    'the terrain request wedge rotates with follow mode and stays north-up in north mode');
});

test('follow mode moves behind the traveler around a loop with a smooth real camera pose', () => {
  const rail = createJourneyCameraRail();
  const samples = Array.from({ length: 241 }, (_, index) => cameraAt(rail, index / 240, follow, index));
  const travelerMovement = metresBetween(samples[0].frame.coordinates, samples.at(-1).frame.coordinates);
  assert.ok(travelerMovement < 1, 'the synthetic route closes on its start');
  assert.ok(metresBetween(samples[0].camera.position, samples[120].camera.position) > 1000,
    'the person and camera continue around the loop instead of freezing at the first frame');
  assert.ok(samples.every(({ frame, camera }) => Number.isFinite(frame.cameraHeadingDeg) &&
    Math.abs(shortestTurn(camera.pose.azimuth, frame.cameraHeadingDeg)) < 1),
  'the real camera pose remains aligned with the smoothed route bearing');

  const positionSteps = samples.slice(1).map((sample, index) =>
    metresBetween(samples[index].camera.position, sample.camera.position));
  const bearingSteps = samples.slice(1).map((sample, index) =>
    Math.abs(shortestTurn(samples[index].camera.pose.azimuth, sample.camera.pose.azimuth)));
  assert.ok(Math.max(...positionSteps) < 30, 'camera position has no frame-to-frame jump');
  assert.ok(Math.max(...bearingSteps) < 12, 'camera bearing has no frame-to-frame jump');
  assert.ok(positionSteps.some(step => step > .1), 'camera position advances with the person');
});

test('follow rail holds center, height, yaw, and tilt while the traveler repeats small loops on rolling terrain', () => {
  const route = repeatedSmallLoopJourney();
  const settings = journeyCameraSettings(route, 256, distanceM, 'follow');
  const segment = route.segments[0];
  const rail = createJourneyCameraRail();
  const terrain = rollingTerrain();
  const samples = Array.from({ length: 31 }, (_, index) => {
    const fraction = .06 + index * .0293;
    const frame = getJourneyPlaybackFrame(route, route.totalDistanceM * fraction, settings);
    return { frame, camera: rail.resolve(route, frame, optics, terrain, index) };
  });
  assert.ok(samples.every(({ frame }) => (frame.cameraHoldWeight ?? 0) > .98),
    'samples stay inside the camera hold zone while the actor continues around the loop');
  assert.ok(metresBetween(samples[0].frame.coordinates, samples.at(-1).frame.coordinates) > 10,
    'traveler moves from the first lap through the final lap');
  assert.ok(samples.at(-1).frame.distanceM > segment.endDistanceM * .9,
    'last sample reaches the final lap');
  const holdStations = samples.map(({ frame }) => frame.cameraHoldStationM);
  assert.ok(holdStations.every(station => station !== undefined && Math.abs(station - holdStations[0]) < .001),
    'hold station remains fixed from first through final lap');

  const reference = samples[0].camera;
  const centers = samples.map(({ frame }) => frame.cameraTarget);
  const eyePositions = samples.map(({ camera }) => camera.position);
  const centerDrift = Math.max(...centers.map(center => metresBetween([...centers[0]], [...center])));
  const eyeDrift = Math.max(...eyePositions.map(position => metresBetween([...eyePositions[0]], [...position])));
  const heightDrift = Math.max(...samples.map(({ camera }) => Math.abs(camera.altitude - reference.altitude)));
  const yawDrift = Math.max(...samples.map(({ camera }) => Math.abs(shortestTurn(camera.pose.azimuth, reference.pose.azimuth))));
  const tiltDrift = Math.max(...samples.map(({ camera }) => Math.abs(camera.pose.altitude - reference.pose.altitude)));
  assert.ok(centerDrift < .5, `held camera center drift=${centerDrift.toFixed(2)}m`);
  assert.ok(eyeDrift < .5, `held eye position drift=${eyeDrift.toFixed(2)}m`);
  assert.ok(heightDrift < .5, `held camera height drift=${heightDrift.toFixed(2)}m`);
  assert.ok(yawDrift < .5, `held camera yaw drift=${yawDrift.toFixed(2)}°`);
  assert.ok(tiltDrift < .5, `held camera tilt drift=${tiltDrift.toFixed(2)}°`);
  assert.ok(segment.points.length > 100, 'fixture exercises several detected loop laps');
});

test('portrait framing keeps an eastbound traveler visible through a 20m two-lap circle and exit', () => {
  const route = approachLoopExitJourney();
  const terrain = { heightAt: () => 500, horizonAt: () => 0 };
  for (const cameraDistanceM of [55, 90]) {
    const settings = journeyCameraSettings(route, 640, cameraDistanceM, 'follow');
    const rail = createJourneyCameraRail();
    const samples = Array.from({ length: 151 }, (_, index) => {
      const distanceM = route.totalDistanceM * index / 150;
      const frame = getJourneyPlaybackFrame(route, distanceM, settings);
      return { frame, camera: rail.resolve(route, frame, optics, terrain, index) };
    });
    const screenXs = samples.map(({ frame, camera }) => subjectScreenX(frame, camera));
    assert.ok(screenXs.every(x => x >= .04 && x <= .96),
      `${cameraDistanceM}m camera projected x range=${Math.min(...screenXs).toFixed(3)}..${Math.max(...screenXs).toFixed(3)}`);

    const held = samples.filter(({ frame }) => (frame.cameraHoldWeight ?? 0) > .999);
    assert.ok(held.length >= 60, `${cameraDistanceM}m camera holds through both laps`);
    assert.ok(held.every(({ frame }) => (frame.cameraHoldRadiusM ?? 0) >= 19),
      `${cameraDistanceM}m camera receives the measured loop radius`);
    assert.ok(held.every(({ frame }) => frame.cameraHoldStationM === held[0].frame.cameraHoldStationM),
      `${cameraDistanceM}m camera keeps one hold station through the loop`);
    const eye = held[0].camera;
    const maxEyeDrift = Math.max(...held.map(({ camera }) => metresBetween(eye.position, camera.position)));
    const maxHeightDrift = Math.max(...held.map(({ camera }) => Math.abs(eye.altitude - camera.altitude)));
    assert.ok(maxEyeDrift < .5 && maxHeightDrift < .5,
      `${cameraDistanceM}m camera eye drift=${maxEyeDrift.toFixed(2)}m height drift=${maxHeightDrift.toFixed(2)}m`);
  }
});
