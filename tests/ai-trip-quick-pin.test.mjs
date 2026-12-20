import test from 'node:test';
import assert from 'node:assert/strict';
import { newAnnotation } from '../modules/annotations/data.ts';
import { changeGuidePin } from '../modules/aiTrip/guidePinChange.ts';
import { loadGuides, saveGuide, updateGuide } from '../modules/aiTrip/guides.ts';

test('quick guide pin rename and removal preserve other saved data', () => {
  const values = new Map();
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  const pin = { ...newAnnotation('pin', [102.69, 25.05], null, 'pin-a'), name: '翠湖公园' };
  const otherPin = { ...newAnnotation('pin', [102.70, 25.06], null, 'pin-b'), name: '东门' };
  const lines = [{ id: 'line', name: '示意线', segments: [[[102.69, 25.05], [102.70, 25.06]]] }];
  const ordinaryKey = 'guanyun.annotations.v1';
  storage.setItem(ordinaryKey, JSON.stringify([pin]));
  const guide = saveGuide({ title: '昆明', mode: 'line', body: '路线', pending: [], preview: { pins: [pin, otherPin], lines } }, storage);
  const otherGuide = saveGuide({ title: '另一篇攻略', mode: 'line', body: '行程', pending: [], preview: { pins: [pin], lines } }, storage);

  const [base, savedOtherPin] = guide.preview.pins;
  const renamed = { ...base, name: '翠湖' };
  updateGuide(guide.id, current => changeGuidePin(current, base, renamed), storage);
  const read = id => loadGuides(storage).find(item => item.id === id);
  assert.deepEqual(read(guide.id).preview.pins, [renamed, savedOtherPin]);
  assert.throws(() => updateGuide(guide.id, current => changeGuidePin(current, base, null), storage), /攻略标记已更改/);
  assert.throws(() => updateGuide(guide.id, current => changeGuidePin(current, renamed, savedOtherPin), storage), /攻略标记编号不匹配/);
  assert.deepEqual(read(guide.id).preview.pins, [renamed, savedOtherPin]);

  updateGuide(guide.id, current => changeGuidePin(current, renamed, null), storage);
  assert.throws(() => changeGuidePin(read(guide.id), renamed, null), /攻略标记已更改/);
  assert.deepEqual(read(guide.id).preview, { pins: [savedOtherPin], lines: guide.preview.lines });
  assert.equal(read(guide.id).body, guide.body);
  assert.deepEqual(read(otherGuide.id), otherGuide);
  assert.deepEqual(JSON.parse(storage.getItem(ordinaryKey)), [pin]);
});
