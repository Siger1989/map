import assert from 'node:assert/strict';
import test from 'node:test';
import { guideMileage, visibleGuideDistances, guideDistances, guideLineLegs } from '../modules/aiTrip/guideDistances.ts';
import { oldGuides } from '../modules/aiTrip/guideLayers.ts';
import { previewOf } from '../modules/aiTrip/plan.ts';
import { connectRoadAccess } from '../modules/navigation/roadAccess.ts';
import { metresBetween } from '../modules/navigation/types.ts';

const a = [102, 25];
const b = [102.02, 25];
const c = [102.02, 25.01];
const d = [102.03, 25.01];

function draft(mode, stops, coordinates) {
  const rows = stops.map((point, index) => ({
    name: `地点 ${index + 1}`,
    city: '',
    note: '',
    options: point ? [{ name: `地点 ${index + 1}`, coordinates: point }] : [],
    selected: 0,
  }));
  return { id: 'guide-preview', visible: true, mode, preview: previewOf(rows, mode, { coordinates }) };
}

test('road labels follow bends and the half-distance of each actual stop pair', () => {
  const turn = [102, 25.03];
  const between = [102.01, 25.015];
  const guide = draft('bicycle', [a, b, d], [a, a, turn, between, b, c, d]);
  const firstLeg = metresBetween(a, turn) + metresBetween(turn, between) + metresBetween(between, b);
  const secondLeg = metresBetween(b, c) + metresBetween(c, d);
  const labels = guideDistances(guide);
  const legs = guideLineLegs(guide, guide.preview.lines[0]);
  assert.deepEqual(legs.map(leg => leg.straight), [false, false]);
  assert.ok(Math.abs(legs[0].metres - firstLeg) < 0.01);
  assert.ok(Math.abs(legs[1].metres - secondLeg) < 0.01);
  assert.deepEqual(labels.map(label => label.text), [guideMileage(firstLeg), guideMileage(secondLeg)]);
  const offset = firstLeg / 2 - metresBetween(a, turn);
  assert.ok(Math.abs(metresBetween(turn, labels[0].coordinates) - offset) < 1);
  assert.ok(labels[0].coordinates[1] > 25.015);
  assert.ok(Math.abs(labels[1].coordinates[0] - b[0]) < 1e-8);
  assert.ok(Math.abs(metresBetween(b, labels[1].coordinates) - secondLeg / 2) < 1);
});

test('QR legs use original metres and midpoint even when the shared path is shorter', () => {
  const guide = draft('auto', [a, b], [a, b]);
  const line = guide.preview.lines[0];
  const original = { coordinates: [102.01, 25.03], metres: 8400, straight: false };
  line.guideLegs = [original];
  assert.deepEqual(guideLineLegs(guide, line), [original]);
  assert.equal(guideDistances(guide)[0].text, guideMileage(original.metres));
  assert.deepEqual(guideDistances(guide)[0].coordinates, original.coordinates);
  line.hidden = true;
  guide.visible = false;
  assert.deepEqual(guideLineLegs(guide, line), [original]);
  assert.deepEqual(guideDistances(guide), []);
  line.guideLegs = [{ ...original, metres: -1 }];
  assert.ok(Math.abs(guideLineLegs(guide, line)[0].metres - metresBetween(a, b)) < 0.01);
});

test('hiding a station preserves all labels; hiding its route or guide removes them', () => {
  const guide = draft('auto', [a, b, d], [a, b, c, d]);
  const before = guideDistances(guide);
  assert.equal(before.length, 2);
  guide.preview.pins[1].visible = false;
  assert.deepEqual(guideDistances(guide), before);
  assert.deepEqual(guideDistances({ ...guide, visible: false }), []);
  guide.preview.lines[0].hidden = true;
  assert.deepEqual(guideDistances(guide), []);
});

test('schematic labels state direct distance and leave unconfirmed stop gaps open', () => {
  const guide = draft('line', [a, a, b, null, c, d]);
  const labels = guideDistances(guide);
  assert.deepEqual(labels.map(label => label.text), [
    `直线 ${guideMileage(metresBetween(a, b))}`,
    `直线 ${guideMileage(metresBetween(c, d))}`,
  ]);
  assert.equal(new Set(labels.map(label => label.id)).size, 2);
  assert.ok(Math.abs(labels[0].coordinates[0] - 102.01) < 1e-8);
  assert.ok(Math.abs(labels[1].coordinates[0] - 102.025) < 1e-8);
  assert.deepEqual(guideDistances(draft('line', [a, a, null, b])), []);
  assert.deepEqual(guideDistances(draft('pins', [a, b, c])), []);
  assert.deepEqual(guideDistances(draft('area', [a, b, c])), []);
});

test('legacy road uses line endpoints when reused pins were saved in another transaction', () => {
  const id = 'trip-1797790020111-xyz';
  const { preview } = draft('pedestrian', [a, c, d], [a, b, c, d]);
  preview.lines[0].id = id;
  preview.pins[1].id = `${id}-1`;
  const [guide] = oldGuides(preview, {});
  assert.equal(guide.preview.pins.length, 1);
  assert.equal(guide.mode, 'pedestrian');
  assert.deepEqual(guideDistances(guide).map(label => label.text), [
    guideMileage(metresBetween(a, b) + metresBetween(b, c)),
    guideMileage(metresBetween(c, d)),
  ]);
  const [withoutPins] = oldGuides({ ...preview, pins: [] }, {});
  assert.deepEqual(guideDistances(withoutPins).map(label => label.text), [
    guideMileage(metresBetween(a, b) + metresBetween(b, c) + metresBetween(c, d)),
  ]);
});

test('legacy ride and drive modes come from the saved route rather than a renamed guide title', () => {
  const id = 'trip-1797790020111-xyz';
  for (const mode of ['bicycle', 'auto']) {
    const { preview } = draft(mode, [a, b], [a, b]);
    preview.lines[0].id = id;
    const [guide] = oldGuides(preview, { [id]: { title: '我的路线' } });
    assert.equal(guide.mode, mode);
    assert.equal(guide.title, '我的路线');
  }
});

test('legacy schematic uses its stored stop vertices even when no pins were saved in that transaction', () => {
  const { preview } = draft('line', [a, b, c]);
  preview.lines[0].id = 'trip-1797790020111-xyz';
  const [guide] = oldGuides({ ...preview, pins: [] }, {});
  assert.deepEqual(guideDistances(guide).map(label => label.text), [
    `直线 ${guideMileage(metresBetween(a, b))}`,
    `直线 ${guideMileage(metresBetween(b, c))}`,
  ]);
});

test('overlapping road legs use the appropriate visit in stop order', () => {
  const direct = metresBetween(a, b);
  const repeated = metresBetween(b, c) * 2;
  const labels = guideDistances(draft('bicycle', [a, b, b, a], [a, b, c, b, b, a]));
  assert.deepEqual(labels.map(label => label.text), [guideMileage(direct), guideMileage(repeated), guideMileage(direct)]);
  assert.equal(new Set(labels.map(label => label.id)).size, 3);
  assert.ok(metresBetween(labels[1].coordinates, c) < 0.01);
  assert.ok(metresBetween(labels[0].coordinates, labels[2].coordinates) < 0.01);
  const noRepeat = guideDistances(draft('bicycle', [a, a, b, b, d], [a, a, b, c, d]));
  assert.equal(noRepeat.length, 2);
});

test('road projection also handles a station lying inside a stored edge', () => {
  const midway = [102.01, 25];
  const labels = guideDistances(draft('bicycle', [a, midway, b], [a, b]));
  assert.deepEqual(labels.map(label => label.text), [guideMileage(metresBetween(a, midway)), guideMileage(metresBetween(midway, b))]);
});

test('a route near an edited legacy pin finds both passes; a pin well off the route is ignored', () => {
  const id = 'trip-1797790020111-xyz';
  const middle = [102.01, 25.00006];
  const far = [102.015, 25.0005];
  const { preview } = draft('bicycle', [a, middle, far, b, middle, a], [a, b, a]);
  preview.pins.forEach((pin, index) => { pin.id = `${id}-${index}`; });
  preview.lines[0].id = id;
  const [guide] = oldGuides(preview, {});
  const half = guideMileage(metresBetween(a, b) / 2);
  assert.deepEqual(guideDistances(guide).map(label => label.text), [half, half, half, half]);
});

test('provider road access keeps a selected off-road station on the drawn route', () => {
  const stop = [b[0], b[1] - 0.005];
  const stops = [a, stop, c].map((coordinates, index) => ({ coordinates, name: `地点 ${index + 1}` }));
  const route = connectRoadAccess({
    mode: 'bicycle', coordinates: [a, b, c], snapped: [a, b, c], roadLegs: [[a, b], [b, c]],
    distance: 0, duration: 0, steps: [], createdAt: 0,
  }, stops);
  assert.ok(metresBetween(b, stop) > 500);
  assert.deepEqual(route.coordinates, [a, b, stop, b, c]);
  assert.deepEqual(guideDistances(draft('bicycle', [a, stop, c], route.coordinates)).map(label => label.text), [
    guideMileage(metresBetween(a, b) + metresBetween(b, stop)),
    guideMileage(metresBetween(stop, b) + metresBetween(b, c)),
  ]);
});

test('guide badges retain metre precision and deduplicate only between guides', () => {
  assert.equal(guideMileage(1243.9),'1.244 公里');
  assert.equal(guideMileage(362.6),'363 米');
  const original = draft('line', [a,b,a]);
  const copy = { ...original, id: 'guide-scanned' };
  assert.equal(visibleGuideDistances([original,copy]).length,2);
  assert.deepEqual(visibleGuideDistances([{ ...original, visible:false },copy]),guideDistances(copy));
});
