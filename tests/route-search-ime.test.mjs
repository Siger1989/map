import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

test('route FloatingSearch remains usable above the IME when viewport shrinks', async (t) => {
  const { window } = (await import('linkedom')).parseHTML(
    '<html><body><div class="observatory home-map"><div class="place-search"></div><section id="map-control-panel"><div class="route-panel" data-search-active="true"><div class="route-stop-block is-active"><input id="route-anchor" /></div></div></section></div><div id="root"></div></body></html>',
  );
  Object.assign(globalThis, {
    window,
    document: window.document,
    IS_REACT_ACT_ENVIRONMENT: true,
    innerHeight: 435,
    innerWidth: 390,
    getComputedStyle: () => ({ display: 'block', visibility: 'visible', getPropertyValue: () => '' }),
  });
  Object.defineProperty(window, 'visualViewport', {
    configurable: true,
    value: { offsetTop: 0, offsetLeft: 0, width: 390, height: 435, addEventListener() {}, removeEventListener() {} },
  });
  const rect = (top, bottom, left = 0, width = 320) => ({
    top, bottom, left, width, height: bottom - top, right: left + width,
    x: left, y: top, toJSON() { return this; },
  });
  const headerSearch = document.querySelector('.place-search');
  const panel = document.getElementById('map-control-panel');
  const stopBlock = document.querySelector('.route-stop-block');
  const anchor = document.getElementById('route-anchor');
  headerSearch.getBoundingClientRect = () => rect(2, 46, 52, 280);
  // Case 1: uncompacted tall route card spanning 56..395 leaves only 36px below panel.
  // Fallback should anchor below the active stop block instead of crushing the dropdown to ~30px.
  let panelBounds = { top: 56, bottom: 395 };
  panel.getBoundingClientRect = () => rect(panelBounds.top, panelBounds.bottom, 16, 300);
  stopBlock.getBoundingClientRect = () => rect(100, 168, 20, 290);
  anchor.getBoundingClientRect = () => rect(104, 140, 44, 180);

  await build({
    entryPoints: ['modules/input/FloatingSearch.tsx'],
    outdir: '.openai/floating-route-ime-test',
    entryNames: 'FloatingSearch', bundle: true, format: 'esm', platform: 'node',
    packages: 'external', jsx: 'automatic', loader: { '.css': 'empty' },
  });
  const React = await import('react');
  const { createRoot } = await import('react-dom/client');
  const { FloatingSearch } = await import('../.openai/floating-route-ime-test/FloatingSearch.js');
  const root = createRoot(document.getElementById('root'));
  const render = () => React.createElement(FloatingSearch, {
    anchor, owner: 'route', scrollable: true, maxHeight: 205,
  }, React.createElement('div', null, 'route results'));
  t.after(async () => {
    await React.act(async () => root.unmount());
    for (const key of ['window', 'document', 'innerHeight', 'innerWidth', 'getComputedStyle', 'IS_REACT_ACT_ENVIRONMENT']) delete globalThis[key];
  });

  await React.act(async () => root.render(render()));
  let popup = document.querySelector('[data-search-owner="route"]');
  assert.ok(popup, 'route popup mounts when IME is open');
  let popupTop = Number.parseFloat(popup.style.top);
  let popupHeight = Number.parseFloat(popup.style.height);
  assert.ok(popupTop >= 168, `fallback places popup below active stop block (top=${popupTop})`);
  assert.ok(popupHeight >= 180, `fallback preserves readable dropdown height above IME (height=${popupHeight})`);
  assert.ok(popupTop + popupHeight <= 431, `popup stays strictly above IME (bottom=${popupTop + popupHeight})`);

  // Case 2: compacted route card spanning 56..164 gives clean non-overlapping placement below panel.
  panelBounds = { top: 56, bottom: 164 };
  await React.act(async () => window.dispatchEvent(new window.Event('resize')));
  popup = document.querySelector('[data-search-owner="route"]');
  popupTop = Number.parseFloat(popup.style.top);
  popupHeight = Number.parseFloat(popup.style.height);
  assert.ok(popupTop >= panelBounds.bottom + 4, `popup (${popupTop}) sits cleanly below compacted panel (${panelBounds.bottom})`);
  assert.equal(popupHeight, 205, 'compacted route card grants the full 205px dropdown height above IME');
  assert.ok(popupTop + popupHeight <= 431, `popup stays strictly above IME (bottom=${popupTop + popupHeight})`);
});
