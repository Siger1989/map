import assert from 'node:assert/strict';
import test from 'node:test';
import { teamColors, teamFixClock, teamMapIndicator } from '../modules/social/teamMapLayout.ts';

const viewport = { width: 360, height: 780 };
const bounds = { left: 30, top: 112, right: 292, bottom: 656 };
const camera = { center: [179, 0], bearing: 0 };

test('teammates use distinguishable frame colors independent of roster order', () => {
  const names = ['C', 'A', 'B'];
  const palette = teamColors(names);
  assert.deepEqual(palette, teamColors([...names].reverse()));
  assert.equal(new Set(palette.values()).size, names.length);
});

test('on-screen teammates use the map pin and off-screen ones use a clamped badge', () => {
  assert.equal(teamMapIndicator(viewport, bounds, { x: 10, y: 45 }, camera, [179, 1]), null);
  const badge = teamMapIndicator(viewport, bounds, { x: 500, y: 385 }, camera, [179, 1]);
  assert.equal(badge.x, bounds.right);
  assert.ok(Math.abs(badge.degrees) < 1);
});

test('an unavailable projection falls back to bearing across the date line and follows map rotation', () => {
  assert.equal(teamMapIndicator(viewport, bounds, null, camera, [-179, 0]).x, bounds.right);
  const badge = teamMapIndicator(viewport, bounds, null, { ...camera, bearing: 90 }, [-179, 0]);
  assert.ok(Math.abs(badge.y - bounds.top) < 0.001);
});

test('a stopped update keeps its original GPS sample time and labels the position as last known', () => {
  const fix = new Date(2026, 11, 1, 10, 24, 8).getTime();
  assert.deepEqual(teamFixClock(fix, fix + 90_000), { last: false, text: '10:24:08' });
  assert.deepEqual(teamFixClock(fix, fix + 90_001), { last: true, text: '最后 10:24:08' });
  assert.match(teamFixClock(fix, new Date(2026, 11, 2, 12).getTime()).text, /^最后 .+ 10:24:08$/);
});
