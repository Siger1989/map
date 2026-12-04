import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { parseHTML } from 'linkedom';

const repoRoot = path.resolve(import.meta.dirname, '..');
const bundledPath = path.join(repoRoot, '.openai', 'stale-route-issue-cleanup-test.mjs');

await build({
  entryPoints: [path.join(repoRoot, 'modules/workbench/useGuidanceWorkflow.ts')],
  outfile: bundledPath,
  bundle: true,
  platform: 'node',
  format: 'esm',
  packages: 'external',
});

const { shouldClearRouteDiagnostic, useGuidanceWorkflow } = await import(
  `${pathToFileURL(bundledPath).href}?t=${Date.now()}`
);
const React = await import('react');
const { createRoot } = await import('react-dom/client');

test('shouldClearRouteDiagnostic handles deleted, hidden, visible, and empty trackId', () => {
  const tracks = [
    { id: 'visible-explicit', visible: true },
    { id: 'visible-default' },
    { id: 'hidden-visible', visible: false },
    { id: 'hidden-flag', hidden: true },
  ];

  assert.equal(shouldClearRouteDiagnostic(null, tracks), false);
  assert.equal(shouldClearRouteDiagnostic(undefined, tracks), false);
  assert.equal(shouldClearRouteDiagnostic('', tracks), false);
  assert.equal(shouldClearRouteDiagnostic('deleted-track', tracks), true);
  assert.equal(shouldClearRouteDiagnostic('hidden-visible', tracks), true);
  assert.equal(shouldClearRouteDiagnostic('hidden-flag', tracks), true);
  assert.equal(shouldClearRouteDiagnostic('visible-explicit', tracks), false);
  assert.equal(shouldClearRouteDiagnostic('visible-default', tracks), false);
});

async function mountWorkflow(t, initialTracks) {
  const { window, document } = parseHTML('<html><body><div id="root"></div></body></html>');
  const originals = new Map();
  for (const key of ['window', 'document', 'IS_REACT_ACT_ENVIRONMENT']) {
    originals.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
  }
  Object.assign(globalThis, {
    window,
    document,
    IS_REACT_ACT_ENVIRONMENT: true,
  });

  const mapCalls = { focusIssue: 0, clearIssue: 0, focusGap: 0, clearGap: 0 };
  const mapRef = {
    current: {
      focusCenter() {},
      previewRoute() {},
      focusRouteIssue() { mapCalls.focusIssue += 1; },
      clearRouteIssue() { mapCalls.clearIssue += 1; },
      focusRouteGap() { mapCalls.focusGap += 1; },
      clearRouteGap() { mapCalls.clearGap += 1; },
    },
  };

  let workflow;
  let updateTracks;
  let renderCount = 0;

  function Probe() {
    renderCount += 1;
    const [saved, setSaved] = React.useState(initialTracks);
    updateTracks = setSaved;
    workflow = useGuidanceWorkflow({
      guidance: { active: false, session: null, start: () => true, replaceRoute() {} },
      position: { watching: false, stopLocation() {}, free() {}, mode: 'auto', changeMode() {}, locate() {} },
      follow: { pause() {}, resume() {} },
      recorder: { record: { phase: 'idle' }, command() {}, sampling: { policy: { recordOnNavigation: false } } },
      navigation: { route: null, start: null, end: null, restore: () => true, adoptRoute() {} },
      tracks: { saved, selectedId: saved[0]?.id ?? null },
      map: mapRef,
      activeAlternative: 'main',
      onOpenRoute() {},
      onActivateUi() {},
      onInvalidRoute() {},
    });
    return null;
  }

  const root = createRoot(document.getElementById('root'));
  await React.act(async () => root.render(React.createElement(Probe)));

  t.after(async () => {
    await React.act(async () => root.unmount());
    for (const [key, descriptor] of originals) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });

  return {
    get workflow() { return workflow; },
    get renderCount() { return renderCount; },
    mapCalls,
    async setTracks(next) {
      await React.act(async () => updateTracks(next));
    },
  };
}

const forkedTrack = (id = 'fork-1', extra = {}) => ({
  id,
  name: '分叉路线',
  createdAt: 1,
  updatedAt: 100,
  segments: [
    [[103, 30], [103.005, 30], [103.01, 30]],
    [[103.005, 30], [103.005, 30.005]],
  ],
  ...extra,
});

const gapTrack = (id = 'gap-1', extra = {}) => ({
  id,
  name: '断开路线',
  createdAt: 2,
  updatedAt: 200,
  segments: [],
  ...extra,
});

test('useGuidanceWorkflow clears fork issue and navigation error on delete, hide, or segment edit without loop', async (t) => {
  const other = forkedTrack('other-1');
  const app = await mountWorkflow(t, [forkedTrack('fork-1'), other]);

  await React.act(async () => app.workflow.navigateTrack('fork-1'));
  assert.ok(app.workflow.routeIssue);
  assert.match(app.workflow.savedNavigationError, /分叉点/);
  assert.equal(app.mapCalls.focusIssue, 1);

  // Unrelated track removal keeps fork-1 diagnostic intact.
  await app.setTracks([forkedTrack('fork-1')]);
  assert.ok(app.workflow.routeIssue);
  assert.match(app.workflow.savedNavigationError, /分叉点/);

  // Hiding fork-1 clears routeIssue and error.
  const rendersBeforeClear = app.renderCount;
  await app.setTracks([forkedTrack('fork-1', { hidden: true })]);
  assert.equal(app.workflow.routeIssue, null);
  assert.equal(app.workflow.savedNavigationError, '');
  assert.ok(app.mapCalls.clearIssue >= 1);
  assert.ok(app.renderCount - rendersBeforeClear <= 4, 'clearing must not cause a render loop');

  // Re-trigger and test geometry/updatedAt edit clearing.
  await app.setTracks([forkedTrack('fork-1')]);
  await React.act(async () => app.workflow.navigateTrack('fork-1'));
  assert.ok(app.workflow.routeIssue);
  await app.setTracks([
    forkedTrack('fork-1', {
      updatedAt: 101,
      routeTerminals: { start: [103, 30], end: [103.01, 30] },
    }),
  ]);
  assert.equal(app.workflow.routeIssue, null);
  assert.equal(app.workflow.savedNavigationError, '');

  // Re-trigger and test deletion clearing.
  await app.setTracks([forkedTrack('fork-1')]);
  await React.act(async () => app.workflow.navigateTrack('fork-1'));
  assert.ok(app.workflow.routeIssue);
  await app.setTracks([]);
  assert.equal(app.workflow.routeIssue, null);
  assert.equal(app.workflow.savedNavigationError, '');
});

test('useGuidanceWorkflow clears savedNavigationGap and routeGap when referenced track is removed or hidden', async (t) => {
  const app = await mountWorkflow(t, [gapTrack('gap-1')]);

  await React.act(async () => app.workflow.navigateTrack('gap-1'));
  assert.match(app.workflow.savedNavigationError, /不相接/);

  // Also verify explicit gap diagnostic via focusRouteGap / RouteDisconnectedError.
  await app.setTracks([gapTrack('gap-1', { hidden: true })]);
  assert.equal(app.workflow.savedNavigationGap, null);
  assert.equal(app.workflow.routeGap, null);
  assert.equal(app.workflow.savedNavigationError, '');
  assert.ok(app.mapCalls.clearGap >= 1);
});
