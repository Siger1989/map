import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { parseHTML } from 'linkedom';
import { mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

test('browser recording survives foreground transitions and reload without synthetic fixes', async (t) => {
  const { window, document } = parseHTML('<html><body><div id="root"></div></body></html>');
  let hidden = false;
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
  const original = new Map();
  for (const key of ['window', 'document', 'navigator', 'localStorage', 'IS_REACT_ACT_ENVIRONMENT'])
    original.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
  const saved = new Map();
  const localStorage = {
    getItem: key => saved.get(key) ?? null,
    setItem: (key, value) => saved.set(key, String(value)),
    removeItem: key => saved.delete(key),
  };
  const watches = [];
  const cleared = [];
  const navigator = {
    userAgent: 'recording-hook-test',
    geolocation: {
      watchPosition(success, error, options) {
        const id = watches.length + 1;
        watches.push({ id, success, error, options });
        return id;
      },
      clearWatch(id) { cleared.push(id); },
    },
  };
  Object.defineProperty(window, 'navigator', { configurable: true, value: navigator });
  Object.defineProperty(globalThis, 'window', { configurable: true, value: window });
  Object.defineProperty(globalThis, 'document', { configurable: true, value: document });
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: navigator });
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: localStorage });
  Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { configurable: true, value: true });

  const output = '.openai/recording-hook/useRecording.mjs';
  await mkdir('.openai/recording-hook', { recursive: true });
  await build({
    entryPoints: ['modules/outdoor/useRecording.ts'],
    outfile: output,
    bundle: true,
    platform: 'node',
    format: 'esm',
    packages: 'external',
    plugins: [{
      name: 'recording-hook-dependencies',
      setup(builder) {
        const modules = {
          './finishRecording': 'export const finishRecording = async () => null;',
          './savedRecording': 'export const saveRecording = value => value;',
          './useRecordingStyle': 'export const useRecordingStyle = () => ({ style: {} });',
          './useSamplingPolicy': 'export const useSamplingPolicy = () => ({ policy: undefined, supported: true, pending: false });',
          './useRecordingPreferences': 'export const useRecordingPreferences = () => ({ maximum: 30, supported: true, pending: false });',
          './recordingPreferences': 'export const recordingAccuracyMessage = () => "";',
          './nativeRecordingSnapshot': 'export const nativeRecordingSnapshot = () => raw => JSON.parse(raw);',
          '../platform/macNative': 'export const macBridge = () => null; export const macRequest = async () => null; export const readMacRecordingConfig = async () => ({}); export const subscribeMacState = () => () => {};',
        };
        builder.onResolve({ filter: /.*/ }, args => {
          if (args.importer.endsWith('/modules/outdoor/useRecording.ts') && modules[args.path])
            return { path: args.path, namespace: 'recording-hook-fixture' };
        });
        builder.onLoad({ filter: /.*/, namespace: 'recording-hook-fixture' }, args => ({
          contents: modules[args.path],
          loader: 'js',
        }));
      },
    }],
  });
  const React = await import('react');
  const { createRoot } = await import('react-dom/client');
  const { useRecording } = await import(`${pathToFileURL(`${process.cwd()}/${output}`).href}?v=${Date.now()}`);

  let state;
  let host = document.getElementById('root');
  let root = createRoot(host);
  function Probe() { state = useRecording(); return null; }
  const mount = async () => React.act(async () => root.render(React.createElement(Probe)));
  const unmount = async () => React.act(async () => root.unmount());
  const visibility = async value => {
    hidden = value;
    await React.act(async () => document.dispatchEvent(new window.Event('visibilitychange')));
  };
  const deliver = (watch, timestamp, longitude) => watch.success({
    timestamp,
    coords: { longitude, latitude: 31, accuracy: 5, altitude: null },
  });
  t.after(async () => {
    try { await unmount(); } catch {}
    for (const [key, descriptor] of original) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });

  await mount();
  await React.act(async () => state.command('start'));
  assert.equal(state.record.phase, 'recording');
  assert.equal(watches.length, 1);
  const base = Date.now() - 15000;
  await React.act(async () => deliver(watches[0], base, 104));
  assert.equal(state.record.segments[0].length, 1);

  await visibility(true);
  assert.equal(state.record.phase, 'paused');
  assert.equal(state.record.autoPaused, true);
  assert.deepEqual(cleared, [watches[0].id]);
  const checkpoint = localStorage.getItem('guanyun.recording.v1');
  await React.act(async () => deliver(watches[0], base + 5000, 104.0001));
  assert.equal(localStorage.getItem('guanyun.recording.v1'), checkpoint, 'late watch callbacks cannot add points after background pause');

  await visibility(false);
  assert.equal(state.record.phase, 'recording');
  assert.equal(state.record.segments.length, 1);
  assert.equal(watches.length, 2);
  await React.act(async () => deliver(watches[1], base + 10000, 104.001));
  assert.equal(state.record.segments.length, 1);
  assert.equal(state.record.segments[0].length, 2);
  assert.equal(state.record.segments[0][1].time, base + 10000);

  await React.act(async () => state.command('pause'));
  await visibility(true);
  await visibility(false);
  assert.equal(state.record.phase, 'paused', 'manual pause must not auto-resume');
  assert.equal(watches.length, 2);

  await React.act(async () => state.command('resume'));
  assert.equal(state.record.segments.length, 2, 'a user-requested resume starts a new segment');
  await visibility(true);
  const interrupted = JSON.parse(localStorage.getItem('guanyun.recording.v1'));
  assert.equal(interrupted.autoPaused, true);
  const segmentCount = interrupted.segments.length;
  await unmount();
  hidden = false;
  root = createRoot(host);
  await mount();
  assert.equal(state.record.phase, 'recording', 'reload resumes a background-interrupted active recording');
  assert.equal(state.record.autoPaused, false);
  assert.equal(state.record.segments.length, segmentCount, 'reload does not add a segment');
  assert.equal(watches.length, 4);

  await visibility(true);
  const stoppedElsewhere = JSON.parse(localStorage.getItem('guanyun.recording.v1'));
  localStorage.setItem('guanyun.recording.v1', JSON.stringify({ ...stoppedElsewhere, phase: 'finished', autoPaused: false }));
  await visibility(false);
  assert.equal(state.record.phase, 'finished', 'foreground checks the newest persisted state before auto-resuming');
  assert.equal(watches.length, 4);

  const backgroundOpen = JSON.parse(localStorage.getItem('guanyun.recording.v1'));
  await unmount();
  localStorage.setItem('guanyun.recording.v1', JSON.stringify({ ...backgroundOpen, phase: 'recording', autoPaused: false }));
  hidden = true;
  root = createRoot(host);
  await mount();
  assert.equal(state.record.phase, 'paused');
  assert.equal(state.record.autoPaused, true);
  assert.equal(watches.length, 4, 'a page opened while hidden does not register an active GPS watcher');
  await visibility(false);
  assert.equal(state.record.phase, 'recording');
  assert.equal(watches.length, 5);
});
