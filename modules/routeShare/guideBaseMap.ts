import type { Coordinate } from '../navigation/types';

export const GUIDE_MAP_WIDTH = 1200;
export const GUIDE_MAP_HEIGHT = 1250;
export const GUIDE_MAP_PADDING = 120;

type GuidePixel = { x: number; y: number };
export type GuideBaseMap = { canvas: HTMLCanvasElement; points: GuidePixel[] };

/** Shortest geographic extent, including guides crossing the antimeridian. */
export function guideMapBounds(points: Coordinate[]): [Coordinate, Coordinate] {
  if (!points.length) throw new Error('攻略没有可出图的地图坐标');
  let south = 90;
  let north = -90;
  const longitudes = new Set<number>();
  for (const [longitude, latitude] of points) {
    if (!Number.isFinite(longitude) || Math.abs(longitude) > 180 ||
        !Number.isFinite(latitude) || Math.abs(latitude) > 85) {
      throw new Error('攻略坐标超出底图可绘制范围');
    }
    longitudes.add(longitude < 0 ? longitude + 360 : longitude);
    south = Math.min(south, latitude);
    north = Math.max(north, latitude);
  }
  const sorted = [...longitudes].sort((a, b) => a - b);
  let gap = -1;
  let start = 0;
  for (let index = 0; index < sorted.length; index++) {
    const next = index + 1 === sorted.length ? sorted[0] + 360 : sorted[index + 1];
    if (next - sorted[index] > gap) {
      gap = next - sorted[index];
      start = (index + 1) % sorted.length;
    }
  }
  const west = sorted[start] > 180 ? sorted[start] - 360 : sorted[start];
  return [[west, south], [west + (360 - gap), north]];
}

export function validateGuidePixels(points: GuidePixel[]) {
  const minimumPadding = 70;
  if (points.some(({ x, y }) => !Number.isFinite(x) || !Number.isFinite(y) ||
    x < minimumPadding || x > GUIDE_MAP_WIDTH - minimumPadding ||
    y < minimumPadding || y > GUIDE_MAP_HEIGHT - minimumPadding)) {
    throw new Error('攻略坐标未完整纳入底图安全区域');
  }
}

export function captureGuideCanvas(image: CanvasImageSource) {
  const canvas = document.createElement('canvas');
  canvas.width = GUIDE_MAP_WIDTH;
  canvas.height = GUIDE_MAP_HEIGHT;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('攻略底图画布不可用');
  context.drawImage(image, 0, 0, GUIDE_MAP_WIDTH, GUIDE_MAP_HEIGHT);
  // An idle renderer can still yield an empty frame if its graphics context was lost.
  const sample = document.createElement('canvas');
  sample.width = sample.height = 8;
  const sampleContext = sample.getContext('2d');
  if (!sampleContext) throw new Error('攻略底图无法验证');
  sampleContext.drawImage(canvas, 0, 0, 8, 8);
  const pixels = sampleContext.getImageData(0, 0, 8, 8).data;
  if (!pixels.some((channel, index) => index % 4 === 3 && channel > 0)) throw new Error('攻略底图为空');
  return canvas;
}
