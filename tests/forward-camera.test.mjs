import test from 'node:test';
import assert from 'node:assert/strict';
import { navigationCameraOptions } from '../modules/guidance/forwardCamera.ts';

const closeAngle = (a, b, tolerance = 2) => {
  const delta = ((a - b + 540) % 360) - 180;
  assert.ok(Math.abs(delta) <= tolerance, `expected ${a}° near ${b}°`);
};

test('GPS keeps a manually adjusted pitch and bearing until an explicit camera-mode reset', () => {
  for (const forward of [true, false]) {
    const pose = { pitch: 35, bearing: 120 };
    const first = navigationCameraOptions({ center:[104,30], heading:10, height:857, forward, pose });
    const next = navigationCameraOptions({ center:[104.001,30.001], heading:40, height:857, forward, pose });
    assert.deepEqual(next.center,[104.001,30.001]);
    assert.deepEqual([first.pitch,first.bearing,next.pitch,next.bearing],[35,120,35,120]);
    assert.equal('zoom' in next,false);
    const reset = navigationCameraOptions({ center:next.center,heading:40,height:857,forward });
    assert.equal(reset.pitch,forward ? 68 : 0);
  }
});

test('forward camera uses the real center, reliable heading, safe positive offset, and no implicit zoom or padding', () => {
  const center = [104.1, 30.6];
  const options = navigationCameraOptions({ center, heading: 82, bearing: 80, height: 857, forward: true, animate: true });
  assert.deepEqual(options.center, center);
  assert.equal(options.pitch, 68);
  assert.equal(options.bearing, 82);
  assert.ok(options.offset[1] > 0);
  assert.equal(options.offset[0], 0);
  assert.equal(options.duration, 650);
  assert.equal('zoom' in options, false);
  assert.equal('padding' in options, false);
  assert.equal('gps' in options, false);
});

test('outdoor contour camera centers the position, keeps zoom, and never invents travel direction from a route', () => {
  const base = { center: [104.1, 30.6], height: 857, forward: true, outdoorContours: true,
    bearing: 35, usableRect: { top: 120, bottom: 760 }, path: [[104.1, 30.6], [104.2, 30.6]], close: true };
  const waiting = navigationCameraOptions(base);
  assert.equal(waiting.bearing, 35, 'no reliable course preserves the camera instead of reading the eastbound route');
  assert.equal(waiting.pitch, 72);
  assert.equal(waiting.offset[1] + base.height / 2, (120 + 760) / 2);
  assert.equal('zoom' in waiting, false, 'entering the outdoor view does not silently change detail level');
  const moving = navigationCameraOptions({ ...base, heading: 83 });
  assert.equal(moving.bearing, 83);
  assert.deepEqual(moving.center, base.center);
  const adjusted = navigationCameraOptions({ ...base, heading: 83, pose: { pitch: 48, bearing: 12 } });
  assert.equal(adjusted.pitch, 48);
  assert.equal(adjusted.bearing, 12);
});

test('a reliable heading does not inspect or rebuild the route path', () => {
  let reads = 0;
  const points = new Proxy([[104.1, 30.6], [104.2, 30.6]], {
    get(target, property, receiver) {
      reads++;
      return Reflect.get(target, property, receiver);
    },
  });

  const options = navigationCameraOptions({
    center: [104.1, 30.6],
    heading: 82,
    path: points,
    progress: 100,
    height: 857,
    forward: true,
  });

  assert.equal(options.bearing, 82);
  assert.equal(reads, 0, 'a finite heading must bypass route-path traversal');
});

test('explicit close navigation enlarges by travel mode while subsequent fixes preserve manual zoom', () => {
  const input = { center: [104, 30], heading: 0, height: 857, forward: true, usableRect: { top: 120, bottom: 750 } };
  const car = navigationCameraOptions({ ...input, close: true, travelMode: 'auto' });
  const walk = navigationCameraOptions({ ...input, close: true, travelMode: 'pedestrian' });
  assert.equal(car.zoom, 17.4);
  assert.ok(walk.zoom > car.zoom);
  const anchor = (857 / 2 + car.offset[1] - 120) / (750 - 120);
  assert.ok(anchor >= 0.62 && anchor <= 0.72, 'first-person position leaves useful space behind it');
  assert.ok(857 / 2 + car.offset[1] <= 750 - 32, 'the journey card clears the whole position disc');
  assert.equal('zoom' in navigationCameraOptions(input), false);
  assert.equal('zoom' in navigationCameraOptions({ ...input, close: true, forward: false }), false);
});

test('route tangent samples ahead of progress, including curved geometry and antimeridian paths', () => {
  const corner = navigationCameraOptions({
    center: [10, 0],
    path: [[10, 0], [10.0001, 0], [10.0001, 0.001]],
    progress: 0,
    height: 700,
    forward: true,
  });
  closeAngle(corner.bearing, 38.7, 2);

  const dateline = navigationCameraOptions({
    center: [179.999, 0],
    path: [[179.999, 0], [-179.999, 0]],
    progress: 0,
    height: 700,
    forward: true,
  });
  closeAngle(dateline.bearing, 90, 2);
});

test('bearing changes unwrap across 180 degrees by the shortest turn', () => {
  const eastward = navigationCameraOptions({ center: [0, 0], heading: 181, bearing: 179, height: 600, forward: true });
  assert.equal(eastward.bearing, 181);
  const westward = navigationCameraOptions({ center: [0, 0], heading: 179, bearing: 181, height: 600, forward: true });
  assert.equal(westward.bearing, 179);
});

test('offset stays inside the usable viewport on short screens and yields to bottom overlays', () => {
  const short = navigationCameraOptions({
    center: [0, 0], heading: 0, height: 300, forward: true,
    usableRect: { top: 32, bottom: 172 },
  });
  assert.ok(short.offset[1] < 0, 'a bottom overlay can move the camera point above screen center');
  assert.ok(32 + 8 <= 300 / 2 + short.offset[1]);
  assert.ok(300 / 2 + short.offset[1] <= 172 - 32, 'the whole disc clears the bottom overlay on a short screen');

  const bottomCard = navigationCameraOptions({
    center: [0, 0], heading: 0, height: 480, forward: true,
    usableRect: { top: 0, bottom: 200 },
  });
  assert.ok(bottomCard.offset[1] < 0);
  assert.ok(480 / 2 + bottomCard.offset[1] <= 200 - 8, 'center moves above the route card');

  const topBar = navigationCameraOptions({
    center: [0, 0], heading: 0, height: 480, forward: true,
    usableRect: { top: 240, bottom: 480 },
  });
  assert.ok(topBar.offset[1] > 0, 'a top overlay moves the camera point below it');
  assert.ok(480 / 2 + topBar.offset[1] >= 240 + 8);

  const noUsableSpace = navigationCameraOptions({
    center: [0, 0], heading: 0, height: 300, forward: true,
    usableRect: { top: 170, bottom: 180 },
  });
  assert.deepEqual(noUsableSpace.offset, [0, 0]);
});

test('invalid paths, zero-length paths, route end, and missing direction remain safe', () => {
  const noDirection = navigationCameraOptions({ center: [0, 0], height: 500, forward: true });
  assert.equal('bearing' in noDirection, false, 'does not invent north or a GPS heading');

  const fallback = navigationCameraOptions({ center: [0, 0], bearing: 270, height: 500, forward: true, path: [[0, 0], [0, 0]] });
  assert.equal(fallback.bearing, 270);

  const invalid = navigationCameraOptions({ center: [0, 0], bearing: 123, height: 500, forward: true, path: [[0, 0], [NaN, 2]] });
  assert.equal(invalid.bearing, 123);

  const atEnd = navigationCameraOptions({
    center: [0.001, 0],
    path: [[0, 0], [0.001, 0]],
    progress: 99999,
    height: 500,
    forward: true,
  });
  closeAngle(atEnd.bearing, 90, 2);
});

test('non-forward mode returns a level camera with no offset and preserves current bearing', () => {
  const options = navigationCameraOptions({ center: [12, 34], bearing: 271, heading: 20, height: 200, forward: false, animate: false });
  assert.equal(options.pitch, 0);
  assert.equal(options.bearing, 271);
  assert.deepEqual(options.offset, [0, 0]);
  assert.equal(options.duration, 0);
});

test('non-forward mode moves the center only when a short-screen overlay covers it', () => {
  const options = navigationCameraOptions({
    center: [0, 0], heading: 20, bearing: 271, height: 480, forward: false,
    usableRect: { top: 0, bottom: 200 },
  });
  assert.equal(options.pitch, 0);
  assert.deepEqual(options.offset, [0, -48]);
  assert.ok(480 / 2 + options.offset[1] <= 192);
  assert.equal('zoom' in options, false);
});
