import assert from 'node:assert/strict';
import test from 'node:test';
import { layoutGuideCallouts } from '../modules/aiTrip/guideCallouts.ts';

const width = 1200;
const height = 1250;
const pin = (x, y, labelWidth = 158) => ({ x, y, width: labelWidth, height: 54 });
const closeTo = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-7);

function assertLayout(pins) {
  const result = layoutGuideCallouts(pins, width, height);
  assert.equal(result.length, pins.length);
  assert.deepEqual(result, layoutGuideCallouts(pins, width, height));

  result.forEach((item, index) => {
    const currentPin = pins[index];
    const right = item.left + currentPin.width;
    const bottom = item.top + currentPin.height;
    assert.ok(item.left >= 14 && item.top >= 14 && right <= width - 14 && bottom <= height - 14);
    for (const other of pins) {
      const dx = Math.max(item.left - other.x, 0, other.x - right);
      const dy = Math.max(item.top - other.y, 0, other.y - bottom);
      assert.ok(Math.hypot(dx, dy) >= 14, `label ${index} covers a point marker`);
    }
    for (let previous = 0; previous < index; previous += 1) {
      const other = result[previous];
      const otherPin = pins[previous];
      assert.ok(item.left >= other.left + otherPin.width
        || other.left >= right
        || item.top >= other.top + otherPin.height
        || other.top >= bottom, `labels ${previous} and ${index} overlap`);
    }

    assert.ok(item.fromX >= item.left - 1e-7 && item.fromX <= right + 1e-7);
    assert.ok(item.fromY >= item.top - 1e-7 && item.fromY <= bottom + 1e-7);
    closeTo(Math.min(
      Math.abs(item.fromX - item.left), Math.abs(item.fromX - right),
      Math.abs(item.fromY - item.top), Math.abs(item.fromY - bottom),
    ), 0);
    const dx = item.fromX - currentPin.x;
    const dy = item.fromY - currentPin.y;
    const distance = Math.hypot(dx, dy);
    closeTo(item.tipX, currentPin.x + dx / distance * 9);
    closeTo(item.tipY, currentPin.y + dy / distance * 9);
  });

  return result;
}

test('单点引线从标签边缘向真实点位收束，尖端留下 9 像素', () => {
  const points = [pin(600, 625)];
  const [result] = assertLayout(points);
  closeTo(Math.hypot(result.fromX - result.tipX, result.fromY - result.tipY), 67);
});

test('边角和画布边缘的点位不导致标签出界', () => {
  assertLayout([
    pin(0, 0, 300), pin(1200, 0, 100), pin(0, 1250, 200), pin(1200, 1250, 300),
    pin(0, 620, 160), pin(1200, 610, 160), pin(615, 0, 240), pin(615, 1250, 240),
  ]);
});

test('密集点和完全重叠点分别获得无遮挡标签', () => {
  assertLayout([
    ...Array.from({ length: 10 }, (_, i) => pin(605, 610, 110 + i * 12)),
    ...Array.from({ length: 5 }, (_, i) => pin(595 + i * 6, 600 + i * 5, 240)),
  ]);
});

test('局部拥挤时继续寻找空位，维持原始点位顺序', () => {
  assertLayout(Array.from({ length: 22 }, (_, i) => pin(20 + i % 4 * 15, 15 + i % 5 * 12, 250 + i % 3 * 20)));
  assert.deepEqual(layoutGuideCallouts([], width, height), []);
});

test('有充足画布空间时密集点的引线避开交叉', () => {
  const points = [pin(600, 600), pin(612, 600), pin(600, 612), pin(612, 612)];
  const result = assertLayout(points);
  const side = (line, x, y) =>
    (line.tipX - line.fromX) * (y - line.fromY) - (line.tipY - line.fromY) * (x - line.fromX);
  for (const [index, a] of result.entries()) {
    for (const b of result.slice(index + 1)) {
      const crosses = side(a, b.fromX, b.fromY) * side(a, b.tipX, b.tipY) < 0
        && side(b, a.fromX, a.fromY) * side(b, a.tipX, a.tipY) < 0;
      assert.ok(!crosses);
    }
  }
});

test('a standalone callout has a visible arrow shaft at phone size', () => {
  const [arrow] = layoutGuideCallouts([pin(600, 600)], width, height);
  assert.ok(Math.hypot(arrow.fromX-arrow.tipX, arrow.fromY-arrow.tipY) >= 55);
});
