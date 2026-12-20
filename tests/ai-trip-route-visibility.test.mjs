import assert from 'node:assert/strict';
import test from 'node:test';
import { guideDistances } from '../modules/aiTrip/guideDistances.ts';
import { guideLayers, legacyGuidePref, oldGuides } from '../modules/aiTrip/guideLayers.ts';
import { loadGuides, saveGuide, updateGuide } from '../modules/aiTrip/guides.ts';

const pin = id => ({ id, name: '站点', coordinates: [120, 30], note: '', visible: true, createdAt: 1 });
const line = (id, hidden) => ({
  id, name: '攻略示意线', hidden, segments: [[[120, 30], [120.01, 30]]], createdAt: 1,
});
const toggleRoute = id => guide => ({
  ...guide,
  preview: {
    ...guide.preview,
    lines: guide.preview.lines.map(item => item.id === id ? { ...item, hidden: !item.hidden } : item),
  },
});

test('saved guide route visibility survives reload and whole-guide toggles', () => {
  const values = new Map();
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  const draft = {
    title: '行程', body: '', mode: 'line', pending: [],
    preview: { pins: [pin('draft-pin')], lines: [line('first'), line('second')] },
  };
  const guide = saveGuide(draft, storage);
  const [first, second] = guide.preview.lines;
  updateGuide(guide.id, toggleRoute(first.id), storage);
  updateGuide(guide.id, next => ({ ...next, visible: false }), storage);
  let current = loadGuides(storage, true)[0];
  assert.equal(guideLayers([current]).preview.lines.length, 0);
  assert.deepEqual(guideDistances(current), []);

  updateGuide(guide.id, next => ({ ...next, visible: true }), storage);
  current = loadGuides(storage, true)[0];
  const layers = guideLayers([current]);
  assert.deepEqual(layers.preview.pins, guide.preview.pins);
  assert.deepEqual(layers.preview.lines.map(item => item.id), [second.id]);
  assert.deepEqual(guideDistances(current).map(label => label.id), [`${guide.id}:${second.id}:0:0`]);
  assert.equal(layers.owners.has(first.id), false);
  assert.equal(saveGuide(draft, storage).id, guide.id);

  updateGuide(guide.id, toggleRoute(first.id), storage);
  current = loadGuides(storage, true)[0];
  assert.equal(guideLayers([current]).preview.lines.length, 2);
  assert.equal(guideDistances(current).length, 2);
});

test('legacy guide visibility keeps source tracks and existing pin preferences intact', () => {
  const id = 'trip-1797790020111-xyz';
  const [first, second, originalHidden, regular] = [
    line(id), line(`${id}-1`), line(`${id}-2`, true), line('ordinary-track'),
  ];
  const [shownPin, hiddenPin] = [pin(`${id}-0`), pin(`${id}-1`)];
  const objects = { pins: [shownPin, hiddenPin], lines: [first, second, originalHidden, regular] };
  const original = JSON.stringify(objects);
  let prefs = { [id]: { hidden: [hiddenPin.id] } };
  const reload = () => oldGuides(objects, prefs)[0];
  const save = guide => {
    prefs = JSON.parse(JSON.stringify({ [id]: legacyGuidePref(guide, objects.lines) }));
  };

  assert.equal(reload().preview.lines[2].hidden, true);
  save(toggleRoute(first.id)(reload()));
  save(toggleRoute(originalHidden.id)(reload()));
  save({ ...reload(), visible: false });
  assert.deepEqual(guideDistances(reload()), []);
  save({ ...reload(), visible: true });

  const current = reload();
  const layers = guideLayers([current], prefs);
  assert.deepEqual(current.preview.pins.map(item => item.visible), [true, false]);
  assert.deepEqual([...layers.hidden], [hiddenPin.id, first.id]);
  assert.deepEqual(layers.shownLegacyLines.map(item => item.id), [originalHidden.id]);
  assert.deepEqual(guideDistances(current).map(label => label.id), [
    `${id}:${second.id}:0:0`, `${id}:${originalHidden.id}:0:0`,
  ]);
  assert.equal(layers.owners.has(regular.id), false);
  assert.equal(JSON.stringify(objects), original);

  save(toggleRoute(originalHidden.id)(reload()));
  assert.equal(reload().preview.lines[2].hidden, true);
  assert.deepEqual(guideLayers([reload()], prefs).shownLegacyLines, []);
});
