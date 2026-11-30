import assert from 'node:assert/strict';
import test from 'node:test';
import { metresBetween } from '../modules/navigation/types.ts';
import { keepJourneySubjectInFrame, normalizeJourneyCameraDistance, resolveJourneyCamera } from '../modules/sky/journeyCamera.ts';
import { createJourneyCameraRail } from '../modules/sky/journeyCameraRail.ts';
import { createJourneyPlayback, getJourneyPlaybackFrame, journeyCameraSettings } from '../modules/sky/journeyPlayback.ts';
import { earthAxis, earthPosition } from '../modules/sky/satelliteTerrainGeometry.ts';
import { shortestTurn } from '../modules/sky/skyPoseMotion.ts';

const points = coordinates => coordinates.map(coordinates => ({ coordinates }));
const route = createJourneyPlayback({ name:'valley', segments:[
  points([[104,30],[104,30.003],[104.0008,30.0036],[104,30.0042]]),
  points([[179.999,45],[-179.999,45]]),
] });
const optics = { horizontalFov:32, verticalFov:65 };
const valley = {
  heightAt: (_lng, lat) => 1000 - (lat - 30) * 111320 * .14,
  horizonAt: (_bearing, position) => position[1] > 30.0008 ? 14 : 0,
};
const frameAt = distance => getJourneyPlaybackFrame(route, distance, { turnRadiusM:30 });

test('terrain camera crosses the change between steep-valley boom solutions continuously', () => {
  const rail = createJourneyCameraRail();
  const old = [], follow = [];
  for(let d=0; d<=320; d+=.5) {
    const frame=getJourneyPlaybackFrame(route,d,{ turnRadiusM:30, viewMode:"follow" });
    const original=resolveJourneyCamera(frame,optics,valley);
    const stable=rail.resolve(route,frame,optics,valley,0);
    old.push(original.distance);
    follow.push(metresBetween(stable.position,frame.coordinates));
    assert.ok(stable.altitude >= valley.heightAt(...stable.position) + 29 - 1e-8);
    assert.equal(stable.pose.roll,0);
  }
  const step = values => Math.max(...values.slice(1).map((v,i)=>Math.abs(v-values[i])));
  assert.ok(step(old)>10);
  assert.ok(step(follow)<2);
});

test('follow pitch stays continuous across a segment seam without borrowing the other segment ground', () => {
  const origin = [103, 30];
  const cosine = Math.cos(origin[1] * Math.PI / 180);
  const coordinate = (east, north) => [
    origin[0] + east / (111320 * cosine), origin[1] + north / 111320,
  ];
  const point = (east, north) => ({ coordinates: coordinate(east, north), elevationM: 500 });
  const incoming = [];
  for (let east = -120; east <= 0; east += 4) incoming.push(point(east, 0));
  const outgoing = [point(0, 0)];
  for (let i = 1; i <= 25; i++) outgoing.push(point(i * 4, Math.sin(i / 4) * 12));
  for (let i = 1; i <= 20; i++) outgoing.push(point(100 + Math.sin(i / 4) * 18, i * 4 + 100));
  for (let i = 1; i <= 30; i++) outgoing.push(point(100 - i * 4, 180 + Math.sin(i / 3) * 12));
  const model = createJourneyPlayback({ name: 'split trail on rugged terrain', segments: [incoming, outgoing] });
  const settings = journeyCameraSettings(model, model.totalDistanceM / 5, 90, 'follow');
  const seam = model.segments[0].endDistanceM;
  const terrain = {
    heightAt(longitude, latitude) {
      const east = (longitude - origin[0]) * 111320 * cosine;
      const north = (latitude - origin[1]) * 111320;
      return 500 + 16 * Math.sin(east / 8) + 12 * Math.cos(north / 7) + 7 * Math.sin((east + north) / 5);
    },
    horizonAt(bearing, position) {
      const east = (position[0] - origin[0]) * 111320 * cosine;
      const north = (position[1] - origin[1]) * 111320;
      return 12 * Math.sin((east + north + bearing) / 19);
    },
  };
  const sample = (rail, distanceM) => {
    const frame = getJourneyPlaybackFrame(model, distanceM, settings);
    const camera = rail.resolve(model, frame, optics, terrain, 0);
    return { frame, camera };
  };
  const before = sample(createJourneyCameraRail(), seam - .25);
  const after = sample(createJourneyCameraRail(), seam + .25);
  const rawBefore = resolveJourneyCamera(before.frame, optics, terrain);
  const rawAfter = resolveJourneyCamera(after.frame, optics, terrain);
  const rawStep = Math.abs(rawAfter.pose.altitude - rawBefore.pose.altitude);
  const filteredStep = Math.abs(after.camera.pose.altitude - before.camera.pose.altitude);
  assert.ok(rawStep > 2, `fixture has a meaningful unfiltered seam pitch step (${rawStep.toFixed(3)}°)`);
  assert.ok(filteredStep < .05, `cross-segment pitch sample removes the seam step (${filteredStep.toFixed(3)}°)`);
  assert.equal(after.frame.segmentIndex, 1);
  assert.equal(after.camera.subjectAltitude, terrain.heightAt(...after.frame.coordinates) + 1,
    'subject elevation uses the actual outgoing segment ground');
  assert.ok(after.camera.altitude >= terrain.heightAt(...after.camera.position) + 29 - 1e-8,
    'camera eye clearance still uses the actual outgoing segment terrain');
  assert.ok(Math.abs(metresBetween(after.frame.cameraTarget, after.camera.position) -
    metresBetween(before.frame.cameraTarget, before.camera.position)) < 2,
  'pitch continuity does not change the camera boom distance');

  const stations = [seam + 20, seam + .25, seam + 8, seam - .25, seam + 35, seam + 8];
  const direct = stations.map(distanceM => sample(createJourneyCameraRail(), distanceM).camera);
  const rail = createJourneyCameraRail();
  for (let i = 0; i < stations.length; i++) {
    const result = sample(rail, stations[i]).camera;
    assert.ok(Math.abs(result.pose.altitude - direct[i].pose.altitude) < 1e-9,
      'scrubbing order reproduces the same pitch at each station');
  }
});

test('short 3–10m segments carry seam pitch forward and remain deterministic while scrubbing', () => {
  const origin = [103, 30];
  const cosine = Math.cos(origin[1] * Math.PI / 180);
  const coordinate = (east, north) => [
    origin[0] + east / (111320 * cosine), origin[1] + north / 111320,
  ];
  const points = [];
  for (let east = -80; east <= 200; east += 4) {
    const north = 9 * Math.sin(east / 19) + 4 * Math.sin(east / 7);
    points.push({ coordinates: coordinate(east, north), elevationM: 500 });
  }
  const segments = points.slice(1).map((point, index) => [points[index], point]);
  const model = createJourneyPlayback({ name: 'many short segments', segments });
  const settings = journeyCameraSettings(model, model.totalDistanceM / 5, 90, 'follow');
  const terrain = {
    heightAt(longitude, latitude) {
      const east = (longitude - origin[0]) * 111320 * cosine;
      const north = (latitude - origin[1]) * 111320;
      return 500 + 25 * Math.sin(east / 12) + 13 * Math.cos(north / 5);
    },
    horizonAt: () => 0,
  };
  const sample = (rail, distanceM) => {
    const frame = getJourneyPlaybackFrame(model, distanceM, settings);
    return { frame, camera: rail.resolve(model, frame, optics, terrain, 0) };
  };
  const rail = createJourneyCameraRail();
  const samples = [];
  let maxSeamStep = 0;
  for (let i = 1; i < model.segments.length; i++) {
    const seam = model.segments[i].startDistanceM;
    const before = sample(rail, seam - .1);
    const after = sample(rail, seam + .1);
    maxSeamStep = Math.max(maxSeamStep, Math.abs(after.camera.pose.altitude - before.camera.pose.altitude));
    assert.ok(after.camera.altitude >= terrain.heightAt(...after.camera.position) + 29 - 1e-8);
    if (i % 11 === 0) samples.push(seam + .1);
  }
  assert.ok(maxSeamStep < .12, `short segment seams stay continuous (${maxSeamStep.toFixed(3)}° max)`);
  const expected = new Map(samples.map(distanceM => [distanceM, sample(createJourneyCameraRail(), distanceM).camera.pose.altitude]));
  for (const distanceM of [...samples].reverse()) {
    const actual = sample(rail, distanceM).camera.pose.altitude;
    assert.ok(Math.abs(actual - expected.get(distanceM)) < 1e-9,
      `scrubbing to ${distanceM.toFixed(2)}m reproduces its pitch`);
  }
});

test('cross-seam pitch carry does not cancel a loop freeze or use the previous segment ground', () => {
  const origin = [103, 30];
  const cosine = Math.cos(origin[1] * Math.PI / 180);
  const coordinate = (east, north) => [
    origin[0] + east / (111320 * cosine), origin[1] + north / 111320,
  ];
  const point = (east, north) => ({ coordinates: coordinate(east, north), elevationM: 500 });
  const approach = [];
  for (let east = -100; east <= 0; east += 5) approach.push(point(east, -20));
  const loop = [];
  for (let index = 0; index <= 128; index++) {
    const angle = -Math.PI / 2 + index / 64 * Math.PI * 2;
    loop.push(point(Math.cos(angle) * 20, Math.sin(angle) * 20));
  }
  const model = createJourneyPlayback({ name: 'seam into a held loop', segments: [approach, loop] });
  const settings = journeyCameraSettings(model, model.totalDistanceM / 5, 90, 'follow');
  const seam = model.segments[0].endDistanceM;
  const terrain = {
    heightAt(longitude, latitude) {
      const east = (longitude - origin[0]) * 111320 * cosine;
      const north = (latitude - origin[1]) * 111320;
      return 500 + 17 * Math.sin(east / 8) + 11 * Math.cos(north / 7);
    },
    horizonAt: () => 0,
  };
  const rail = createJourneyCameraRail();
  const sample = distanceM => {
    const frame = getJourneyPlaybackFrame(model, distanceM, settings);
    return { frame, camera: rail.resolve(model, frame, optics, terrain, 0) };
  };
  const before = sample(seam - .25);
  const after = sample(seam + .25);
  const seamPitchStep = Math.abs(after.camera.pose.altitude - before.camera.pose.altitude);
  assert.ok(seamPitchStep < .3,
    `the loop entry continues smoothly from the approach pitch (${seamPitchStep.toFixed(3)}°)`);
  let prior = after;
  let holdOnsetStep = Number.POSITIVE_INFINITY;
  let holdStarted = false;
  for (let distanceM = seam + .5; distanceM <= seam + 80; distanceM += .25) {
    const current = sample(distanceM);
    if ((current.frame.cameraHoldWeight ?? 0) > 0) {
      holdOnsetStep = Math.abs(current.camera.pose.altitude - prior.camera.pose.altitude);
      holdStarted = true;
      break;
    }
    prior = current;
  }
  assert.ok(holdStarted && holdOnsetStep < .1,
    `the active loop fade does not cancel seam smoothing (${holdOnsetStep.toFixed(3)}°)`);
  const held = [seam + 80, seam + 120, seam + 180].map(sample);
  assert.ok(held.every(item => (item.frame.cameraHoldWeight ?? 0) > .99));
  assert.ok(held.every(item => Math.abs(item.camera.pose.altitude - held[0].camera.pose.altitude) < 1e-6),
    'after the seam transition, the held loop pitch remains fixed');
  assert.ok(held.every(item => item.camera.altitude >= terrain.heightAt(...item.camera.position) + 29 - 1e-8),
    'the loop eye retains actual local ground clearance');
});

test('texture refinements cannot move a stopped camera and previously unavailable heights can recover', () => {
  const rail=createJourneyCameraRail();
  const frame=getJourneyPlaybackFrame(route,110,{ turnRadiusM:30, viewMode:"follow" });
  const flat={heightAt:()=>800,horizonAt:()=>0};
  const ridge={heightAt:()=>800,horizonAt:()=>13};
  const empty=rail.resolve(route,frame,optics,{heightAt:()=>null},0);
  assert.equal(empty.altitude,null);
  const ready=rail.resolve(route,frame,optics,flat,1);
  assert.ok(ready.altitude>800);
  assert.notEqual(resolveJourneyCamera(frame,optics,flat).pose.altitude,resolveJourneyCamera(frame,optics,ridge).pose.altitude);
  assert.deepEqual(rail.resolve(route,frame,optics,ridge,2),ready);
});

test('60Hz playback, 24fps capture and direct scrubbing agree at equal station through a switchback', () => {
  const sample = hz => {
    const rail=createJourneyCameraRail(), result=[];
    for(let i=0; i<=hz*4; i++){
      const frame=frameAt(route.segments[0].endDistanceM*i/(hz*4));
      const camera=rail.resolve(route,frame,optics,valley,i);
      if(i%(hz/12)===0)result.push(camera);
    }
    return result;
  };
  const playback=sample(60), capture=sample(24);
  const same = (a,b) => {
    assert.ok(metresBetween(a.position,b.position)<.001);
    assert.ok(Math.abs(a.altitude-b.altitude)<.0001);
    assert.ok(Math.abs(a.pose.altitude-b.pose.altitude)<.0001);
  };
  for(let i=0;i<playback.length;i++)same(playback[i],capture[i]);
  const rail=createJourneyCameraRail();
  for(const i of [34,3,44,12]){
    const frame=frameAt(route.segments[0].endDistanceM*i/48);
    same(rail.resolve(route,frame,optics,valley,i),playback[i]);
  }
});

test('a disjoint segment starts on its own terrain even at the date line', () => {
  const rail=createJourneyCameraRail();
  const ground={heightAt:(_lng,lat)=>lat>40?2100:500,horizonAt:()=>0};
  rail.resolve(route,frameAt(20),optics,ground,0);
  const frame=frameAt(route.segments[0].endDistanceM+.0001);
  const camera=rail.resolve(route,frame,optics,ground,1);
  assert.equal(camera.subjectAltitude,2101);
  assert.ok(Math.abs(camera.altitude-2143)<.01);
  assert.ok(metresBetween(camera.position,frame.coordinates)<100);
  assert.ok(Math.abs(camera.position[0])>179.9);
});

test('gimbal keeps a recorded zigzag on the true route and suppresses camera and arrow jolts', () => {
  const journey = createJourneyPlayback({ name: 'GPS jitter', segments: [Array.from({length: 61}, (_, i) => ({
    coordinates: [103.58 + (i % 2 ? .00005 : -.00005), 30.88 + i * .000045],
    elevationM: 500, timeMs: i * 1000,
  }))] });
  const filtered = journeyCameraSettings(journey, 15);
  const direct = { turnRadiusM: filtered.turnRadiusM };
  const terrain = { heightAt: () => 500, horizonAt: () => 0 };
  const rails = [createJourneyCameraRail(), createJourneyCameraRail()];
  const views = [[], []];
  for (let i = 0; i <= 900; i++) {
    const station = i / 900 * journey.totalDistanceM;
    const frames = [direct, filtered].map(settings => getJourneyPlaybackFrame(journey, station, settings));
    assert.deepEqual(frames[1].coordinates, frames[0].coordinates);
    assert.equal(frames[1].timeMs, frames[0].timeMs);
    assert.equal(frames[1].headingDeg, frames[0].headingDeg);
    frames.forEach((frame, j) => {
      const camera = rails[j].resolve(journey, frame, optics, terrain, 0);
      views[j].push({ camera, arrow: frame.arrowHeadingDeg });
    });
  }
  const peakTurn = (list, angle) => Math.max(...list.slice(1).map((view, i) =>
    Math.abs(shortestTurn(angle(list[i]), angle(view)))));
  assert.ok(views.every(samples => samples.every(view => view.camera.pose.azimuth === 0)));
  assert.ok(peakTurn(views[1], view => view.arrow) < .2 * peakTurn(views[0], view => view.arrow));
});

test('gimbal stays on frame through a hairpin, at the dateline, and after backward seeking', () => {
  const settings = journeyCameraSettings(route, 15);
  const terrain = { heightAt: (_lng, lat) => lat > 40 ? 2100 : 500, horizonAt: () => 0 };
  const rail = createJourneyCameraRail();
  const lastStation = route.segments[0].endDistanceM;
  const sample = (distance, resolver = rail) => {
    const frame = getJourneyPlaybackFrame(route, distance, settings);
    return { frame, camera: resolver.resolve(route, frame, optics, terrain, 0) };
  };
  const reference = [];
  const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
  for (let i = 0; i <= 240; i++) {
    const { frame, camera } = sample(lastStation * i / 240);
    assert.equal(camera.pose.azimuth, 0);
    const eye = earthPosition(...camera.position, camera.altitude);
    const arrow = earthPosition(...frame.coordinates, camera.subjectAltitude + 2.5);
    const vector = arrow.map((value, j) => value - eye[j]);
    const forward = earthAxis(...camera.position, camera.pose.azimuth, camera.pose.altitude);
    const side = earthAxis(...camera.position, camera.pose.azimuth + 90, 0);
    assert.ok(dot(forward, vector) > 0);
    assert.ok(Math.abs(dot(side, vector) / dot(forward, vector)) < Math.tan(optics.horizontalFov * Math.PI / 360) * .90);
    if (i === 80 || i === 160) reference.push(camera);
  }
  const cut = sample(lastStation + .001);
  assert.equal(cut.frame.segmentIndex, 1);
  assert.equal(cut.camera.subjectAltitude, 2101);
  assert.ok(Math.abs(cut.frame.cameraTarget[0]) > 179.9);
  assert.deepEqual(sample(lastStation * 160 / 240).camera, reference[1]);
  assert.deepEqual(sample(lastStation * 80 / 240, createJourneyCameraRail()).camera, reference[0]);
});

test('the gimbal does not re-pitch for in-frame terrain changes but protects the bottom margin', () => {
  const eye = 543;
  const viewPitch = -13;
  const distance = 90;
  const fov = 65;
  for (const ground of [486, 500, 515])
    assert.equal(keepJourneySubjectInFrame(viewPitch, eye, ground, distance, fov, true), viewPitch);
  const deepValley = 410;
  const adjusted = keepJourneySubjectInFrame(viewPitch, eye, deepValley, distance, fov, true);
  const arrowAngle = Math.atan2(deepValley - eye, distance) - adjusted * Math.PI / 180;
  const y = (1 - Math.tan(arrowAngle) / Math.tan(fov * Math.PI / 360)) / 2;
  assert.ok(adjusted < viewPitch - 5);
  assert.ok(y < .866);
});

test('distance settings move the real camera at the same route time and keep the arrow in view', () => {
  const straight = createJourneyPlayback({
    name: 'straight',
    segments: [[{ coordinates: [104, 30], timeMs: 0 }, { coordinates: [104, 30.02], timeMs: 2000 }]],
  });
  const terrain = { heightAt: () => 500, horizonAt: () => 0 };
  const rail = createJourneyCameraRail();
  const station = straight.totalDistanceM / 2;
  const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
  for (const wanted of [55, 90, 200, 55]) {
    const frame = getJourneyPlaybackFrame(straight, station, journeyCameraSettings(straight, 30, wanted));
    const view = rail.resolve(straight, frame, optics, terrain, 0);
    assert.equal(frame.timeMs, 1000);
    assert.ok(Math.abs(metresBetween(frame.coordinates, view.position) - wanted) < .01);
    const eye = earthPosition(...view.position, view.altitude);
    const arrow = earthPosition(...frame.coordinates, view.subjectAltitude + 2.5);
    const vector = arrow.map((value, i) => value - eye[i]);
    const tilt = earthAxis(...view.position, view.pose.azimuth, view.pose.altitude);
    const up = earthAxis(...view.position, view.pose.azimuth, view.pose.altitude + 90);
    const ndc = dot(vector, up) / dot(vector, tilt) / Math.tan(optics.verticalFov * Math.PI / 360);
    assert.ok(ndc > -.73 && ndc < .40);
  }
  assert.equal(normalizeJourneyCameraDistance(NaN), 90);
  assert.equal(normalizeJourneyCameraDistance(42), 55);
  assert.equal(normalizeJourneyCameraDistance(151), 150);
  assert.equal(normalizeJourneyCameraDistance(400), 200);
});
