import assert from 'node:assert/strict';
import test from 'node:test';
import { deflateSync, inflateSync } from 'node:zlib';
import { guideLayers, legacyGuidePref, oldGuides } from '../modules/aiTrip/guideLayers.ts';
import { GUIDE_QR_PREFIX, makeGuideQr, readGuideQr } from '../modules/aiTrip/guideQr.ts';
import { loadGuides, saveGuide, saveGuideDraft, updateGuide } from '../modules/aiTrip/guides.ts';
import { defaultGuideRouteStyle } from '../modules/aiTrip/plan.ts';

const style = { color: '#987abc', width: 2.5 };
const makeLine = (id, options = {}) => ({
  id, name: id, createdAt: 1, source: 'manual', segments: [[[120, 30], [120.01, 30]]], ...options,
});
const makeDraft = lines => ({ title: '行程', body: '', mode: 'line', pending: [], preview: { pins: [], lines } });
const restyle = (guide, index, appearance) => ({
  ...guide,
  preview: {
    ...guide.preview,
    lines: guide.preview.lines.map((line, i) => i === index ? { ...line, style: { ...line.style, ...appearance } } : line),
  },
});

test('editing a saved guide keeps its appearance after a reload and another save', () => {
  const values = new Map();
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  const draft = makeDraft([makeLine('first'), makeLine('second')]);
  const guide = saveGuide(draft, storage);
  updateGuide(guide.id, current => restyle(current, 1, style), storage);
  const saved = loadGuides(storage, true);
  assert.equal(saved[0].preview.lines[0].style, undefined);
  assert.deepEqual(guideLayers(saved).preview.lines[1].style, style);
  const repeated = saveGuide(draft, storage);
  assert.equal(repeated.id, guide.id);
  assert.deepEqual(repeated.preview.lines[1].style, style);

  const revised = { color: '#321fed', width: 4.5 };
  const savedDraft = saveGuideDraft(restyle(draft, 1, revised), storage);
  assert.equal(savedDraft.id, guide.id);
  assert.deepEqual(loadGuides(storage)[0].preview.lines[1].style, revised);
});

test('legacy appearance stays scoped to the guide and works for a restored route', () => {
  const id = 'trip-1797790020111-xyz';
  const first = makeLine(id, { style: { color: '#123456', width: 3, opacity: 0.8 } });
  const hidden = makeLine(`${id}-1`, { hidden: true });
  const objects = { pins: [], lines: [first, hidden] };
  const changed = restyle(restyle(oldGuides(objects, {})[0], 0, style), 1, style);
  changed.preview.lines[1].hidden = false;
  const prefs = JSON.parse(JSON.stringify({ [id]: legacyGuidePref(changed, objects.lines) }));
  const [current] = oldGuides(objects, prefs);
  const layers = guideLayers([current], prefs);
  assert.deepEqual(current.preview.lines[0].style, { ...style, opacity: 0.8 });
  assert.deepEqual(layers.legacyLineStyles.get(id), style);
  assert.deepEqual(layers.shownLegacyLines[0].style, style);
  assert.equal(guideLayers([{ ...current, visible: false }], prefs).legacyLineStyles.size, 0);
  assert.deepEqual(first.style, { color: '#123456', width: 3, opacity: 0.8 });
  assert.equal(hidden.hidden, true);
});

test('guide QR round-trips each visible line appearance and still reads the old payload', () => {
  const guide = {
    ...makeDraft([
      makeLine('first', { style: { ...style, opacity: 0.4 } }),
      makeLine('hidden', { hidden: true, style: { color: '#00ff00', width: 1 } }),
      makeLine('last', { style: defaultGuideRouteStyle }),
    ]),
    id: 'guide-test', createdAt: 1, visible: true,
  };
  const { text } = makeGuideQr(guide);
  const { draft } = readGuideQr(text);
  assert.deepEqual(draft.preview.lines.map(line => line.style), [style, defaultGuideRouteStyle]);
  const payload = JSON.parse(inflateSync(Buffer.from(text.split(':').at(-1), 'base64url')));
  assert.ok(payload.l.every(line => line.length <= 4));
  function readPayload(value) {
    const raw = Buffer.from(JSON.stringify(value));
    return readGuideQr(`${GUIDE_QR_PREFIX}${raw.length.toString(36)}:${deflateSync(raw).toString('base64url')}`);
  }
  assert.throws(() => readPayload({ ...payload, c: [[style.color, 2.25], null] }), /无效/);
  delete payload.c;
  const legacy = readPayload(payload);
  assert.deepEqual(legacy.draft.preview.lines[0].style, defaultGuideRouteStyle);
  assert.equal(legacy.matchesGuide(restyle(guide, 0, { ...style, width: 5 })), true);
  assert.equal(legacy.matchesGuide({ ...guide, body: '另一份攻略' }), false);
});
