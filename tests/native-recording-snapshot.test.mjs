import test from 'node:test';
import assert from 'node:assert/strict';
import { nativeQualityNote, nativeRecordingSnapshot } from '../modules/outdoor/nativeRecordingSnapshot.ts';
import { emptyRecording } from '../modules/outdoor/recording.ts';

test('native accuracy notices arrive as quality text and never become a recording error', () => {
  const raw = JSON.stringify({ ...emptyRecording(), id: 'q', phase: 'recording', segments: [[]], error: '', quality: '当前估计误差 42 米，超过设置的 30 米；该点未记录，等待更好信号' });
  assert.match(nativeQualityNote(raw), /42 米/);
  assert.equal(nativeRecordingSnapshot()(raw).error, '');
  assert.equal(nativeQualityNote(JSON.stringify({ ...emptyRecording(), quality: '' })), '');
  assert.equal(nativeQualityNote(JSON.stringify(emptyRecording())), '');
});

test('unchanged native polls preserve record and geometry identity in every phase', () => {
  const read = nativeRecordingSnapshot();
  for (const phase of ['idle', 'recording', 'paused', 'finished']) {
    const raw = JSON.stringify({ ...emptyRecording(), phase });
    const first = read(raw);
    for (let i = 0; i < 40; i++) {
      assert.equal(read(raw), first);
      assert.equal(read(raw).segments, first.segments);
    }
  }
});

test('new fixes, recording commands and quality errors still update immediately', () => {
  const read = nativeRecordingSnapshot();
  const record = { ...emptyRecording(), id: 'trip', phase: 'recording' };
  let previous = read(JSON.stringify(record));
  for (const patch of [
    {
      segments: [
        [
          {
            coordinates: [103, 30],
            time: 1800000000000,
            accuracy: 5,
            altitude: 1000,
          },
        ],
      ],
    },
    { error: '等待更精确定位' },
    { phase: 'paused' },
    { phase: 'finished' },
    emptyRecording(),
  ]) {
    Object.assign(record, patch);
    const next = read(JSON.stringify(record));
    assert.notEqual(next, previous);
    assert.deepEqual(next, record);
    previous = next;
  }
});

test('failed native payloads do not poison cache and a recovered poll clears transient error', () => {
  const read = nativeRecordingSnapshot();
  const raw = JSON.stringify(emptyRecording());
  const good = read(raw);
  assert.throws(() => read('{broken'));
  assert.throws(() => read('{broken'));
  const displayedError = { ...good, error: '原生记录暂时无法读取' };
  const recovered = read(raw);
  assert.equal(recovered, good);
  assert.notEqual(recovered, displayedError);
  assert.equal(recovered.error, '');
});

test('a course correction on an otherwise unchanged sample reaches the recording arrow', () => {
  const read = nativeRecordingSnapshot();
  const sample = { coordinates: [103, 30], time: 1800000000000, accuracy: 4, altitude: null, source: 'gps', speed: 6, heading: 0, headingAccuracy: 8 };
  const snapshot = fix => read(JSON.stringify({ ...emptyRecording(), phase: 'recording', segments: [[fix]] }));
  const original = snapshot(sample);
  for (const change of [{ heading: 90 }, { speed: 2 }, { headingAccuracy: 30 }, { source: 'network' }]) {
    const updated = snapshot({ ...sample, ...change });
    assert.deepEqual(updated.segments[0][0], { ...sample, ...change });
    assert.notEqual(updated.segments, original.segments);
    assert.deepEqual(snapshot(sample).segments[0][0], sample);
  }
});
