import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';
import { readFile } from 'node:fs/promises';
import { parseHTML } from 'linkedom';

test('navigation card and route summary expose first-person camera and route preview interactions', async (t) => {
  const { window } = parseHTML('<html><body><div id="root"></div></body></html>');
  Object.assign(globalThis, {
    window,
    document: window.document,
    HTMLElement: window.HTMLElement,
    IS_REACT_ACT_ENVIRONMENT: true,
  });
  globalThis.ResizeObserver = class {
    observe() {}
    disconnect() {}
  };
  const output = '.openai/forward-navigation-ui-test';
  await mkdir(output, { recursive: true });
  await build({
    entryPoints: {
      GuidanceCard: 'modules/guidance/GuidanceCard.tsx',
      RouteResultSummary: 'modules/navigation/RouteResultSummary.tsx',
    },
    outdir: output,
    entryNames: '[name]',
    bundle: true,
    platform: 'node',
    format: 'esm',
    packages: 'external',
    jsx: 'automatic',
    loader: { '.css': 'empty' },
    plugins: [{
      name: 'forward-navigation-component-fixtures',
      setup(builder) {
        builder.onResolve({ filter: /RouteProviderNote/ }, () => ({ path: 'provider-note', namespace: 'fixture' }));
        builder.onResolve({ filter: /RouteElevationSummary/ }, () => ({ path: 'elevation-summary', namespace: 'fixture' }));
        builder.onLoad({ filter: /.*/, namespace: 'fixture' }, (args) => ({
          contents: args.path === 'provider-note'
            ? `export function RouteProviderNote() { return null; }`
            : `export function RouteElevationSummary() { return null; }`,
        }));
      },
    }],
  });

  const React = await import('react');
  const { createRoot } = await import('react-dom/client');
  const { GuidanceCard } = await import('../.openai/forward-navigation-ui-test/GuidanceCard.js');
  const { RouteResultSummary } = await import('../.openai/forward-navigation-ui-test/RouteResultSummary.js');
  const host = document.getElementById('root');
  const root = createRoot(host);
  const route = {
    coordinates: [[104, 30], [104.001, 30.001]],
    distance: 1000,
    duration: 300,
    mode: 'pedestrian',
    steps: [
      { instruction: '沿路线前进', distance: 400, duration: 100 },
      { instruction: '向右转', distance: 600, duration: 200 },
    ],
    stops: [{ name: '起点', coordinates: [104, 30] }, { name: '终点', coordinates: [104.001, 30.001] }],
    createdAt: 1,
  };
  const session = {
    route,
    originalRoute: route,
    departurePending: false,
    departureLength: 0,
    departureRoute: null,
    path: { points: route.coordinates, cumulative: [0, 147], length: 147 },
    checkpoints: [],
    nextCheckpoint: 0,
    startedAt: 1,
    travelled: 0,
    progress: 0,
    offset: 0,
    last: null,
    anchor: null,
    quality: '',
    gap: false,
    offRoute: false,
    offSince: null,
    arriveSince: null,
    arrived: false,
  };
  const guidance = {
    session,
    instruction: { distance: 500, text: '沿路线前进' },
    remaining: 1000,
    error: '',
    loading: false,
    online: true,
    replan() {},
    retry() {},
    rejoining: false,
    replaning: false,
  };
  const firstPersonCalls = [];
  let cameraMode = 'forward';
  const cardProps = () => ({
    guidance,
    onStop() {},
    onFollow() {},
    onShow() {},
    following: false,
    compact: true,
    onFirstPerson() { firstPersonCalls.push('first-person'); },
    cameraMode,
  });

  t.after(async () => {
    await React.act(async () => root.unmount());
    for (const key of ['window', 'document', 'HTMLElement', 'ResizeObserver', 'IS_REACT_ACT_ENVIRONMENT']) delete globalThis[key];
  });

  await React.act(async () => root.render(React.createElement(GuidanceCard, { ...cardProps(), cameraMode: undefined })));
  assert.equal(host.querySelector('.guidance-compact-primary'), null, 'ordinary navigation defaults to a clear top view');
  assert.equal(host.querySelector('.guidance-cockpit-dock'), null, 'top view does not render the forward cockpit dock');
  assert.equal(host.querySelector('.guidance-compass-tape')?.getAttribute('data-compact'), 'true', 'collapsed top navigation renders compact compass strip');
  assert.equal(host.querySelector('.guidance-header-actions .guidance-view-toggle')?.textContent, '第一人称', 'the collapsed header exposes the clear 第一人称 toggle');
  assert.equal(host.querySelector('.guidance-header-actions .guidance-header-stop')?.textContent, '结束');
  assert.equal(host.querySelector('.guidance-header-actions .guidance-expand')?.getAttribute('aria-label'), '展开导航详情');
  assert.match(host.querySelector('.guidance-follow-status')?.textContent, /回位/);
  await React.act(async () => root.render(React.createElement(GuidanceCard, {
    ...cardProps(),
    bearing: 18,
    altitudeMetres: 1420,
    slopePercent: 6.4,
    remainingDurationSec: 4500,
  })));
  assert.equal(host.querySelector('.guidance-card')?.getAttribute('data-cockpit'), 'forward');
  assert.equal(host.querySelector('.guidance-cockpit-headline')?.textContent, '前方 500米 · 沿路线前进 · 距终点 1.0 公里');
  assert.equal(host.querySelector('.guidance-compass-notch')?.textContent, '▾');
  assert.equal(host.querySelector('.guidance-compass-readout')?.textContent, '018°');
  assert.equal(host.querySelector('[data-north="true"] .guidance-compass-tick-label')?.textContent, 'N');
  assert.equal(host.querySelector('.guidance-cockpit-waypoint')?.textContent, '终点1.0 公里');
  assert.deepEqual(
    [...host.querySelectorAll('.guidance-cockpit-telemetry > div')].map((col) => `${col.querySelector('small')?.textContent}:${col.querySelector('strong')?.textContent}`),
    ['坡度:+6%', '海拔:1420m', '预计:1h 15m'],
  );
  assert.equal(host.querySelector('.guidance-cockpit-actions .guidance-cockpit-view')?.textContent, '切回俯视', 'cockpit dock offers a clean 切回俯视 button');
  assert.equal(host.querySelector('.guidance-cockpit-actions .guidance-cockpit-stop')?.textContent, '结束');
  assert.ok(host.querySelector('.guidance-actions button:last-child'), 'secondary navigation actions remain available in details');

  await React.act(async () => root.render(React.createElement(GuidanceCard, { ...cardProps(), cameraMode: 'top', following: true })));
  assert.match(host.querySelector('.guidance-follow-status')?.textContent, /步行/);
  session.last = { coordinates: [104.001, 30], accuracy: 8, timestamp: Date.now() };
  session.offset = 20;
  guidance.remaining = 700;
  await React.act(async () => root.render(React.createElement(GuidanceCard, { ...cardProps(), cameraMode: 'top' })));
  assert.match(host.textContent, /距规划线约20 米 · 尚未确认偏航/);
  assert.equal(session.offRoute, false, 'nearby-road information must not declare confirmed deviation');
  for (const source of ['network', 'ip']) {
    session.last = {
      coordinates: [104.001, 30], accuracy: 8, timestamp: Date.now(),
      ...(source === 'network' ? { source: 'network' } : { provider: 'ip' }),
    };
    await React.act(async () => root.render(React.createElement(GuidanceCard, { ...cardProps(), cameraMode: 'top' })));
  }
  session.last = { coordinates: [104.001, 30], accuracy: 8, timestamp: Date.now(), source: 'gps' };
  await React.act(async () => root.render(React.createElement(GuidanceCard, { ...cardProps(), cameraMode: 'top' })));
  session.quality = '定位精度不足';
  await React.act(async () => root.render(React.createElement(GuidanceCard, { ...cardProps(), cameraMode: 'top' })));
  assert.doesNotMatch(host.textContent, /距规划线约20/);
  session.quality = ''; session.offset = 0;
  await React.act(async () => root.render(React.createElement(GuidanceCard, cardProps())));
  assert.equal(host.querySelector('[aria-label*="路书"]'), null, 'the original roadbook entry is absent');
  assert.doesNotMatch(host.textContent, /路书/);
  assert.equal(host.querySelector('[data-position-assessment]'), null, 'assessments do not replace the label unless the nearby-offset state is valid');
  session.offset = 20;
  await React.act(async () => root.render(React.createElement(GuidanceCard, {
    ...cardProps(), cameraMode: 'top', positionAssessment: { kind: 'parallel', message: '位置在平行道路，尚未确认偏航' },
  })));
  assert.equal(host.querySelector('[data-position-assessment="parallel"]')?.textContent, '位置在平行道路，尚未确认偏航');
  assert.equal(host.querySelector('[role="note"]'), null, 'the reference explanation is available in expanded details');
  session.positionAssessment = { kind: 'uncertain', message: '正在确认位置' };
  await React.act(async () => root.render(React.createElement(GuidanceCard, { ...cardProps(), cameraMode: 'top' })));
  assert.equal(host.querySelector('[data-position-assessment="uncertain"]')?.textContent, '正在确认位置', 'the session assessment is used when the prop is absent');
  assert.equal(host.querySelector('[role="note"]'), null);
  session.positionAssessment = { kind: 'away', message: '正在远离规划线 · 待确认偏航', allowReference: false };
  await React.act(async () => root.render(React.createElement(GuidanceCard, { ...cardProps(), cameraMode: 'top' })));
  assert.equal(host.querySelector('[data-position-assessment="away"]')?.textContent, '正在远离规划线 · 待确认偏航');
  assert.equal(host.querySelector('[role="note"]'), null, 'away motion suppresses the yellow direction-reference note');
  delete session.positionAssessment;
  session.offset = 0;
  await React.act(async () => root.render(React.createElement(GuidanceCard, cardProps())));
  assert.equal(host.querySelector('.guidance-cockpit-actions .guidance-cockpit-view')?.textContent, '切回俯视');
  assert.equal(host.querySelector('.guidance-cockpit-top .guidance-expand')?.getAttribute('aria-label'), '展开导航详情');
  await React.act(async () => host.querySelector('[aria-label="展开导航详情"]').click());
  assert.equal(host.querySelector('.guidance-card')?.getAttribute('data-cockpit'), null, 'expanding forward view reveals the detailed card');
  assert.equal(host.querySelector('.guidance-compass-tape')?.getAttribute('data-compact'), 'false', 'expanded card keeps compass strip aligned across states');
  assert.deepEqual(
    [...host.querySelectorAll('.guidance-header-actions button')].map((button) => button.getAttribute('aria-label') || button.textContent),
    ['切换俯视视角', '结束导航', '收起导航详情'],
  );
  await React.act(async () => host.querySelector('.guidance-header-actions .guidance-view-toggle').click());
  assert.deepEqual(firstPersonCalls, ['first-person'], 'the header toggle calls the first-person callback to switch back to top view');
  await React.act(async () => host.querySelector('[aria-label="收起导航详情"]').click());
  await React.act(async () => root.render(React.createElement(GuidanceCard, {
    ...cardProps(), viewNotice: '第一人称路线预览 · 非定位导航，等待准确定位',
  })));
  assert.equal(host.querySelector('.guidance-cockpit-headline')?.textContent, '前方 500米 · 沿路线前进 · 距终点 700 米', 'view notices do not clutter the collapsed forward cockpit headline');
  await React.act(async () => root.render(React.createElement(GuidanceCard, {
    ...cardProps(), cameraMode: 'top', viewNotice: '第一人称路线预览 · 非定位导航，等待准确定位',
  })));
  assert.equal(host.querySelector('.guidance-inline-status')?.textContent, '第一人称路线预览 · 非定位导航，等待准确定位');
  await React.act(async () => root.render(React.createElement(GuidanceCard, {
    ...cardProps(), cameraMode: 'top', guidance: { ...guidance, session: { ...session, quality: '定位精度不足' } },
    viewNotice: '第一人称路线预览 · 非定位导航，等待准确定位',
  })));
  assert.equal(host.querySelector('.guidance-inline-status')?.textContent, '定位精度不足', 'GPS quality takes priority over the auxiliary view notice');

  await React.act(async () => root.render(React.createElement(GuidanceCard, { ...cardProps(), speedKmh: 5.2 })));
  assert.deepEqual(
    [...host.querySelectorAll('.guidance-cockpit-telemetry > div')].map((col) => `${col.querySelector('small')?.textContent}:${col.querySelector('strong')?.textContent}`),
    ['速度:5 km/h', '剩余:700 米', '预计:4 分钟'],
  );
  let topOption = host.querySelector('.guidance-cockpit-actions .guidance-cockpit-view');
  assert.equal(topOption?.textContent, '切回俯视');
  await React.act(async () => topOption.click());
  assert.equal(firstPersonCalls.length, 2, 'the cockpit button requests returning to top view');
  cameraMode = 'top';
  await React.act(async () => root.render(React.createElement(GuidanceCard, cardProps())));
  assert.equal(host.querySelector('.guidance-header-actions .guidance-view-toggle')?.textContent, '第一人称');
  assert.equal(host.querySelector('.guidance-compass-tape')?.getAttribute('data-compact'), 'true');
  assert.equal(host.querySelector('.guidance-compact-primary'), null, 'top view has no direction panel');
  assert.equal(host.querySelector('.guidance-cockpit-dock'), null, 'top view has no cockpit dock');
  assert.equal(host.querySelector('.guidance-trip-summary'), null, 'no bottom metrics overlay in either mode');
  await React.act(async () => host.querySelector('[aria-label="展开导航详情"]').click());
  assert.equal(host.querySelector('.guidance-card')?.getAttribute('data-expanded'), 'true');
  assert.equal(host.querySelector('.guidance-compass-tape')?.getAttribute('data-compact'), 'false');
  const forwardOption = host.querySelector('.guidance-header-actions .guidance-view-toggle');
  assert.equal(forwardOption?.textContent, '第一人称');
  await React.act(async () => forwardOption.click());
  assert.equal(firstPersonCalls.length, 3, 'the same first-layer toggle requests forward view');
  assert.equal(host.querySelector('.guidance-card')?.getAttribute('data-expanded'), 'false', 'switching from expanded top view to forward view auto-collapses into the clean cockpit');
  cameraMode = 'forward';
  await React.act(async () => root.render(React.createElement(GuidanceCard, cardProps())));
  assert.equal(host.querySelector('.guidance-card')?.getAttribute('data-cockpit'), 'forward');

  const css = await readFile('modules/guidance/guidance.css', 'utf8');
  assert.match(css, /\.guidance-card \.guidance-heading-row button\s*\{[^}]*min-width:\s*30px;[^}]*height:\s*30px;[^}]*min-height:\s*30px;/s);
  assert.match(css, /\.guidance-content\s*\{[\s\S]*?overflow:\s*auto;/);
  assert.match(css, /\.guidance-card\s*\{[\s\S]*?overflow:hidden;/);
  assert.match(css, /\.guidance-card\s*\{[^}]*width:min\(300px/s);
  assert.match(css, /--normal-nav-rail-top:\s*calc\(var\(--home-top\) \+ var\(--home-header-height\) \+ 4px/);
  assert.doesNotMatch(css, /background:\s*#204da8/i, 'first-person mode does not recolour the whole card blue');
  assert.match(css, /\.guidance-compact-context[\s\S]*?\.navigation-telemetry--compact/, 'compact telemetry is styled within the shared card context');
  assert.doesNotMatch(css, /\.global-focus-lock\s*\{/);

  guidance.instruction = null;
  guidance.remaining = 27600;
  await React.act(async () => root.render(React.createElement(GuidanceCard, cardProps())));
  assert.equal(host.querySelector('.guidance-cockpit-headline')?.textContent, '距终点 27.6 公里', 'missing turn data shows target distance cleanly');
  assert.equal(host.querySelector('.guidance-cockpit-waypoint')?.textContent, '终点27.6 公里');
  guidance.instruction = { distance: 27600, text: '沿路线前进' };
  await React.act(async () => root.render(React.createElement(GuidanceCard, cardProps())));
  assert.equal(host.querySelector('.guidance-cockpit-headline')?.textContent, '距终点 27.6 公里', 'an all-route straight instruction is not presented as a useful next turn');
  guidance.instruction = { distance: 27600, text: '到达终点' };
  await React.act(async () => root.render(React.createElement(GuidanceCard, cardProps())));
  assert.equal(host.querySelector('.guidance-cockpit-headline')?.textContent, '距终点 27.6 公里', 'arrival-distance text also falls back to a clearly labeled route target');

  const previewEvents = [];
  const modeEvents = [];
  const summaryProps = (previewMode = null) => ({
    route,
    start: { name: '路线起点' },
    end: { name: '路线终点' },
    mode: 'pedestrian',
    loading: false,
    planningError: '',
    onModeChange(mode) { modeEvents.push(mode); },
    onSwap() {},
    onShow() {},
    onEdit() {},
    onSave() {},
    onShare() {},
    onStartNavigation() { previewEvents.push('start'); },
    navigating: false,
    guidanceError: '',
    saveMessage: '',
    previewMode,
    onPreview() { previewEvents.push('preview'); },
    onPreviewTopDown() { previewEvents.push('toggle'); },
    onExitPreview() { previewEvents.push('exit'); },
  });

  await React.act(async () => root.render(React.createElement(RouteResultSummary, summaryProps(null))));
  await React.act(async () => root.render(React.createElement(RouteResultSummary, { ...summaryProps(null), planningPositionStatus: '网络估算位置，精度约±220米' })));
  assert.match(host.querySelector('.route-summary-position-note')?.textContent, /220米/, 'the completed summary retains estimated origin precision');
  await React.act(async () => root.render(React.createElement(RouteResultSummary, summaryProps(null))));
  const detailsDialog = () => document.querySelector('[role="dialog"][aria-label="路线详情"]');
  assert.equal(detailsDialog(), null, 'details are loaded on demand');
  assert.equal(host.querySelectorAll('.route-summary-modes button').length, 4, 'all travel modes are directly available on the first page');
  assert.equal(host.querySelector('.route-summary-modes button[aria-pressed="true"]').textContent, '步行');
  await React.act(async () => host.querySelector('.route-summary-modes button[aria-label="驾车"]').click());
  assert.deepEqual(modeEvents, ['auto'], 'first-level mode action calls the existing planning callback');
  await React.act(async () => host.querySelector('.route-summary-modes button[aria-label="步行"]').click());
  assert.deepEqual(modeEvents, ['auto'], 'clicking the current mode does not replan');
  await React.act(async () => root.render(React.createElement(RouteResultSummary, { ...summaryProps(null), loading: true })));
  assert.ok([...host.querySelectorAll('.route-summary-modes button')].every(button => button.disabled), 'mode switching is locked during replanning');
  await React.act(async () => root.render(React.createElement(RouteResultSummary, summaryProps(null))));
  const actionButtons = () => [...host.querySelectorAll('nav[aria-label="路线操作"] button')].map(button => button.textContent);
  assert.deepEqual(actionButtons().slice(0, 6), ['开始导航', '看全程', '编辑', '路线详情', '轨迹模拟', '分享']);
  assert.ok(actionButtons().includes('第一人称预览'), 'first-person preview is directly available');
  assert.ok(!actionButtons().includes('更多'), 'overview and actions are one surface');
  await React.act(async () => host.querySelector('[aria-haspopup="dialog"]').click());
  assert.ok(detailsDialog(), 'route details can be opened before preview');
  assert.ok(detailsDialog().querySelector('[aria-label="起终点"]'), 'details show route endpoints');
  assert.equal(host.querySelectorAll('.route-summary-modes').length, 1, 'details keep the original mode row');
  assert.ok(actionButtons().includes('开始导航'), 'details preserve the main action');
  await React.act(async () => detailsDialog().querySelector('.route-back').click());
  await React.act(async () => [...host.querySelectorAll('nav[aria-label="路线操作"] button')].find((button) => button.textContent === '第一人称预览').click());
  assert.deepEqual(previewEvents, ['preview'], 'starting preview calls onPreview');

  await React.act(async () => root.render(React.createElement(RouteResultSummary, summaryProps('forward'))));
  assert.match(host.querySelector('[role="status"]').textContent, /路线预览（第一人称）· 非定位导航/);
  assert.ok(host.querySelector('[role="status"]').textContent.includes('非定位导航'), 'preview clearly stays outside location navigation');
  assert.equal(host.querySelector('.route-summary-metrics'), null, 'preview unmounts route metrics');
  assert.equal(detailsDialog(), null, 'preview unmounts the route details dialog');
  assert.equal(host.querySelector('button.is-primary')?.textContent, '开始导航', 'preview retains the navigation action');
  await React.act(async () => host.querySelector('button.is-primary').click());
  assert.deepEqual(previewEvents, ['preview', 'start'], 'preview navigation calls onStartNavigation');
  assert.equal([...host.querySelectorAll('.route-preview-actions button')][0].textContent, '俯视');
  await React.act(async () => [...host.querySelectorAll('.route-preview-actions button')][0].click());
  assert.deepEqual(previewEvents, ['preview', 'start', 'toggle']);

  await React.act(async () => root.render(React.createElement(RouteResultSummary, summaryProps('top'))));
  assert.match(host.querySelector('[role="status"]').textContent, /路线预览（俯视）· 非定位导航/);
  assert.equal([...host.querySelectorAll('.route-preview-actions button')][0].textContent, '第一人称');
  await React.act(async () => [...host.querySelectorAll('.route-preview-actions button')][0].click());
  await React.act(async () => [...host.querySelectorAll('.route-preview-actions button')][1].click());
  assert.deepEqual(previewEvents, ['preview', 'start', 'toggle', 'toggle', 'exit']);

  await React.act(async () => root.render(React.createElement(RouteResultSummary, summaryProps(null))));
  assert.ok(host.querySelector('.route-summary-metrics'), 'exiting preview restores the route metrics');
  assert.ok(actionButtons().includes('收藏'), 'exiting preview restores the same operation grid');
  assert.equal(host.querySelectorAll('.route-summary-modes button').length, 4, 'exiting preview restores direct travel modes');
  assert.ok(detailsDialog()?.parentElement.hidden, 'exiting preview returns to the overview');
});
