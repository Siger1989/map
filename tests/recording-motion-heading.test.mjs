import test from 'node:test';
import assert from 'node:assert/strict';
import { recordingPosition } from '../modules/position/follow.ts';
import { MotionHeading, reliableGpsCourse } from '../modules/position/motionHeading.ts';

const start = 1800000000000;
const point = (x, y, ms, metadata = {}) => ({
  coordinates: [x, y],
  time: start + ms,
  accuracy: 4,
  altitude: null,
  ...metadata,
});
const position = (...points) => recordingPosition({segments:[points]});

test('recording positions expose supported GPS metadata and ignore invalid or legacy values', () => {
  const fix = position(point(0, 0, 0, {source:'gps', heading:90, speed:4, headingAccuracy:8}));
  assert.deepEqual(fix, {
    coordinates:[0, 0], timestamp:start, accuracy:4, source:'gps', heading:90, speed:4, headingAccuracy:8,
  });
  assert.equal(reliableGpsCourse(fix), 90);
  const legacy = position(point(0, 0, 0));
  assert.deepEqual(position(point(0, 0, 0, {
    source:'invalid', heading:360, speed:Infinity, headingAccuracy:-1,
  })), legacy);
  assert.equal(reliableGpsCourse({...fix, source:'network'}), null);
});

test('recording without a bearing follows sustained turns from accepted GPS coordinates', () => {
  const model = new MotionHeading();
  const update = (x, y, ms) => model.update(position(point(x, y, ms, {source:'gps'})), start + ms).heading;
  assert.equal(update(0, 0, 0), null);
  assert.equal(update(0.0001, 0, 4000), 90);
  assert.equal(update(0.0001, 0.0001, 8000), 90);
  const heading = update(0.0001, 0.0002, 12000);
  assert.ok(heading > 0 && heading < 25);
});

test('resuming keeps the last direction and waits for fresh displacement instead of joining across a gap', () => {
  const model = new MotionHeading();
  const update = (x, y, ms, now = ms) => model.update(position(point(x, y, ms)), start + now).heading;
  update(0, 0, 0);
  assert.equal(update(0.0001, 0, 4000), 90);
  assert.equal(update(0.0001, 0.0001, 8000), 90);
  model.resetMovement();
  assert.equal(update(0.0001, 0.0001, 8000, 20000), 90);
  assert.equal(update(0.0001, 0.0002, 21000), 90);
  // The first observed leg points east, independently of the movement while hidden.
  assert.equal(update(0.0002, 0.0002, 25000), 90);
});
