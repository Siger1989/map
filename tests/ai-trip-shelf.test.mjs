import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { parseHTML } from 'linkedom';
import { guideLayers } from '../modules/aiTrip/guideLayers.ts';

test('guide title locates, arrow only expands, and station and route controls stay independent', async t => {
  const { window } = parseHTML('<html><body><div id="root"></div></body></html>');
  Object.assign(globalThis, { window, document: window.document, IS_REACT_ACT_ENVIRONMENT: true });
  let scrolled;
  window.HTMLElement.prototype.scrollIntoView = function () { scrolled = this; };
  await build({ entryPoints: ['modules/aiTrip/GuideShelf.tsx'], outdir: '.openai/trip-shelf-test', bundle: true, format: 'esm', platform: 'node', packages: 'external', jsx: 'automatic' });
  const React = await import('react');
  const { createRoot } = await import('react-dom/client');
  const { GuideShelf } = await import('../.openai/trip-shelf-test/GuideShelf.js');
  const root = createRoot(document.getElementById('root'));
  t.after(async () => React.act(async () => root.unmount()));

  const station = { id: 'guide-one-p', name: '翠湖公园', note: '沿湖散步，东门集合', visible: true };
  const lines = [{ id: 'route-one', name: '湖边路线' }, { id: 'route-two', name: '返程路线' }];
  let guide = { id: 'guide-one', title: '半日游', body: '一份完整的攻略', mode: 'line', createdAt: 1, visible: true, pending: [], preview: { pins: [station], lines } };
  let initial;
  const calls = [];
  const render = async (query = '') => React.act(async () => root.render(React.createElement(GuideShelf, {
    guides: guide ? [guide] : [], query, initial,
    onShare: item => calls.push(['share', item.id]),
    onLocate: (item, id) => calls.push(['locate', item.id, id]),
    onOpenPin: (item, id) => calls.push(['open', item.id, id]),
    onUpdate: (id, change) => { assert.equal(id, guide.id); guide = change(guide); },
  })));
  const click = async label => React.act(async () => {
    const button = [...document.querySelectorAll('button')].find(node => node.getAttribute('aria-label') === label || node.textContent.trim() === label);
    assert.ok(button, label);
    button.click();
  });
  const settleScroll = async () => new Promise(resolve => setTimeout(resolve, 100));

  await render();
  await click('展开攻略');
  await click('分享攻略');
  assert.deepEqual(calls.pop(), ['share', guide.id]);
  assert.deepEqual(calls, []);
  await click('收起攻略');
  assert.deepEqual(calls, []);
  await click('半日游');
  assert.deepEqual(calls, [['locate', 'guide-one', undefined]]);
  assert.ok(document.querySelector('.gshelf-pin-main'));

  await click('查看标记 翠湖公园');
  await click('定位到翠湖公园');
  assert.deepEqual(calls.slice(1), [
    ['open', 'guide-one', 'guide-one-p'],
    ['locate', 'guide-one', 'guide-one-p'],
  ]);
  await click('隐藏路线 湖边路线');
  await render();
  assert.deepEqual(guide.preview.lines.map(line => Boolean(line.hidden)), [true, false]);
  assert.deepEqual([...document.querySelectorAll('.gshelf-route-status')].map(node => node.textContent), ['已隐藏', '已显示']);
  await click('隐藏翠湖公园');
  await render();
  await click('隐藏整份攻略');
  await render();
  assert.deepEqual([...document.querySelectorAll('.gshelf-route-status')].map(node => node.textContent), ['已隐藏', '随攻略隐藏']);
  await click('显示路线 湖边路线');
  await render();
  assert.equal(guide.visible, false);
  assert.deepEqual([...document.querySelectorAll('.gshelf-route-status')].map(node => node.textContent), ['随攻略隐藏', '随攻略隐藏']);
  await click('隐藏路线 湖边路线');
  await render();
  await click('显示整份攻略');
  await render();
  assert.equal(guideLayers([guide]).preview.pins.length, 0);
  assert.deepEqual([...document.querySelectorAll('.gshelf-route-status')].map(node => node.textContent), ['已隐藏', '已显示']);
  assert.equal(calls.length, 3);
  await click('显示翠湖公园');
  await render('东门集合');
  assert.equal(guideLayers([guide]).preview.pins.length, 1);
  assert.match(document.body.textContent, /一份完整的攻略/);
  await render('不匹配');
  assert.match(document.body.textContent, /没有匹配/);

  initial = { id: guide.id, pinId: station.id };
  await render();
  await settleScroll();
  assert.equal(scrolled, document.querySelector('.gshelf-pin[data-selected="true"]'));
  assert.match(scrolled.textContent, /沿湖散步，东门集合/);
  assert.equal(calls.length, 3);

  await click('收起攻略');
  initial = { id: guide.id };
  await render();
  await settleScroll();
  assert.equal(scrolled, document.querySelector('.gshelf-card'));
  assert.ok(document.querySelector('.gshelf-pin-main'));
  assert.equal(calls.length, 3);

  const start = [102, 25];
  const end = [102.02, 25];
  const stored = { coordinates: [102.01, 25], metres: 2016, straight: true };
  const withDistance = { ...lines[0], hidden: true, segments: [[start, end]], guideLegs: [stored] };
  guide = { ...guide, visible: false, preview: {
    lines: [withDistance],
    pins: [{ ...station, coordinates: start }, { ...station, id: 'second', name: '终点', coordinates: end }],
  } };
  await render();
  assert.equal(document.querySelector('.gshelf-leg-name').textContent, '翠湖公园 → 终点');
  assert.equal(document.querySelector('.gshelf-leg-distance').textContent, '直线 2.016 公里');
  assert.equal(document.querySelector('.gshelf-route-status').textContent, '已隐藏');
  guide.preview.pins.pop();
  await render();
  assert.equal(document.querySelector('.gshelf-leg-name').textContent, '第 1 段');

  guide = { ...guide, id: 'trip-legacy', body: '', visible: true, preview: { pins: [station], lines } };
  initial = { id: guide.id };
  await render();
  await click('查看标记 翠湖公园');
  assert.deepEqual(calls.at(-1), ['open', 'trip-legacy', 'guide-one-p']);
  await click('隐藏路线 返程路线');
  await render();
  assert.equal(guide.preview.lines[1].hidden, true);
  await click('删除攻略');
  assert.match(document.querySelector('[role="alert"]').textContent, /原来的单独收藏会保留/);
  await click('取消');
  assert.ok(guide);
  await click('删除攻略');
  await click('确认删除');
  await render();
  assert.match(document.body.textContent, /还没有收藏攻略/);
});
