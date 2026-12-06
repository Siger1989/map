import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { parseHTML } from 'linkedom';
import { mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

async function setupDom(t) {
  const { window, document } = parseHTML(
    '<html><body><div class="observatory home-map"><div id="root"></div></div></body></html>',
  );
  let hidden = false;
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
  const original = new Map();
  for (const key of ['window', 'document', 'navigator', 'IS_REACT_ACT_ENVIRONMENT']) {
    original.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
  }
  Object.defineProperty(globalThis, 'window', { configurable: true, value: window });
  Object.defineProperty(globalThis, 'document', { configurable: true, value: document });
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { userAgent: 'gate-test' } });
  Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { configurable: true, value: true });
  t.after(() => {
    for (const [key, descriptor] of original) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });
  return {
    window,
    document,
    setHidden: value => {
      hidden = value;
    },
  };
}

test('permission gate prompts on start/resume, auto-starts when fixed, and tracks session once per non-critical set', async t => {
  const { window, document, setHidden } = await setupDom(t);
  const output = '.openai/recording-gate/bundle.mjs';
  await mkdir('.openai/recording-gate', { recursive: true });
  await build({
    stdin: {
      contents: `
        export { RecordingPanel } from './modules/outdoor/RecordingPanel.tsx';
        export { RecordingQuickAction } from './modules/outdoor/RecordingQuickAction.tsx';
        export { RecordingSystemSettings } from './modules/outdoor/RecordingSystemSettings.tsx';
        export { resetRecordingPermissionPromptSession } from './modules/outdoor/useRecordingPermissionGate.ts';
        export { RECORDING_SYSTEM_STATE_EVENT } from './modules/outdoor/recordingSystem.ts';
      `,
      resolveDir: process.cwd(),
      loader: 'tsx',
    },
    outfile: output,
    bundle: true,
    platform: 'node',
    format: 'esm',
    packages: 'external',
    plugins: [{
      name: 'recording-ui-stubs',
      setup(builder) {
        const stubs = {
          '../navigation/types': 'export const formatDistance = () => "0 m";',
          '../tracks/drawing': 'export const trackDistance = () => 0;',
          '../dataTransfer/xmlExport': 'export const exportGPX = () => "";',
          '../dataTransfer/download': 'export const saveFile = () => {};',
          './savedRecording': 'export const recordingTransfer = x => x; export const saveRecording = x => x;',
          './RecordingCompactSettings': 'export const RecordingCompactSettings = () => null;',
          './recordingConsole.css': '',
        };
        builder.onResolve({ filter: /.*/ }, args => {
          if (stubs[args.path] !== undefined) return { path: args.path, namespace: 'recording-ui-stub' };
        });
        builder.onLoad({ filter: /.*/, namespace: 'recording-ui-stub' }, args => ({
          contents: stubs[args.path],
          loader: 'js',
        }));
      },
    }],
  });

  const React = await import('react');
  const { createRoot } = await import('react-dom/client');
  const mod = await import(`${pathToFileURL(`${process.cwd()}/${output}`).href}?v=${Date.now()}`);
  const {
    RecordingPanel,
    RecordingQuickAction,
    RecordingSystemSettings,
    resetRecordingPermissionPromptSession,
    RECORDING_SYSTEM_STATE_EVENT,
  } = mod;

  const host = document.getElementById('root');
  const root = createRoot(host);
  t.after(async () => {
    try {
      await React.act(async () => root.unmount());
    } catch {}
  });

  const commands = [];
  const makeRecorder = (phase = 'idle') => ({
    record: { id: 'r1', phase, startedAt: 1000, segments: [], error: '' },
    native: true,
    command: action => commands.push(action),
    finish: async () => null,
    finishing: false,
    preferences: { maximum: 30, supported: true, pending: false, error: '', update: () => {} },
    qualityNote: '',
    appearance: { style: { color: '#eab308', width: 2, opacity: 1 }, error: '', update: () => {} },
    sampling: {
      policy: {
        mode: 'standard',
        intervalSeconds: 4,
        distanceMetres: 5,
        stationarySeconds: 30,
        adaptive: false,
        distanceOnly: false,
        recordOnNavigation: false,
      },
      supported: true,
      pending: false,
      error: '',
      update: () => {},
    },
  });

  // 1. Without native ShantuRecordingSystem bridge, starts immediately with no prompt.
  resetRecordingPermissionPromptSession();
  await React.act(async () =>
    root.render(React.createElement(RecordingQuickAction, { recorder: makeRecorder('idle'), onDetails: () => {} })),
  );
  await React.act(async () => {
    host.querySelector('.home-recording-toggle').click();
  });
  assert.deepEqual(commands, ['start']);
  assert.equal(document.querySelector('.record-perm-dialog'), null);

  // 2. With native bridge + non-critical missing items: prompts once, opens settings without closing, auto-starts when fixed.
  commands.length = 0;
  resetRecordingPermissionPromptSession();
  let systemState = {
    preciseLocation: true,
    systemLocation: true,
    notifications: true,
    batteryUnrestricted: false,
    batterySaver: false,
    backgroundRestricted: false,
    backgroundLocation: false,
  };
  const opened = [];
  window.ShantuRecordingSystem = {
    state: () => JSON.stringify(systemState),
    takeOpenRecording: () => false,
    openSettings: setting => opened.push(setting),
    addTile: () => {},
  };

  await React.act(async () =>
    root.render(React.createElement(RecordingQuickAction, { recorder: makeRecorder('idle'), onDetails: () => {} })),
  );
  await React.act(async () => {
    host.querySelector('.home-recording-toggle').click();
  });
  assert.deepEqual(commands, []);
  const dialog = document.querySelector('.record-perm-dialog');
  assert.ok(dialog);
  assert.ok(dialog.textContent.includes('关闭电池优化'));
  assert.ok(dialog.textContent.includes('后台定位始终允许'));

  // Clicking settings button opens setting and leaves prompt open.
  const batteryBtn = Array.from(dialog.querySelectorAll('button')).find(b => b.textContent === '关闭电池优化');
  await React.act(async () => batteryBtn.click());
  assert.deepEqual(opened, ['battery']);
  assert.ok(document.querySelector('.record-perm-dialog'));

  // Returning to app with all fixed auto-closes prompt and starts recording.
  systemState = { ...systemState, batteryUnrestricted: true, backgroundLocation: true };
  setHidden(false);
  await React.act(async () => {
    document.dispatchEvent(new window.Event('visibilitychange'));
  });
  assert.equal(document.querySelector('.record-perm-dialog'), null);
  assert.deepEqual(commands, ['start']);

  // 3. Dismissing non-critical missing set with 仍然开始 suppresses second prompt for the same set,
  //    but preciseLocation/systemLocation always prompt.
  commands.length = 0;
  resetRecordingPermissionPromptSession();
  systemState = { ...systemState, batteryUnrestricted: false };
  await React.act(async () => {
    window.dispatchEvent(new window.Event(RECORDING_SYSTEM_STATE_EVENT));
  });
  await React.act(async () =>
    root.render(React.createElement(RecordingPanel, {
      recorder: makeRecorder('paused'),
      points: [],
      onShow: () => {},
      onSavedTrack: () => {},
      onTrackRemapped: async () => {},
      onPhotos: () => {},
      onMarkCurrent: () => '',
      locationStatus: '定位就绪',
    })),
  );
  assert.ok(host.querySelector('.record-system-warn'));
  assert.ok(host.querySelector('.record-system-warn').textContent.includes('权限不足，锁屏可能中断记录：'));

  const resumeBtn = Array.from(host.querySelectorAll('button')).find(b => b.textContent.includes('继续'));
  await React.act(async () => resumeBtn.click());
  assert.ok(document.querySelector('.record-perm-dialog'));
  const proceedBtn = Array.from(document.querySelector('.record-perm-dialog').querySelectorAll('button'))
    .find(b => b.textContent === '仍然开始');
  await React.act(async () => proceedBtn.click());
  assert.deepEqual(commands, ['resume']);
  assert.equal(document.querySelector('.record-perm-dialog'), null);

  // Second tap with same non-critical set does not prompt again.
  await React.act(async () => resumeBtn.click());
  assert.equal(document.querySelector('.record-perm-dialog'), null);
  assert.deepEqual(commands, ['resume', 'resume']);

  // Critical missing item (preciseLocation: false) always prompts even after proceed/cancel.
  systemState = { ...systemState, preciseLocation: false };
  await React.act(async () => {
    window.dispatchEvent(new window.Event(RECORDING_SYSTEM_STATE_EVENT));
  });
  await React.act(async () => resumeBtn.click());
  assert.ok(document.querySelector('.record-perm-dialog'));
  const cancelBtn = Array.from(document.querySelector('.record-perm-dialog').querySelectorAll('button'))
    .find(b => b.textContent === '取消');
  await React.act(async () => cancelBtn.click());
  assert.equal(commands.length, 2);
  await React.act(async () => resumeBtn.click());
  assert.ok(document.querySelector('.record-perm-dialog'));
  const cancelBtn2 = Array.from(document.querySelector('.record-perm-dialog').querySelectorAll('button'))
    .find(b => b.textContent === '取消');
  await React.act(async () => cancelBtn2.click());

  // 4. Finished phase hides the RecordingPanel warning banner.
  await React.act(async () =>
    root.render(React.createElement(RecordingPanel, {
      recorder: makeRecorder('finished'),
      points: [],
      onShow: () => {},
      onSavedTrack: () => {},
      onTrackRemapped: async () => {},
      onPhotos: () => {},
      onMarkCurrent: () => '',
      locationStatus: '定位就绪',
    })),
  );
  assert.equal(host.querySelector('.record-system-warn'), null);

  // 5. RecordingSystemSettings displays backgroundLocation row & updated battery/help copy.
  await React.act(async () =>
    root.render(React.createElement(RecordingSystemSettings)),
  );
  const details = host.querySelector('.record-group-system');
  details.open = true;
  await React.act(async () => {
    details.dispatchEvent(new window.Event('toggle'));
  });
  assert.ok(details.textContent.includes('后台定位 · 始终允许'));
  assert.ok(details.textContent.includes('关闭电池优化'));
  assert.ok(details.textContent.includes('锁屏断记录时：关闭电池优化、后台定位选「始终允许」，并在手机管家里允许山兔后台活动/自启动。'));

  // 6. OEM unacked/freeze prompt shows brand hint, jumps to backgroundKeepalive, and auto-starts on return.
  commands.length = 0;
  opened.length = 0;
  resetRecordingPermissionPromptSession();
  systemState = {
    preciseLocation: true,
    systemLocation: true,
    notifications: true,
    batteryUnrestricted: true,
    batterySaver: false,
    backgroundRestricted: false,
    backgroundLocation: true,
    deviceBrand: 'oppo',
    deviceBrandLabel: 'OPPO / 一加 / 真我',
    oemKeepaliveRequired: true,
    oemKeepaliveAcknowledged: false,
    oemKeepaliveHint: '进「耗电管理」开启「允许完全后台行为」（勿选智能限制），并开启「允许自启动」',
    hasAutostartShortcut: true,
    backgroundFreezeDetected: true,
    backgroundFreezeGapSeconds: 1800,
  };
  await React.act(async () => {
    window.dispatchEvent(new window.Event(RECORDING_SYSTEM_STATE_EVENT));
  });
  await React.act(async () =>
    root.render(React.createElement(RecordingQuickAction, { recorder: makeRecorder('idle'), onDetails: () => {} })),
  );
  await React.act(async () => {
    host.querySelector('.home-recording-toggle').click();
  });
  assert.deepEqual(commands, []);
  const oemDialog = document.querySelector('.record-perm-dialog');
  assert.ok(oemDialog);
  assert.ok(oemDialog.textContent.includes('检测到后台曾被冻结约 30 分钟'));
  assert.ok(oemDialog.textContent.includes('允许完全后台行为'));
  const oemBtn = Array.from(oemDialog.querySelectorAll('button')).find(b => b.textContent === '去设置防冻结');
  assert.ok(oemBtn);
  await React.act(async () => oemBtn.click());
  assert.deepEqual(opened, ['backgroundKeepalive']);

  systemState = { ...systemState, oemKeepaliveAcknowledged: true, backgroundFreezeDetected: false };
  setHidden(false);
  await React.act(async () => {
    document.dispatchEvent(new window.Event('visibilitychange'));
  });
  assert.equal(document.querySelector('.record-perm-dialog'), null);
  assert.deepEqual(commands, ['start']);

  await React.act(async () =>
    root.render(React.createElement(RecordingSystemSettings)),
  );
  const oemDetails = host.querySelector('.record-group-system');
  assert.ok(oemDetails.textContent.includes('OPPO / 一加 / 真我后台防冻结 · 已确认'));
  assert.ok(oemDetails.textContent.includes('自启动 / 手机管家'));
  const autostartBtn = Array.from(oemDetails.querySelectorAll('button')).find(b => b.textContent === '去开启');
  assert.ok(autostartBtn);
  await React.act(async () => autostartBtn.click());
  assert.deepEqual(opened, ['backgroundKeepalive', 'autostart']);
});
