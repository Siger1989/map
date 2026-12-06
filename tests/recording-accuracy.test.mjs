import test from 'node:test';
import assert from 'node:assert/strict';
import {
  appendFix,
  emptyRecording,
  resumeRecording,
  readRecording,
} from '../modules/outdoor/recording.ts';
import {
  readRecordingAccuracy,
  validRecordingAccuracy,
  recordingAccuracyMessage,
} from '../modules/outdoor/recordingPreferences.ts';
import { recordingPosition } from '../modules/position/follow.ts';

const initial = () =>
  resumeRecording({
    ...emptyRecording(),
    id: 'precision-test',
    startedAt: 100000,
  });
const fix = (time, accuracy, x = 104.066) => ({
  time,
  coordinates: [x, 30.659],
  accuracy,
  altitude: null,
});
test('recording default accepts ordinary outdoor GPS error but still rejects coarse network fixes', () => {
  const record = initial();
  assert.equal(appendFix(record, fix(100000, 31), 100000), record);
  assert.equal(
    appendFix(record, fix(100000, 30), 100000).segments[0].length,
    1,
  );
  assert.equal(appendFix(record, fix(100000, 11), 100000, 10), record);
  assert.equal(
    appendFix(record, fix(100000, 10), 100000, 10).segments[0].length,
    1,
  );
  assert.equal(
    appendFix(record, fix(100000, 60), 100000, 80).segments[0].length,
    1,
  );
  assert.equal(recordingPosition(record), null);
});
test('changing threshold affects only future points and never invalidates legacy samples', () => {
  const prior = appendFix(initial(), fix(100000, 70), 100000, 80);
  assert.deepEqual(readRecording(JSON.stringify(prior)), prior);
  assert.equal(appendFix(prior, fix(110000, 30, 104.0662), 110000, 10), prior);
  const next = appendFix(prior, fix(120000, 9, 104.0663), 120000, 10);
  assert.equal(next.segments[0].length, 2);
  assert.equal(next.segments[0][0].accuracy, 70);
  assert.equal(recordingPosition(next).accuracy, 9);
  assert.equal(appendFix(next, fix(130000, 8, 105), 130000, 10), next);
  assert.equal(appendFix(next, fix(130000, 8), 260000, 10), next);
  assert.equal(appendFix(next, fix(130000, 8), 250000, 10).segments[0].length, 3);
});
test('appendFix enforces 120s freshness, future guard, and accuracy-scaled stationary jitter threshold', () => {
  const base = appendFix(initial(), fix(100000, 5, 104.066), 100000);
  // Future fix (> now + 5000) is rejected.
  assert.equal(appendFix(base, fix(116000, 5, 104.0663), 110000), base);
  // Age 120s is accepted; 120.001s is rejected.
  assert.equal(appendFix(base, fix(110000, 5, 104.0663), 230001), base);
  assert.equal(appendFix(base, fix(110000, 5, 104.0663), 230000).segments[0].length, 2);

  // Jitter threshold: max(distanceMetres=5, min(15, ceil(accuracy * 0.5))).
  // With accuracy=26, jitter threshold = 13m; 10m movement at 10s (< stationarySeconds=30) is rejected.
  const policy = {
    mode: 'standard',
    intervalSeconds: 4,
    distanceMetres: 5,
    stationarySeconds: 30,
    adaptive: false,
    distanceOnly: false,
    recordOnNavigation: false,
  };
  // ~9.6m east at lat 30.659 (0.0001 deg lon ~ 9.6m < 13m)
  assert.equal(appendFix(base, fix(110000, 26, 104.0661), 110000, 30, policy), base);
  // Same 9.6m movement after stationarySeconds (30s) is accepted.
  assert.equal(appendFix(base, fix(130000, 26, 104.0661), 130000, 30, policy).segments[0].length, 2);
  // Capped at 15m even for accuracy=80; ~19m movement (0.0002 deg lon ~ 19.2m) is accepted at 10s.
  assert.equal(appendFix(base, fix(110000, 80, 104.0662), 110000, 80, policy).segments[0].length, 2);
});
test('precision preferences validate strict integers without accepting invalid stored values', () => {
  for (const value of [5, 10, 20, 50, 80])
    assert.ok(validRecordingAccuracy(value));
  for (const value of [null, '', '10', 0, 4, 81, 10.5, Infinity, NaN]) {
    assert.equal(validRecordingAccuracy(value), false);
    assert.equal(readRecordingAccuracy(value), 30);
  }
  assert.match(recordingAccuracyMessage(30.1, 10), /31 米.*10 米.*未记录/);
  assert.equal(recordingAccuracyMessage(10, 10), '');
});
