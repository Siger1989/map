export type SharedRoute = { name: string; coordinates: [number, number][]; breaks?: number[] };
export type SavedRoute = {
  id: string;
  name: string;
  coordinates: readonly (readonly [number, number])[];
  breaks?: readonly number[];
};

export function prepareRoute(route: SavedRoute): SharedRoute {
  const limit = 512;
  const { coordinates } = route;
  if (coordinates.length < 2 || coordinates.some(([lng, lat]) => !Number.isFinite(lng) || !Number.isFinite(lat) ||
      Math.abs(lng) > 180 || Math.abs(lat) > 90)) throw new Error('路线没有足够的有效坐标。');
  const breaks = [...new Set((route.breaks ?? []).filter(index => Number.isInteger(index) && index > 0 && index < coordinates.length))].sort((a, b) => a - b);
  const ends = [0, ...breaks, coordinates.length];
  const kept = new Set<number>();
  for (let segment = 1; segment < ends.length; segment++) {
    kept.add(ends[segment - 1]);
    kept.add(ends[segment] - 1);
  }
  if (kept.size > limit) throw new Error('路线分段过多，无法一次分享。');
  const candidates = coordinates.map((_, index) => index).filter(index => !kept.has(index));
  const slots = Math.min(limit - kept.size, candidates.length);
  for (let i = 0; i < slots; i++) kept.add(candidates[Math.floor((i + .5) * candidates.length / slots)]);
  const indices = [...kept].sort((a, b) => a - b);
  const startIndices = new Set(breaks);
  const sharedBreaks = indices.flatMap((sourceIndex, index) => startIndices.has(sourceIndex) ? [index] : []);
  return {
    name: Array.from(route.name.trim()).slice(0, 80).join('') || '已保存路线',
    coordinates: indices.map(index => [...coordinates[index]]),
    ...(sharedBreaks.length ? { breaks: sharedBreaks } : {}),
  };
}
