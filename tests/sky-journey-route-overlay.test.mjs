import assert from 'node:assert/strict';
import test from 'node:test';
import { buildJourneyRouteOverlay, routeImageryFocus, routeSamples } from '../modules/sky/journeyRouteOverlay.ts';
import {
  getJourneyPlaybackFrame,
  createJourneyPlayback,
  journeyEdgeColorAt,
  plannedRouteSkyJourney,
  savedTrackSkyJourney,
} from '../modules/sky/journeyPlayback.ts';
import { earthAxis, earthPosition, mercator, planSatelliteTiles } from '../modules/sky/satelliteTerrainGeometry.ts';

const points = coords => coords.map(coordinates => ({ coordinates }));
const model = createJourneyPlayback({ name: 'separated geometry', segments: [
  points([[103.57,30.904],[103.5703,30.905],[103.5701,30.906]]),
  points([[104,31],[104.001,31.001]]),
] });
const frame = getJourneyPlaybackFrame(model, 110);
const view = {
  eye: earthPosition(103.5696,30.9034,940),
  right: earthAxis(103.5696,30.9034,90,0),
  up: earthAxis(103.5696,30.9034,0,72),
  forward: earthAxis(103.5696,30.9034,0,-18),
  tanX: .37, tanY: .61, near: .75, far: 190_000, width:390,height:780,
};

test('local route uses the exact current point and does not connect geometry across segments', () => {
  const samples=routeSamples({model,frame});
  assert.deepEqual(samples.find(sample=>sample.distance===frame.distanceM).coordinate,frame.coordinates);
  assert.ok(samples.every(({coordinate})=>coordinate[0]<103.571));
  assert.ok(samples.some(sample=>sample.distance<frame.distanceM));
  assert.ok(samples.some(sample=>sample.distance>frame.distanceM));
});

test('projected route contains both progress colors and an outlined arrow at the sampled subject', () => {
  const geometry=buildJourneyRouteOverlay({model,frame},view,()=>880,880);
  for(const group of Object.values(geometry)){
    assert.ok(group.length >= 18);
    assert.ok(group.every(Number.isFinite));
  }
  const missing=buildJourneyRouteOverlay({model,frame},view,()=>null,null);
  assert.ok(Object.values(missing).every(group=>group.length===0));
  const split=buildJourneyRouteOverlay({model,frame},view,(_lng,lat)=>lat<30.9048?null:880,880);
  assert.ok(split.casing.length<geometry.casing.length);
  assert.equal(split.arrow.length,geometry.arrow.length);
});

test('dense recorded tracks use a bounded sampling window', () => {
  const route = createJourneyPlayback({name:'dense',segments:[points(Array.from({length:7000},(_,i)=>[103.57,30.90+i/1e6]))]});
  const position = getJourneyPlaybackFrame(route,400);
  assert.ok(routeSamples({model:route,frame:position}).length<=192);
});

test('closer route imagery reaches z17 with the same fixed tile budget', () => {
  const tiles=planSatelliteTiles(103.569,30.904,17);
  assert.ok(tiles.some(tile=>tile.z===17));
  assert.ok(tiles.length<=39);
  assert.ok(planSatelliteTiles(103.569,30.904).every(tile=>tile.z<=16));
});

test('z17 refinement follows the arrow and 180 metres ahead on the Qingcheng example', () => {
  const coords = [[103.5690,30.9040],[103.56851,30.90415],[103.56804,30.90442],
    [103.56758,30.90476],[103.56719,30.90512],[103.56671,30.90541],[103.56628,30.90553]];
  const model = createJourneyPlayback({ name: 'Qingcheng example', segments: [points(coords)] });
  for (const fraction of [0,.23,.47,.65,.9,1]) {
    const frame = getJourneyPlaybackFrame(model, fraction * model.totalDistanceM);
    const route = { model, frame };
    const plan = planSatelliteTiles(...frame.cameraCoordinates, 17, routeImageryFocus(route));
    assert.ok(plan.length <= 39);
    for (const { coordinate: [lng,lat], distance } of routeSamples(route)) {
      if (distance < frame.distanceM || distance > frame.distanceM + 180) continue;
      assert.ok(plan.some(tile => {
        const [x,y] = mercator(lng,lat,tile.z);
        return tile.z === 17 && Math.floor(x) === tile.x && Math.floor(y) === tile.y;
      }));
    }
  }
});

test('3-color track simulation preserves all 3 exact colors, color boundaries under decimation, and past/future split', () => {
  // 240 vertices -> 239 edges spanning ~2.4 km so stride > 1 in the far window.
  const coords = Array.from({ length: 240 }, (_, i) => [103.57, 30.904 + i * 0.00009]);
  const edgeColors = [coords.slice(1).map((_, i) => (i < 60 ? '#E41A1C' : i < 150 ? null : '#4DAF4A'))];
  const track = {
    id: 'tri-color',
    name: '三色山脊线',
    createdAt: 1,
    segments: [coords],
    style: { color: '#377EB8', width: 3 },
    edgeColors,
  };
  const journey = savedTrackSkyJourney(track);
  assert.equal(journey.defaultColor, '#377eb8');
  assert.equal(journey.segments[0][0].edgeColor, '#e41a1c');
  assert.equal(journey.segments[0][60].edgeColor, '#377eb8');
  assert.equal(journey.segments[0][150].edgeColor, '#4daf4a');

  const model = createJourneyPlayback(journey);
  const seg = model.segments[0];
  const boundary1 = seg.points[60].distanceM;
  const boundary2 = seg.points[150].distanceM;
  assert.equal(journeyEdgeColorAt(seg, boundary1 - 0.1), '#e41a1c');
  assert.equal(journeyEdgeColorAt(seg, boundary1), '#377eb8');
  assert.equal(journeyEdgeColorAt(seg, boundary2 - 0.1), '#377eb8');
  assert.equal(journeyEdgeColorAt(seg, boundary2), '#4daf4a');
  assert.equal(journeyEdgeColorAt(seg, seg.endDistanceM), '#4daf4a');

  // Position playback inside the first (red) section so red has both past and future,
  // while blue and green are in the future (and far enough to exercise stride decimation).
  const activeFrame = getJourneyPlaybackFrame(model, boundary1 * 0.5);
  const samples = routeSamples({ model, frame: activeFrame });
  assert.ok(samples.some(s => Math.abs(s.distance - boundary1) < 1e-6), 'first color boundary vertex is preserved');
  assert.ok(samples.some(s => Math.abs(s.distance - boundary2) < 1e-6), 'second color boundary vertex is preserved');

  const wideView = {
    eye: earthPosition(103.57, 30.903, 2500),
    right: earthAxis(103.57, 30.903, 90, 0),
    up: earthAxis(103.57, 30.903, 0, 72),
    forward: earthAxis(103.57, 30.903, 0, -18),
    tanX: .5, tanY: .8, near: .75, far: 190_000, width: 390, height: 780,
  };
  const geometry = buildJourneyRouteOverlay({ model, frame: activeFrame }, wideView, () => 880, 880);
  assert.deepEqual(geometry.colorRuns.map(r => r.color), ['#e41a1c', '#377eb8', '#4daf4a']);
  const [red, blue, green] = geometry.colorRuns;
  assert.ok(red.past.length > 0 && red.future.length > 0);
  assert.equal(blue.past.length, 0);
  assert.ok(blue.future.length > 0);
  assert.equal(green.past.length, 0);
  assert.ok(green.future.length > 0);
  assert.equal(
    red.past.length + blue.past.length + green.past.length,
    geometry.past.length,
  );
  assert.equal(
    red.future.length + blue.future.length + green.future.length,
    geometry.future.length,
  );
  for (const group of Object.values(geometry)) {
    assert.ok(group.every(Number.isFinite));
  }

  // Single-color track uses style.color, and plain planned route leaves colorRuns empty.
  const solidModel = createJourneyPlayback(savedTrackSkyJourney({
    id: 'solid', name: '单色', createdAt: 1,
    segments: [[[103.57, 30.904], [103.5703, 30.905], [103.5701, 30.906]]],
    style: { color: '#20B97C', width: 2 },
  }));
  const solidOverlay = buildJourneyRouteOverlay(
    { model: solidModel, frame: getJourneyPlaybackFrame(solidModel, 100) },
    view,
    () => 880,
    880,
  );
  assert.deepEqual(solidOverlay.colorRuns.map(r => r.color), ['#20b97c']);

  const plainPlan = createJourneyPlayback(plannedRouteSkyJourney({
    mode: 'pedestrian', coordinates: [[103.57, 30.904], [103.5703, 30.905]],
    distance: 110, duration: 60, steps: [], snapped: [], createdAt: 1,
  }, 'plain'));
  const plainOverlay = buildJourneyRouteOverlay(
    { model: plainPlan, frame: getJourneyPlaybackFrame(plainPlan, 50) },
    view,
    () => 880,
    880,
  );
  assert.equal(plainOverlay.colorRuns.length, 0);

  const styledPlan = createJourneyPlayback(plannedRouteSkyJourney({
    mode: 'pedestrian', coordinates: [[103.57, 30.904], [103.5703, 30.905]],
    distance: 110, duration: 60, steps: [], snapped: [], createdAt: 1,
    style: { color: '#984EA3', width: 2 },
  }, 'styled'));
  const styledOverlay = buildJourneyRouteOverlay(
    { model: styledPlan, frame: getJourneyPlaybackFrame(styledPlan, 50) },
    view,
    () => 880,
    880,
  );
  assert.deepEqual(styledOverlay.colorRuns.map(r => r.color), ['#984ea3']);
});

test('volumetric 3D arrow exposes all faceted glow layers and exhibits 3D perspective foreshortening', () => {
  const geometry = buildJourneyRouteOverlay({ model, frame }, view, () => 880, 880);
  const arrowLayers = [
    geometry.outline,
    geometry.arrowGlowMid,
    geometry.arrowBaseFacet,
    geometry.arrowLeftFacet,
    geometry.arrow,
    geometry.arrowCoreHighlight,
  ];
  for (const layer of arrowLayers) {
    assert.ok(Array.isArray(layer) && layer.length >= 18 && layer.length % 9 === 0);
    assert.ok(layer.every(Number.isFinite));
  }

  const missing = buildJourneyRouteOverlay({ model, frame }, view, () => null, null);
  for (const key of ['outline', 'arrowGlowMid', 'arrowBaseFacet', 'arrowLeftFacet', 'arrow', 'arrowCoreHighlight']) {
    assert.equal(missing[key].length, 0);
  }

  const [lng, lat] = frame.coordinates;
  const target = earthPosition(lng, lat, 880);
  const makeView = (pitchDeg, distM) => {
    const toEye = earthAxis(lng, lat, 180, pitchDeg);
    return {
      eye: [target[0] + toEye[0] * distM, target[1] + toEye[1] * distM, target[2] + toEye[2] * distM],
      right: earthAxis(lng, lat, 90, 0),
      up: earthAxis(lng, lat, 0, 90 - pitchDeg),
      forward: earthAxis(lng, lat, 0, -pitchDeg),
      tanX: 0.5,
      tanY: 0.5,
      near: 0.75,
      far: 190_000,
      width: 390,
      height: 390,
    };
  };
  const ndcSpan = (coords) => {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < coords.length; i += 3) {
      minX = Math.min(minX, coords[i]);
      maxX = Math.max(maxX, coords[i]);
      minY = Math.min(minY, coords[i + 1]);
      maxY = Math.max(maxY, coords[i + 1]);
    }
    return { spanX: maxX - minX, spanY: maxY - minY };
  };

  // Camera pitch foreshortening: shallow pitch compresses the along-track footprint vs top-down.
  const shallow = buildJourneyRouteOverlay({ model, frame }, makeView(14, 2200), () => 880, 880);
  const steep = buildJourneyRouteOverlay({ model, frame }, makeView(80, 2200), () => 880, 880);
  const shallowGlow = ndcSpan(shallow.outline);
  const steepGlow = ndcSpan(steep.outline);
  assert.ok(shallowGlow.spanY / shallowGlow.spanX < (steepGlow.spanY / steepGlow.spanX) * 0.55);

  // Camera distance perspective scaling beyond the adaptive clamp threshold.
  const nearFar = buildJourneyRouteOverlay({ model, frame }, makeView(45, 2000), () => 880, 880);
  const farAway = buildJourneyRouteOverlay({ model, frame }, makeView(45, 4000), () => 880, 880);
  const nearSpan = ndcSpan(nearFar.outline);
  const farSpan = ndcSpan(farAway.outline);
  assert.ok(farSpan.spanX < nearSpan.spanX * 0.65);
  assert.ok(farSpan.spanY < nearSpan.spanY * 0.65);
});
