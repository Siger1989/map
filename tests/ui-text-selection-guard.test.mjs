import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { parseHTML } from 'linkedom';
import {
  installUiTextSelectionGuard,
  isAllowedTextSelectionTarget,
} from '../modules/input/preventUiTextSelect.ts';

test('UI text selection guard blocks chrome selection while allowing inputs and copyable values', () => {
  const { document } = parseHTML(`<!doctype html><html><body>
    <button id="btn"><span>图层</span></button>
    <div id="card"><strong>CA4101</strong></div>
    <input id="search" type="text" />
    <textarea id="paste"></textarea>
    <span class="route-endpoint-value" id="coord">30.65, 104.06</span>
    <div class="friends-code"><code id="code">SHANTU-88</code></div>
    <span data-selectable="true" id="custom">复制这段</span>
  </body></html>`);

  assert.equal(isAllowedTextSelectionTarget(document.getElementById('btn')), false);
  assert.equal(isAllowedTextSelectionTarget(document.querySelector('#btn span')), false);
  assert.equal(isAllowedTextSelectionTarget(document.querySelector('#card strong')), false);

  assert.equal(isAllowedTextSelectionTarget(document.getElementById('search')), true);
  assert.equal(isAllowedTextSelectionTarget(document.getElementById('paste')), true);
  assert.equal(isAllowedTextSelectionTarget(document.getElementById('coord')), true);
  assert.equal(isAllowedTextSelectionTarget(document.getElementById('code')), true);
  assert.equal(isAllowedTextSelectionTarget(document.getElementById('custom')), true);

  const dispose = installUiTextSelectionGuard(document);
  try {
    const blocked = new document.defaultView.Event('selectstart', { bubbles: true, cancelable: true });
    document.querySelector('#card strong').dispatchEvent(blocked);
    assert.equal(blocked.defaultPrevented, true);

    const allowed = new document.defaultView.Event('selectstart', { bubbles: true, cancelable: true });
    document.getElementById('paste').dispatchEvent(allowed);
    assert.equal(allowed.defaultPrevented, false);
  } finally {
    dispose();
  }
});

test('global and native host CSS disable webpage text selection on chrome while keeping inputs selectable', async () => {
  const [globalsCss, nativeUi] = await Promise.all([
    readFile(new URL('../app/globals.css', import.meta.url), 'utf8'),
    readFile(new URL('../mobile/native-ui-regions.ts', import.meta.url), 'utf8'),
  ]);
  assert.match(globalsCss, /user-select:\s*none;/);
  assert.match(globalsCss, /-webkit-user-select:\s*none;/);
  assert.match(globalsCss, /-webkit-touch-callout:\s*none;/);
  assert.match(globalsCss, /textarea[\s\S]*?user-select:\s*text;/);
  assert.match(nativeUi, /html\[data-native-map-host="true"\][\s\S]*?user-select:\s*none\s*!important;/);
  assert.match(nativeUi, /body\[data-native-map-host="true"\]\s+textarea[\s\S]*?user-select:\s*text\s*!important;/);
});
