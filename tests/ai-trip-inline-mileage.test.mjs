import assert from 'node:assert/strict';
import test from 'node:test';
import { guideLineImageLegs } from '../modules/aiTrip/guideDistances.ts';
import { layoutGuideMileage } from '../modules/aiTrip/guideMileageLayout.ts';

const screen = (x, y) => ({ x, y });
const route = (...points) => ({ points, width: 8 });
const item = (routes, from, to, centre = screen(300, 300)) => ({
  routes, centre, width: 120, height: 36,
  ...(from !== undefined && { span: { partIndex: 0, from, to } }),
});

test('a westbound curved leg uses its local rendered tangent and stays upright', () => {
  const curve = route(screen(870, 450), screen(610, 450), screen(220, 250));
  const [label] = layoutGuideMileage([item([curve], 0, 2)], [], 1200, 1250);
  const expected = Math.atan2(200, 390);
  assert.ok(Math.abs(label.angle - expected) < 1e-9);
  const anchorX = label.x - Math.sin(label.angle) * 28;
  const anchorY = label.y + Math.cos(label.angle) * 28;
  assert.ok(Math.abs(anchorY - (250 + (anchorX - 220) * 200 / 390)) < 1e-9);
});

test('a station label can force the mileage to the other side of its leg', () => {
  const line = route(screen(100, 500), screen(1000, 500));
  const station = {
    ...screen(105, 400), bounds: { left: 60, top: 434, right: 1080, bottom: 491 },
    arrow: { start: screen(100, 434), end: screen(105, 410) },
  };
  const [label] = layoutGuideMileage([item([line], .4, .6)], [station], 1200, 1250);
  assert.equal(label.x, 550);
  assert.ok(label.bounds.top > 500);
});

test('overlapping short legs use available space without placing overlapping text', () => {
  const short = route(screen(590, 600), screen(605, 600));
  const legs = Array.from({ length: 6 }, () => item([short], 0, 1));
  const result = layoutGuideMileage(legs, [], 1200, 1250);
  assert.equal(result.length, 6);
  assert.equal(result.filter(Boolean).length, 2);
  assert.ok(result[0].bounds.bottom < result[1].bounds.top);
});

test('missing imported span uses its own rendered line near the stored midpoint', () => {
  const expected = route(screen(600, 200), screen(600, 900));
  const other = route(screen(100, 650), screen(900, 650));
  const [label] = layoutGuideMileage([item([expected, other], undefined, undefined, screen(615, 470))], [], 1200, 1250);
  assert.equal(label.angle, Math.PI / 2);
  assert.equal(label.y, 470);
  assert.equal(Math.abs(label.x - 600), 28);
});

test('image legs split the actual road at a station inside an edge and keep stored measurements', () => {
  const coordinates = [[102, 25], [102.02, 25], [102.02, 25.02]];
  const pins = [coordinates[0], [102.01, 25], coordinates[2]].map(coordinates => ({ coordinates }));
  const line = { segments: [coordinates] };
  const guide = { id: 'new-guide', mode: 'auto', preview: { pins, lines: [line] } };
  const [first, second] = guideLineImageLegs(guide, line);
  assert.equal(first.span.from, 0);
  assert.equal(first.span.to, second.span.from);
  assert.ok(Math.abs(first.span.to - .5) < 1e-8);
  assert.equal(second.span.to, 2);

  line.guideLegs = [{ coordinates: [102.01, 25.5], metres: 8452, straight: false }];
  const [imported] = guideLineImageLegs(guide, line);
  assert.equal(imported.metres, 8452);
  assert.equal(imported.span, undefined);
});
