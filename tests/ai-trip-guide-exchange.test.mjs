import assert from 'node:assert/strict';
import test from 'node:test';
import { guideRoute } from '../modules/aiTrip/guideExchange.ts';
import { oldGuides } from '../modules/aiTrip/guideLayers.ts';
import { metresBetween } from '../modules/navigation/types.ts';
import { makeRouteQr, readRouteQr } from '../modules/routeShare/qrCodec.ts';

const first = [[120, 30], [120.01, 30]];
const second = [[121, 31], [121.01, 31]];
const guide = {
  id: 'guide-demo',
  title: '骑行攻略',
  mode: 'bicycle',
  preview: {
    pins: [
      { name: '湖边', coordinates: first[0], visible: true },
      { name: '隐藏站点', coordinates: [121, 30], visible: false },
      { name: '湿地', coordinates: second[1], visible: true },
    ],
    lines: [
      { segments: [first] },
      { segments: [second] },
      { segments: [[[122, 30], [122, 31]]], hidden: true },
      { segments: [[[121, 31], [400, 31], [122, 31]]] },
    ],
  },
};

test('攻略路线可生成现有二维码，保留可见站点和独立分段', () => {
  const route = guideRoute(guide);
  assert.equal(route.name, guide.title);
  assert.equal(route.distance, metresBetween(...first) + metresBetween(...second));
  assert.equal(route.duration, null);
  const decoded = readRouteQr(makeRouteQr(route).text);
  assert.equal(decoded.mode, 'bicycle');
  assert.deepEqual(decoded.segments, [first, second]);
  assert.deepEqual(decoded.stops, [
    { name: '湖边', coordinates: first[0] },
    { name: '湿地', coordinates: second[1] },
  ]);
});

test('旧攻略可分享已知方式的实际路线，没有站点时使用真实两端', () => {
  const id = 'trip-1797790020111-legacy';
  const [legacy] = oldGuides({
    pins: [],
    lines: [{ id, name: '攻略步行 湖边', segments: [first] }],
  }, {});
  const route = guideRoute(legacy);
  assert.equal(route.mode, 'pedestrian');
  assert.deepEqual(route.stops, [
    { name: '起点', coordinates: first[0] },
    { name: '终点', coordinates: first[1] },
  ]);
});

test('没有已知方式或真实可见线段时不生成路线码', () => {
  assert.equal(guideRoute({ ...guide, mode: 'line' }), null);
  const withLines = (lines) => ({ ...guide, preview: { ...guide.preview, lines } });
  assert.equal(guideRoute(withLines([])), null);
  assert.equal(guideRoute(withLines([{ hidden: true, segments: [first] }])), null);
  assert.equal(guideRoute(withLines([{ segments: [[first[0], first[0]]] }])), null);
});
