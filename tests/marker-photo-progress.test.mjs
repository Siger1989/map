import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { parseHTML } from 'linkedom';
import { pathToFileURL } from 'node:url';

const output = '.openai/marker-photo-progress-hook.mjs';
await build({
  entryPoints: ['modules/photos/useMarkerCamera.tsx'],
  bundle: true,
  packages: 'external',
  platform: 'node',
  format: 'esm',
  jsx: 'automatic',
  outfile: output,
  plugins: [{
    name: 'photo-fixtures',
    setup(builder) {
      builder.onResolve({ filter: /^\.\/import$/ }, () => ({ path: 'photo-import', namespace: 'fixture' }));
      builder.onLoad({ filter: /.*/, namespace: 'fixture' }, args => ({
        contents: args.path === 'photo-import'
          ? `export const readPhoto = (...args) => globalThis.__readPhoto(...args);`
          : args.path === 'association'
            ? `export const markerPhoto = (draft, marker, time) => ({ ...draft, marker, time });`
            : args.path === 'selection'
              ? `export const PHOTO_ACCEPT = 'image/*';`
              : `export const macCapturePhoto = async () => ({});`,
        loader: 'js',
      }));
      builder.onResolve({ filter: /^\.\/association$/ }, () => ({ path: 'association', namespace: 'fixture' }));
      builder.onResolve({ filter: /^\.\/selection$/ }, () => ({ path: 'selection', namespace: 'fixture' }));
      builder.onResolve({ filter: /^\.\.\/platform\/macNative$/ }, () => ({ path: 'mac', namespace: 'fixture' }));
    },
  }],
});

const { useMarkerCamera } = await import(`${pathToFileURL(process.cwd() + '/' + output).href}?test=${Date.now()}`);
const React = await import('react');
const { createRoot } = await import('react-dom/client');

async function mount(t, save) {
  const { window, document } = parseHTML('<html><body><div id="root"></div></body></html>');
  const old = new Map(['window', 'document', 'IS_REACT_ACT_ENVIRONMENT', '__readPhoto'].map(k => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  const revoked = [];
  const oldCreate = URL.createObjectURL;
  const oldRevoke = URL.revokeObjectURL;
  let previewNumber = 0;
  URL.createObjectURL = () => `blob:photo-${++previewNumber}`;
  URL.revokeObjectURL = url => revoked.push(url);
  Object.defineProperty(globalThis, 'window', { configurable: true, value: window });
  Object.defineProperty(globalThis, 'document', { configurable: true, value: document });
  Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { configurable: true, value: true });
  let state;
  Object.defineProperty(globalThis, '__readPhoto', { configurable: true, writable: true, value: null });
  function Probe() { state = useMarkerCamera(save); return React.createElement('div', null, state.input); }
  const root = createRoot(document.getElementById('root'));
  await React.act(async () => root.render(React.createElement(Probe)));
  let mounted = true;
  async function unmount() {
    if (!mounted) return;
    mounted = false;
    await React.act(async () => root.unmount());
  }
  t.after(async () => {
    await unmount();
    URL.createObjectURL = oldCreate;
    URL.revokeObjectURL = oldRevoke;
    for (const [key, descriptor] of old) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });
  const inputs = [...document.querySelectorAll('input')];
  async function choose(input, marker) {
    await React.act(async () => state[ input === inputs[0] ? 'capture' : 'importPhoto' ](marker));
    Object.defineProperty(input, 'files', { configurable: true, value: [{ name: 'trail.jpg', type: 'image/jpeg', size: 1234 }] });
    await React.act(async () => input.dispatchEvent(new window.Event('change', { bubbles: true })));
  }
  return { React, window, document, state: () => state, inputs, choose, revoked, unmount };
}

function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

test('publishes preview during processing, retains it through save failure, retries and revokes URLs', async t => {
  const processing = deferred();
  const saveGate = deferred();
  let reads = 0;
  globalThis.__readPhoto = undefined;
  const saveCalls = [];
  const f = await mount(t, photos => {
    saveCalls.push(photos);
    return saveCalls.length === 1 ? saveGate.promise : Promise.resolve();
  });
  globalThis.__readPhoto = (_file, _stage, onPreview) => {
    reads++;
    onPreview(new Blob(['small-preview']));
    return processing.promise;
  };
  const marker = { id: 'marker-7', coordinates: [104, 30], name: 'Ridge' };
  await f.choose(f.inputs[1], marker);

  assert.equal(reads, 1, 'the mocked photo processor starts');
  assert.deepEqual(f.state().pendingPreview, { markerId: 'marker-7', url: 'blob:photo-1', name: 'trail.jpg' });
  assert.equal(f.state().busy, true);
  assert.equal(saveCalls.length, 0, 'persistence waits for the original detail and metadata work');

  const draft = { preview: new Blob(['preview']), detail: new Blob(['detail']), hash: 'abc', name: 'trail.jpg', time: null, zone: 'local' };
  await f.React.act(async () => processing.resolve(draft));
  await Promise.resolve();
  assert.equal(saveCalls.length, 1);
  assert.equal(f.state().pendingPreview.url, 'blob:photo-1', 'preview remains while save is in flight');

  const failure = new Error('存储空间不足');
  await f.React.act(async () => saveGate.reject(failure));
  assert.equal(f.state().busy, false);
  assert.equal(f.state().retry, true);
  assert.equal(f.state().pendingPreview.url, 'blob:photo-1', 'failed save keeps the preview visible');
  assert.deepEqual(f.revoked, []);

  await f.React.act(async () => f.state().onRetry());
  assert.equal(reads, 1, 'retry reuses the processed draft without decoding again');
  assert.equal(saveCalls.length, 2);
  assert.equal(saveCalls[1][0].marker.id, 'marker-7');
  assert.equal(f.state().pendingPreview, null, 'preview clears only after successful persistence');
  assert.ok(f.revoked.includes('blob:photo-1'), 'clearing the successful preview revokes its object URL');
});

test('revokes a pending preview when the camera hook unmounts', async t => {
  const processing = deferred();
  const f = await mount(t, async () => {});
  globalThis.__readPhoto = (_file, _stage, onPreview) => {
    onPreview(new Blob(['small-preview']));
    return processing.promise;
  };
  await f.choose(f.inputs[0], { id: 'marker-cleanup', coordinates: [1, 2] });
  assert.equal(f.state().pendingPreview.url, 'blob:photo-1');
  await f.unmount();
  assert.ok(f.revoked.includes('blob:photo-1'), 'unmount cleanup revokes the object URL');
});
