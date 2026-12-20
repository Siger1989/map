import assert from 'node:assert/strict';
import test from 'node:test';
import { deflateSync } from 'node:zlib';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import {
  GUIDE_QR_BUDGET, GUIDE_QR_PREFIX, makeGuideQr, readGuideQr,
} from '../modules/aiTrip/guideQr.ts';
import { loadGuides, saveGuide } from '../modules/aiTrip/guides.ts';
import { guideLineLegs } from '../modules/aiTrip/guideDistances.ts';

const trip = {
  id: 'guide-private-local-id',
  createdAt: 1_789_000_000,
  visible: true,
  title: '重庆半日山城步道',
  body: '从较场口出发。\n\n穿过山城巷，最后抵达江边。🗺️',
  mode: 'line',
  stats: '徒步 3.8 公里',
  preview: {
    pins: [
      {
        id: 'guide-local-station',
        name: '较场口',
        kind: 'pin',
        coordinates: [106.57762452, 29.55301462, 20],
        note: '从 4 号口出站',
        visible: true,
        color: '#a0c030',
        icon: 'flag',
        address: '私有地址元数据',
        attributes: [{ name: '私有属性', value: '内部记录' }],
        teamAvatar: 'https://example.invalid/team-avatar.png',
        attachment: '私有附件',
      },
      {
        id: 'guide-hidden-station',
        name: '私有隐藏地点',
        coordinates: [107, 30],
        note: '隐藏地点备注',
        visible: false,
      },
    ],
    lines: [
      {
        id: 'guide-local-line',
        name: '山城步道',
        segments: [[[106.577624, 29.553014], [106.578003, 29.553921], [106.57912, 29.55444]]],
        navigationMode: 'pedestrian',
        drawingLocation: { coordinate: [111, 32], label: '私有绘制位置' },
        sourceTrackIds: ['private-track'],
        createdAt: 24,
      },
      { id: 'guide-hidden-line', name: '隐藏线路', hidden: true, segments: [[[107, 30], [108, 31]]] },
    ],
    areas: [
      {
        id: 'guide-local-area',
        name: '步行区',
        boundary: [[106.58, 29.54], [106.60, 29.54], [106.60, 29.55], [106.58, 29.54]],
        note: '入口在北侧',
        color: '#33ff66',
        icon: 'star',
        visible: true,
        createdAt: 9999,
      },
      { id: 'guide-hidden-area', name: '隐藏区域', visible: false, boundary: [] },
    ],
  },
  pending: [{ name: '江边观景点', city: '重庆', note: '周末开放时间待确认', provider: '内部地点 ID' }],
};

function wrap(raw, length = raw.length) {
  return `${GUIDE_QR_PREFIX}${length.toString(36)}:${deflateSync(raw).toString('base64url')}`;
}

function pixelsFor(text) {
  const model = QRCode.create(text, { errorCorrectionLevel: 'M' });
  const scale = 5;
  const quiet = 4;
  const size = (model.modules.size + quiet * 2) * scale;
  const pixels = new Uint8ClampedArray(size * size * 4).fill(255);
  for (let y = 0; y < model.modules.size; y++) {
    for (let x = 0; x < model.modules.size; x++) {
      if (!model.modules.get(y, x)) continue;
      for (let dy = 0; dy < scale; dy++) {
        for (let dx = 0; dx < scale; dx++) {
          const start = (((y + quiet) * scale + dy) * size + (x + quiet) * scale + dx) * 4;
          pixels.fill(0, start, start + 3);
        }
      }
    }
  }
  return { pixels, size };
}

test('guide QR carries visible content and rebuilds the draft using only allowed fields', () => {
  const qr = makeGuideQr(trip);
  assert.ok(qr.text.startsWith(GUIDE_QR_PREFIX));
  assert.equal(qr.note, '');
  const { draft, note } = readGuideQr(qr.text);
  assert.equal(note, '');
  assert.equal(draft.title, trip.title);
  assert.equal(draft.mode, trip.mode);
  assert.equal(draft.body, trip.body);
  assert.equal(draft.stats, trip.stats);

  assert.equal(draft.preview.pins.length, 1);
  const [pin] = draft.preview.pins;
  assert.equal(pin.name, trip.preview.pins[0].name);
  assert.deepEqual(pin.coordinates, trip.preview.pins[0].coordinates.slice(0, 2));
  assert.equal(pin.note, trip.preview.pins[0].note);
  assert.equal(pin.icon, 'flag');
  assert.equal(pin.color, '#a0c030');

  assert.equal(draft.preview.lines.length, 1);
  assert.equal(draft.preview.lines[0].navigationMode, 'pedestrian');
  assert.deepEqual(draft.preview.lines[0].segments, trip.preview.lines[0].segments);
  assert.ok(draft.preview.lines[0].guideLegs.every((leg) => leg.straight));
  assert.equal(draft.preview.areas.length, 1);
  assert.deepEqual(draft.preview.areas[0].boundary, trip.preview.areas[0].boundary);
  assert.equal(draft.preview.areas[0].note, '入口在北侧');
  assert.deepEqual(draft.pending, [{ name: '江边观景点', city: '重庆', note: '周末开放时间待确认' }]);
  const payload = JSON.stringify(draft);
  for (const field of ['private', '私有', '隐藏', 'guide-local', 'teamAvatar', 'attachment']) {
    assert.ok(!payload.includes(field));
  }
});

test('body-only guides are scannable and repeated reads save one independent guide', () => {
  const qr = makeGuideQr({
    ...trip, mode: 'pins', preview: { pins: [], lines: [] }, pending: [],
  });
  const { pixels, size } = pixelsFor(qr.text);
  const scanned = jsQR(pixels, size, size)?.data;
  assert.equal(scanned, qr.text);

  const data = new Map();
  const storage = { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
  const first = saveGuide(readGuideQr(scanned).draft, storage);
  const second = saveGuide(readGuideQr(scanned).draft, storage);
  assert.notEqual(first.id, trip.id);
  assert.equal(first.id, second.id);
  assert.equal(loadGuides(storage, true).length, 1);
  assert.deepEqual(first.preview, { pins: [], lines: [], areas: [] });
  assert.equal(first.body, trip.body);
});

test('fits full legacy titles, route labels and bodies whenever the compressed content fits', () => {
  const title = '从停车场到古道口再回江边观景台'.repeat(6);
  const name = '攻略骑行 · ' + '从停车场到古道口再回江边观景台'.repeat(9);
  const body = '路线沿江，路口靠右。\n'.repeat(920);
  const qr = makeGuideQr({
    ...trip, title, body,
    preview: { ...trip.preview, lines: [{ ...trip.preview.lines[0], name }] },
  });
  const { draft } = readGuideQr(qr.text);
  assert.equal(qr.note, '');
  assert.equal(draft.title, title);
  assert.equal(draft.body, body);
  assert.equal(draft.preview.lines[0].name, name);
});

test('long road itinerary retains every station and the route endpoints within a decodable M-level QR', () => {
  let seed = 3217;
  const random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  const words = (length) => Array.from({ length }, () =>
    String.fromCharCode(0x4e00 + Math.floor(random() * 0x2fff))).join('');
  const part = Array.from({ length: 3500 }, (_, i) =>
    [106.55 + i * 0.00011, 29.58 + 0.02 * Math.sin(i / 90) + random() * 0.002]);
  const pins = Array.from({ length: 23 }, (_, i) => ({
    name: `${words(4)}站`,
    coordinates: part[i * 145],
    note: words(130),
    visible: true,
  }));
  const guide = {
    ...trip,
    mode: 'auto',
    body: words(3300),
    preview: { pins, lines: [{ name: '自驾线路', segments: [part] }] },
  };
  const qr = makeGuideQr(guide);
  assert.ok(qr.text.length <= GUIDE_QR_BUDGET);
  assert.match(qr.note, /精简.*地图线形.*正文或备注/);
  const { pixels, size } = pixelsFor(qr.text);
  assert.equal(jsQR(pixels, size, size)?.data, qr.text);
  const { draft, note } = readGuideQr(qr.text);
  assert.equal(note, qr.note);
  assert.deepEqual(draft.preview.pins.map(({ name, coordinates }) => ({ name, coordinates })),
    pins.map(({ name, coordinates }) => ({ name, coordinates })));
  const [restored] = draft.preview.lines[0].segments;
  const round = (pair) => pair.map((v) => Math.round(v * 1e6) / 1e6);
  assert.deepEqual(restored[0], round(part[0]));
  assert.deepEqual(restored.at(-1), round(part.at(-1)));
  assert.ok(restored.length < part.length);
  assert.ok(draft.body.length > 0 && draft.body.length < guide.body.length);
  assert.equal(pins[0].note.length, 130);

  const originalLegs = guideLineLegs(guide, guide.preview.lines[0]);
  assert.equal(originalLegs.length, pins.length);
  assert.ok(originalLegs.every((leg) => !leg.straight));
  const expectedLegs = originalLegs.map((leg) => ({ ...leg, coordinates: round(leg.coordinates) }));
  const restoredLine = draft.preview.lines[0];
  assert.deepEqual(restoredLine.guideLegs, expectedLegs);
  assert.deepEqual(guideLineLegs({ ...guide, ...draft }, restoredLine), expectedLegs);
  const data = new Map();
  const storage = { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
  const first = saveGuide(draft, storage);
  assert.equal(saveGuide(readGuideQr(qr.text).draft, storage).id, first.id);
  const reshared = readGuideQr(makeGuideQr(first).text).draft;
  assert.deepEqual(reshared.preview.lines[0].guideLegs, expectedLegs);
});

test('legacy QR lines remain readable and malformed distance records are rejected', () => {
  const line = ['既有路线', [[106000000, 29000000, 50, 50]], 'pedestrian'];
  const payload = { n: '旧攻略', b: '', m: 'pedestrian', s: '', p: [], l: [line], a: [], u: [], f: 0 };
  const toQr = (value) => wrap(Buffer.from(JSON.stringify(value)));
  assert.equal(readGuideQr(toQr(payload)).draft.preview.lines[0].guideLegs, undefined);
  const packed = (latitude, distance) => {
    const data = Buffer.alloc(16);
    data.writeInt32BE(latitude, 4);
    data.writeDoubleBE(distance, 8);
    return data.toString('base64url');
  };
  for (const legs of [null, [], '', 'AA', packed(85000001, 3), packed(29000000, 0),
    packed(29000000, 0.001), packed(29000000, Infinity), packed(29000000, NaN)]) {
    assert.throws(() => readGuideQr(toQr({ ...payload, l: [[...line, legs]] })), /攻略二维码/);
  }
});

test('broken, oversized, malformed and deceptively small compressed guides are rejected', () => {
  const good = makeGuideQr(trip).text;
  const invalid = [
    'unrelated:payload',
    GUIDE_QR_PREFIX + '7:A',
    GUIDE_QR_PREFIX + '1x!:abcd',
    GUIDE_QR_PREFIX + 'zzzz:abcd',
    GUIDE_QR_PREFIX + '20:abc@d',
    GUIDE_QR_PREFIX + '20:' + 'b'.repeat(GUIDE_QR_BUDGET),
    wrap(Buffer.alloc(250_000, 65), 256),
    wrap(Buffer.from('null')),
    wrap(Buffer.from('{"p":{}}')),
    wrap(Buffer.from(JSON.stringify({
      n: '畸形', b: '', m: 'area', s: '', p: [['错误点', 200, 31, '', '', null]],
      l: [], a: [], u: [], f: 0,
    }))),
    wrap(Buffer.from(JSON.stringify({
      n: '畸形', b: '', m: 'line', s: '', p: [],
      l: [['无效路线', [[1, 2, 3, 'x']], null]], a: [], u: [], f: 0,
    }))),
  ];
  const [prefix, version, length, encoded] = good.split(':');
  const corrupt = Buffer.from(encoded, 'base64url');
  corrupt[corrupt.length - 1] ^= 1;
  invalid.push([prefix, version, length, corrupt.toString('base64url')].join(':'));
  for (const text of invalid) assert.throws(() => readGuideQr(text), /攻略二维码/);
});
