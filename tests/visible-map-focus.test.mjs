import test from 'node:test';
import assert from 'node:assert/strict';
import { largestClearMapRect } from '../modules/map/visibleFocusArea.ts';

test('route sheets and map controls move the focal region into open map space', () => {
  const rect = (left, top, right, bottom) => ({ left, top, right, bottom });
  const top = rect(0, 0, 390, 48);
  const bottom = rect(0, 758, 390, 815);
  const routePanel = rect(0, 48, 310, 440);
  const search = rect(0, 440, 310, 510);
  const rail = rect(334, 315, 390, 748);
  assert.deepEqual(largestClearMapRect(390, 815, [top, bottom, routePanel, search, rail]), rect(0, 510, 334, 758));
  assert.deepEqual(largestClearMapRect(390, 815, [top, bottom, routePanel, rail]), rect(0, 440, 334, 758));
});

test('a bottom parked panel keeps the subject in the available area above it', () => {
  assert.deepEqual(largestClearMapRect(360, 480, [
    { left: 0, top: 200, right: 278, bottom: 440 },
    { left: 0, top: 440, right: 360, bottom: 480 },
  ]), { left: 0, top: 0, right: 360, bottom: 200 });
});

for (const selector of ['.pin-editor', '.selection-tools.is-annotation']) test(`when the favorites sheet is leaving, ${selector} owns the focus point`, async t => {
  const {visibleMapFocusOffset} = await import('../modules/map/visibleFocusArea.ts');
  const {favoritesViewportPaddingForMap} = await import('../modules/collections/favoritesViewportPadding.ts');
  const original = globalThis.window;
  globalThis.window = {innerWidth:390,innerHeight:857};
  t.after(() => { if (original) globalThis.window = original; else delete globalThis.window; });
  const rect = (l,t,r,b) => ({left:l,top:t,right:r,bottom:b,width:r-l,height:b-t});
  const element = bounds => ({closest:()=>null,getBoundingClientRect:()=>bounds,querySelector:()=>true});
  const editor = element(rect(16,55,275,496));
  const toolbar = element(rect(0,800,390,857));
  const exitingSheet = element(rect(0,-405,390,34));
  const host = {
    querySelector:query=>query===selector?editor:null,
    querySelectorAll:selector=>selector.includes('.home-topbar')?[toolbar]:[exitingSheet,editor],
  };
  const map = {clientWidth:390,clientHeight:857,closest:()=>host,getBoundingClientRect:()=>rect(0,0,390,857),
    ownerDocument:{defaultView:{getComputedStyle:()=>({})},querySelector:()=>exitingSheet, querySelectorAll:()=>[]}};
  assert.equal(favoritesViewportPaddingForMap(map),null);
  const [dx,dy]=visibleMapFocusOffset(map);
  assert.equal(dx,0);
  assert.ok(dy+857/2>510 && dy+857/2<796);
});
