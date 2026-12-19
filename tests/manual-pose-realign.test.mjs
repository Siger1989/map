import test from 'node:test';
import assert from 'node:assert/strict';
import { realignPoseOnMove, recordManualPose } from '../modules/position/manualPose.ts';
import { navigationCameraOptions } from '../modules/guidance/forwardCamera.ts';
import { followPositionCamera } from '../modules/map/cameraSync.ts';

test('manual angle adjustment preserves pitch while movement clears manual bearing so heading re-aligns', () => {
  // Tilt + rotate while stationary holds both until movement
  const rotated = recordManualPose(null, { pitch: 52, bearing: 140 });
  assert.deepEqual(rotated, { pitch: 52, bearing: 140 });

  // Once the user moves, bearing override clears while pitch stays preserved
  const afterMove = realignPoseOnMove(rotated);
  assert.deepEqual(afterMove, { pitch: 52 });

  // Forward navigation / outdoor contours keep pitch=52° and re-align bearing to live heading 83°
  const forward = navigationCameraOptions({
    center: [104.1, 30.6],
    heading: 83,
    bearing: 140,
    height: 857,
    forward: true,
    pose: afterMove,
  });
  assert.equal(forward.pitch, 52);
  assert.equal(forward.bearing, 83);

  // Outdoor contours also keep pitch=52° and re-align bearing to live heading 83°
  const outdoor = navigationCameraOptions({
    center: [104.1, 30.6],
    heading: 83,
    bearing: 140,
    height: 857,
    forward: true,
    outdoorContours: true,
    pose: afterMove,
  });
  assert.equal(outdoor.pitch, 52);
  assert.equal(outdoor.bearing, 83);
});

test('pitch-only adjustment never locks bearing and clamps pitch cleanly', () => {
  const tilted = recordManualPose(null, { pitch: 64 });
  assert.deepEqual(tilted, { pitch: 64 });
  assert.equal(tilted.bearing, undefined);

  const clamped = recordManualPose(null, { pitch: 95 });
  assert.deepEqual(clamped, { pitch: 80 });
});

test('followPositionCamera forwards optional bearing atomically with center', () => {
  const calls = [];
  const fakeMap = {
    easeTo(options, eventData) {
      calls.push({ options, eventData });
    },
  };
  followPositionCamera(fakeMap, [104.06, 30.67], true, 88);
  assert.deepEqual(calls[0], {
    options: { center: [104.06, 30.67], bearing: 88, duration: 650 },
    eventData: { positionFollow: true },
  });
  followPositionCamera(fakeMap, [104.07, 30.68], false);
  assert.deepEqual(calls[1], {
    options: { center: [104.07, 30.68], duration: 0 },
    eventData: { positionFollow: true },
  });
});
