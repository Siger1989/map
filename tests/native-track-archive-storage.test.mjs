import test from 'node:test';
import assert from 'node:assert/strict';
import { createTrackArchiveStorage } from '../mobile/track-archive-storage.ts';
import { TRACK_STORAGE, parseSavedTracks } from '../modules/tracks/drawing.ts';
import { saveRecording } from '../modules/outdoor/savedRecording.ts';
import { readRecording, appendFix } from '../modules/outdoor/recording.ts';
import { collectData } from '../modules/dataTransfer/storage.ts';
import { exportGPX } from '../modules/dataTransfer/xmlExport.ts';
import { validateTransfer } from '../modules/dataTransfer/validation.ts';
import { finishRecording } from '../modules/outdoor/finishRecording.ts';

function memoryStorage(initial = {}, maxBytes = Infinity) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: key => data.get(String(key)) ?? null,
    setItem(key, value) {
      const k = String(key), v = String(value);
      const before = data.get(k)?.length ?? 0;
      const total = [...data].reduce((sum, [name, item]) => sum + name.length + item.length, 0);
      if (total - before + k.length + v.length > maxBytes) {
        const error = new Error('storage quota exceeded');
        error.name = 'QuotaExceededError';
        throw error;
      }
      data.set(k, v);
    },
    removeItem: key => data.delete(String(key)),
    key: index => [...data.keys()][index] ?? null,
    get length() { return data.size; },
    snapshot: () => Object.fromEntries(data),
  };
}

function archiveBridge(initial = null, { failWrite = false, emptyRead = false } = {}) {
  let raw = initial;
  const writes = [];
  return {
    writes,
    trackArchiveRead() { return emptyRead ? '' : raw; },
    trackArchiveWrite(value) {
      writes.push(value);
      if (failWrite) return false;
      raw = value;
      return true;
    },
    get raw() { return raw; },
  };
}

test('native archive lazily reads legacy storage and scopes writes to TRACK_STORAGE', () => {
  const legacy = JSON.stringify([{ id: 'old', name: 'legacy' }]);
  const local = memoryStorage({ [TRACK_STORAGE]: legacy, other: 'untouched' });
  const bridge = archiveBridge();
  const storage = createTrackArchiveStorage(local, bridge);
  assert.equal(storage.getItem(TRACK_STORAGE), legacy);
  assert.equal(bridge.raw, null, 'reading a legacy archive does not force a migration');
  assert.equal(storage.getItem('other'), 'untouched');
  storage.setItem('other', 'updated');
  assert.equal(bridge.writes.length, 0, 'unrelated localStorage keys stay local');

  const longArchive = JSON.stringify([{ id: 'long', source: 'recorded', segments: [Array(6001).fill([104, 31])] }]);
  storage.setItem(TRACK_STORAGE, longArchive);
  assert.equal(bridge.raw, longArchive);
  assert.equal(local.getItem(TRACK_STORAGE), '[]', 'verified native archive leaves a tiny enumeration placeholder');
  assert.equal(storage.getItem(TRACK_STORAGE), longArchive);
  assert.ok(storage.length >= 2);
});

test('quota fallback is atomic, failed native writes preserve legacy bytes, and deletion cannot resurrect', () => {
  const legacy = JSON.stringify([{ id: 'legacy', name: 'keep me' }]);
  const local = memoryStorage({ [TRACK_STORAGE]: legacy }, 80);
  const failed = archiveBridge(null, { failWrite: true });
  const unavailable = createTrackArchiveStorage(local, failed);
  const longArchive = JSON.stringify([{ id: 'recorded', source: 'recorded', segments: [Array(6001).fill([104, 31])] }]);
  assert.throws(() => unavailable.setItem(TRACK_STORAGE, longArchive), /存储空间不足/);
  assert.equal(local.getItem(TRACK_STORAGE), legacy, 'failed native writes leave the prior local archive untouched');
  assert.equal(failed.raw, null);

  const quotaLocal = memoryStorage({}, 100);
  const quotaBridge = archiveBridge();
  const quotaStorage = createTrackArchiveStorage(quotaLocal, quotaBridge);
  const largeLegacyRoute = JSON.stringify([{ id: 'large-route', name: 'x'.repeat(500) }]);
  quotaStorage.setItem(TRACK_STORAGE, largeLegacyRoute);
  assert.equal(quotaBridge.raw, largeLegacyRoute, 'a browser quota failure falls back to verified native disk storage');
  assert.equal(quotaLocal.getItem(TRACK_STORAGE), '[]');

  const bridge = archiveBridge(longArchive);
  const active = createTrackArchiveStorage(local, bridge);
  assert.equal(active.getItem(TRACK_STORAGE), longArchive);
  const staleLocal = local.snapshot()[TRACK_STORAGE];
  active.setItem(TRACK_STORAGE, '[]');
  assert.equal(bridge.raw, '[]');
  const reopened = createTrackArchiveStorage(local, bridge);
  assert.equal(reopened.getItem(TRACK_STORAGE), '[]');
  assert.notEqual(staleLocal, '[]');
  reopened.removeItem(TRACK_STORAGE);
  assert.equal(bridge.raw, '[]');
  assert.equal(createTrackArchiveStorage(local, bridge).getItem(TRACK_STORAGE), '[]');
});

test('over-6000 native recording saves, reloads and exports every real GPX point', () => {
  const now = Date.now() - 10000;
  const fixes = Array.from({ length: 6001 }, (_, index) => ({
    coordinates: [104 + index * 0.000001, 31],
    time: now + index * 1000,
    accuracy: 5,
    altitude: 500 + index % 4,
  }));
  const recording = {
    id: 'native-long-track', phase: 'finished', startedAt: now,
    segments: [fixes], error: '',
  };
  const rawRecord = JSON.stringify(recording);
  assert.equal(readRecording(rawRecord).segments[0].length, 6001);
  const continued = appendFix({ ...recording, phase: 'recording' }, {
    ...fixes.at(-1),
    coordinates: [104.0061, 31],
    time: fixes.at(-1).time + 1000,
  }, fixes.at(-1).time + 1000);
  assert.equal(continued.segments[0].length, 6002);

  const preexisting = {
    id: 'legacy-small', name: 'existing route', createdAt: now,
    source: 'manual', segments: [[[103, 30], [103.001, 30.001]]],
  };
  const local = memoryStorage({ [TRACK_STORAGE]: JSON.stringify([preexisting]) });
  const bridge = archiveBridge();
  const storage = createTrackArchiveStorage(local, bridge);
  const saved = saveRecording(recording, storage);
  assert.equal(saved.source, 'recorded');
  assert.ok(bridge.raw?.length > 6000);
  assert.equal(local.getItem(TRACK_STORAGE), '[]');

  const reopened = createTrackArchiveStorage(local, bridge);
  const core = collectData(reopened);
  const checked = validateTransfer(JSON.parse(JSON.stringify(core)));
  assert.deepEqual(core.tracks.map(value => value.id).sort(), ['legacy-small', saved.id].sort());
  const track = parseSavedTracks(reopened.getItem(TRACK_STORAGE)).find(value => value.id === saved.id);
  assert.equal(track.id, saved.id);
  assert.equal(track.segments[0].length, 6001);
  assert.equal(track.samples[0].length, 6001);
  const gpx = exportGPX(checked);
  assert.equal((gpx.match(/<trkpt /g) ?? []).length, 6003);
  assert.ok(gpx.includes(`<time>${new Date(fixes.at(-1).time).toISOString()}</time>`));

  // Match the application's existing synchronous archive write when a user removes a track.
  reopened.setItem(TRACK_STORAGE, '[]');
  const afterDelete = createTrackArchiveStorage(local, bridge);
  assert.deepEqual(collectData(afterDelete).tracks, []);
  assert.deepEqual(parseSavedTracks(afterDelete.getItem(TRACK_STORAGE)), []);
});

test('browser quota failure retains the finished native checkpoint instead of clearing the draft', async () => {
  const now = Date.now() - 10000;
  const record = {
    id: 'quota-long-track', phase: 'recording', startedAt: now, error: '',
    segments: [Array.from({ length: 6001 }, (_, index) => ({
      coordinates: [104 + index * 0.000001, 31],
      time: now + index * 1000,
      accuracy: 5,
      altitude: null,
    }))],
  };
  let state = record;
  const commands = [];
  await assert.rejects(finishRecording({
    keep: true,
    read: () => state,
    send: action => {
      commands.push(action);
      if (action === 'finish') state = { ...state, phase: 'finished' };
      else state = { ...state, phase: 'idle', segments: [] };
    },
    save: finished => saveRecording(finished, memoryStorage({}, 100)),
  }), /存储不足/);
  assert.equal(state.phase, 'finished');
  assert.equal(state.segments[0].length, 6001);
  assert.deepEqual(commands, ['finish']);
});

test('empty native read is an error, not permission to fall back to stale local data', () => {
  const stale = JSON.stringify([{ id: 'stale' }]);
  const storage = createTrackArchiveStorage(
    memoryStorage({ [TRACK_STORAGE]: stale }),
    archiveBridge(null, { emptyRead: true }),
  );
  assert.throws(() => storage.getItem(TRACK_STORAGE), /读取失败/);
});
