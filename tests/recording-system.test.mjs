import test from 'node:test';
import assert from 'node:assert/strict';
import {
  missingRecordingPermissions,
  readRecordingSystem,
} from '../modules/outdoor/recordingSystem.ts';
import { staleRecordingNote } from '../modules/outdoor/recordingStale.ts';
import { emptyRecording } from '../modules/outdoor/recording.ts';

const allOk = {
  preciseLocation: true,
  systemLocation: true,
  notifications: true,
  batteryUnrestricted: true,
  batterySaver: false,
  backgroundRestricted: false,
  backgroundLocation: true,
};

test('readRecordingSystem accepts payloads with and without backgroundLocation', () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const setPayload = payload => {
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        ShantuRecordingSystem: {
          state: () => JSON.stringify(payload),
          takeOpenRecording: () => false,
          openSettings: () => {},
          addTile: () => {},
        },
      },
    });
  };
  try {
    const legacy = {
      preciseLocation: true,
      systemLocation: true,
      notifications: true,
      batteryUnrestricted: false,
      batterySaver: false,
      backgroundRestricted: false,
    };
    setPayload(legacy);
    const readLegacy = readRecordingSystem();
    assert.ok(readLegacy);
    assert.equal(readLegacy.backgroundLocation, undefined);
    assert.equal(readLegacy.batteryUnrestricted, false);

    setPayload({ ...legacy, backgroundLocation: null });
    const readNull = readRecordingSystem();
    assert.ok(readNull);
    assert.equal(readNull.backgroundLocation, undefined);

    setPayload({ ...legacy, backgroundLocation: false });
    const readWithBg = readRecordingSystem();
    assert.ok(readWithBg);
    assert.equal(readWithBg.backgroundLocation, false);

    setPayload({ ...legacy, backgroundLocation: 'always' });
    assert.equal(readRecordingSystem(), null);
  } finally {
    if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
    else delete globalThis.window;
  }
});

test('missingRecordingPermissions returns priority-ordered issues across all states', () => {
  assert.deepEqual(missingRecordingPermissions(null), []);
  assert.deepEqual(missingRecordingPermissions(allOk), []);

  const legacyOk = { ...allOk };
  delete legacyOk.backgroundLocation;
  assert.deepEqual(missingRecordingPermissions(legacyOk), []);

  const cases = [
    ['preciseLocation', { ...allOk, preciseLocation: false }, '精确定位未允许', '去授权', 'permissions', true],
    ['systemLocation', { ...allOk, systemLocation: false }, '系统定位已关闭', '打开定位', 'location', true],
    ['notifications', { ...allOk, notifications: false }, '记录通知已关闭', '打开通知', 'notifications', false],
    ['batteryUnrestricted', { ...allOk, batteryUnrestricted: false }, '', '关闭电池优化', 'battery', false],
    ['backgroundLocation', { ...allOk, backgroundLocation: false }, '', '后台定位始终允许', 'backgroundLocation', false],
    ['backgroundRestricted', { ...allOk, backgroundRestricted: true }, '后台运行受限制', '应用设置', 'permissions', false],
  ];
  for (const [key, state, label, actionLabel, setting, critical] of cases) {
    assert.deepEqual(missingRecordingPermissions(state), [
      { key, label, actionLabel, setting, critical },
    ]);
  }

  const allMissing = {
    preciseLocation: false,
    systemLocation: false,
    notifications: false,
    batteryUnrestricted: false,
    batterySaver: false,
    backgroundRestricted: true,
    backgroundLocation: false,
  };
  assert.deepEqual(
    missingRecordingPermissions(allMissing).map(i => i.key),
    [
      'preciseLocation',
      'systemLocation',
      'notifications',
      'batteryUnrestricted',
      'backgroundLocation',
      'backgroundRestricted',
    ],
  );
});

test('missingRecordingPermissions handles OEM keepalive ack, stock Android, and freeze detection', () => {
  assert.deepEqual(
    missingRecordingPermissions({
      ...allOk,
      deviceBrand: 'other',
      deviceBrandLabel: '系统后台',
      oemKeepaliveRequired: false,
      oemKeepaliveAcknowledged: false,
      backgroundFreezeDetected: false,
    }),
    [],
  );

  const oppoUnacked = missingRecordingPermissions({
    ...allOk,
    deviceBrand: 'oppo',
    deviceBrandLabel: 'OPPO / 一加 / 真我',
    oemKeepaliveRequired: true,
    oemKeepaliveAcknowledged: false,
    oemKeepaliveHint: '进「耗电管理」开启「允许完全后台行为」',
    backgroundFreezeDetected: false,
  });
  assert.deepEqual(oppoUnacked, [
    {
      key: 'oemBackgroundKeepalive',
      label: 'OPPO / 一加 / 真我后台防冻结未确认',
      hint: '进「耗电管理」开启「允许完全后台行为」',
      actionLabel: '去设置防冻结',
      setting: 'backgroundKeepalive',
      critical: false,
    },
  ]);

  assert.deepEqual(
    missingRecordingPermissions({
      ...allOk,
      deviceBrand: 'oppo',
      deviceBrandLabel: 'OPPO / 一加 / 真我',
      oemKeepaliveRequired: true,
      oemKeepaliveAcknowledged: true,
      backgroundFreezeDetected: false,
    }),
    [],
  );

  const freezeDetected = missingRecordingPermissions({
    ...allOk,
    deviceBrand: 'oppo',
    deviceBrandLabel: 'OPPO / 一加 / 真我',
    oemKeepaliveRequired: true,
    oemKeepaliveAcknowledged: true,
    oemKeepaliveHint: '进「耗电管理」开启「允许完全后台行为」',
    backgroundFreezeDetected: true,
    backgroundFreezeAt: 1_800_000_000_000,
    backgroundFreezeGapSeconds: 1800,
  });
  assert.deepEqual(freezeDetected, [
    {
      key: 'oemBackgroundKeepalive',
      label: '检测到后台曾被冻结约 30 分钟',
      hint: '进「耗电管理」开启「允许完全后台行为」',
      actionLabel: '去设置防冻结',
      setting: 'backgroundKeepalive',
      critical: false,
    },
  ]);
});

test('staleRecordingNote computes elapsed minutes from last point or startedAt while recording', () => {
  const base = 1_800_000_000_000;
  const idle = { ...emptyRecording(), phase: 'idle', startedAt: base };
  assert.equal(staleRecordingNote(idle, base + 300_000), '');

  const noPoints = { ...emptyRecording(), phase: 'recording', startedAt: base };
  assert.equal(staleRecordingNote(noPoints, base + 120_000), '');
  assert.equal(
    staleRecordingNote(noPoints, base + 120_001),
    '已 2 分钟没有新的定位点，请到开阔处或检查定位与后台设置',
  );
  assert.equal(
    staleRecordingNote(noPoints, base + 299_999),
    '已 4 分钟没有新的定位点，请到开阔处或检查定位与后台设置',
  );

  const withTrailingEmpty = {
    ...noPoints,
    segments: [
      [{ coordinates: [104, 30], time: base + 60_000, accuracy: 5, altitude: null }],
      [],
    ],
  };
  assert.equal(staleRecordingNote(withTrailingEmpty, base + 180_000), '');
  assert.equal(
    staleRecordingNote(withTrailingEmpty, base + 240_000),
    '已 3 分钟没有新的定位点，请到开阔处或检查定位与后台设置',
  );
  assert.equal(
    staleRecordingNote({ ...withTrailingEmpty, phase: 'paused' }, base + 240_000),
    '',
  );
});
