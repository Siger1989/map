import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { parseHTML } from 'linkedom';
import { makeGuideQr } from '../modules/aiTrip/guideQr.ts';
import { loadGuides } from '../modules/aiTrip/guides.ts';
import { makeRouteQr } from '../modules/routeShare/qrCodec.ts';

test('scan preview distinguishes guide and route, stores only after confirmation and rejects invalid input', async t => {
  const { window } = parseHTML('<html><body><div id="root"></div></body></html>');
  const storage = new Map();
  const localStorage = {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  };
  Object.assign(globalThis, {
    window, document: window.document, HTMLElement: window.HTMLElement, Event: window.Event,
    localStorage, IS_REACT_ACT_ENVIRONMENT: true,
  });
  await build({
    entryPoints: ['modules/routeShare/RouteQrReader.tsx'],
    outdir: '.openai/guide-read-test', bundle: true, platform: 'node',
    format: 'esm', packages: 'external', jsx: 'automatic',
  });
  const { RouteQrReader } = await import('../.openai/guide-read-test/RouteQrReader.js');
  const React = await import('react');
  const { createRoot } = await import('react-dom/client');
  const root = createRoot(document.getElementById('root'));
  t.after(() => React.act(async () => root.unmount()));
  const opened = [];
  const render = (initial, guides=[]) => React.act(async () => root.render(React.createElement(RouteQrReader, {
    key: initial+guides.length, initial, guides, onLoaded: () => assert.fail('unexpected track'),
    onGuideLoaded: guide => opened.push(guide.id), onClose: () => {},
  })));
  const points = [[102, 25], [102.01, 25.01]];
  const stops = points.map((coordinates,i) => ({name:'公园'+i, coordinates}));
  const original = {
    id:'guide-test',title:'一日游',body:'集合',mode:'pins',pending:[],visible:true,
    preview:{pins:stops.map(p=>({...p,note:'集合',visible:true})),lines:[]},
  };
  const guide = makeGuideQr(original);
  await render(guide.text, [original]);
  await React.act(async () => document.querySelector('.guide-import-preview button').click());
  assert.equal(opened.pop(),original.id);
  assert.equal(storage.size,0);
  await render(guide.text);
  assert.match(document.body.textContent,/公园0 → 公园1/);
  assert.equal(storage.size,0);
  const confirm = document.querySelector('.guide-import-preview button');
  await React.act(async () => confirm.click());
  await React.act(async () => confirm.click());
  assert.equal(loadGuides().length,1);
  assert.deepEqual(opened,[loadGuides()[0].id,loadGuides()[0].id]);
  await render(guide.text.slice(0,-8));
  assert.ok(document.querySelector('[role=alert]'));
  assert.equal(document.querySelector('.route-primary'),null);
  await render(makeRouteQr({
    name:'原有路线', mode:'auto', segments:[points],stops,distance:1500,duration:90,estimated:true,
  }).text);
  assert.match(document.body.textContent,/载入轨迹并查看详情/);
  assert.equal(document.querySelector('.guide-import-preview'),null);
  assert.equal(loadGuides().length,1);
});
