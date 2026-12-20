import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';

const { outputFiles } = await build({
  entryPoints: ['modules/map/native/viewportSync.ts'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  write: false,
});
const { NativeMapViewportSync } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);

const fullHeight = {
  cssRect: { x: 0, y: 0, width: 390, height: 780 },
  devicePixelRatio: 3,
  clientViewportWidth: 390,
};
const halfHeight = { ...fullHeight, cssRect: { ...fullHeight.cssRect, height: 390 } };

function fakeHost() {
  const requests = [];
  let appliedViewport;
  return {
    requests,
    get viewport() { return appliedViewport; },
    send(viewport, signal) {
      appliedViewport = viewport;
      return new Promise(resolve => requests.push({ signal, resolve }));
    },
  };
}

test('full → half → full republishes full height when half height was applied but not acknowledged', async () => {
  const host = fakeHost();
  const sync = new NativeMapViewportSync();
  const initial = sync.publish(fullHeight, host.send);
  host.requests[0].resolve(true);
  assert.equal(await initial, true);

  const split = sync.publish(halfHeight, host.send);
  assert.deepEqual(host.viewport, halfHeight);
  const restored = sync.publish(fullHeight, host.send);
  assert.equal(host.requests[1].signal.aborted, true);
  assert.deepEqual(host.viewport, fullHeight);

  host.requests[2].resolve(true);
  assert.equal(await restored, true);
  host.requests[1].resolve(true);
  assert.equal(await split, false);
  assert.equal(await sync.publish(fullHeight, host.send), true);
  assert.equal(host.requests.length, 3);
});

test('duplicate in-flight dimensions share an acknowledgement and a failure permits retry', async () => {
  const host = fakeHost();
  const sync = new NativeMapViewportSync();
  const initial = sync.publish(fullHeight, host.send);
  assert.equal(sync.publish(structuredClone(fullHeight), host.send), initial);
  assert.equal(host.requests.length, 1);
  host.requests[0].resolve(false);
  assert.equal(await initial, false);

  const retry = sync.publish(fullHeight, host.send);
  host.requests[1].resolve(true);
  assert.equal(await retry, true);
});

test('reset clears the old host credit and late acknowledgements cannot clear the new request', async () => {
  const host = fakeHost();
  const sync = new NativeMapViewportSync();
  const old = sync.publish(fullHeight, host.send);
  sync.reset();
  assert.equal(host.requests[0].signal.aborted, true);

  const reopened = sync.publish(fullHeight, host.send);
  host.requests[0].resolve(true);
  assert.equal(await old, false);
  assert.equal(sync.publish(fullHeight, host.send), reopened);
  host.requests[1].resolve(true);
  assert.equal(await reopened, true);

  sync.reset();
  const newHost = sync.publish(fullHeight, host.send);
  host.requests[2].resolve(true);
  assert.equal(await newHost, true);
});
