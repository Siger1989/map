import { coordinate, metresBetween, type Coordinate, type RoutePlace } from './types.ts';

// The hash must match scripts/build-geonames-cn.py. Only read one small local file.
export function gazetteerBucket(term: string) {
  return (term.charCodeAt(0) * 31 + term.charCodeAt(1)) & 255;
}
const categories: Record<string, string> = {
  P: '居民点', T: '山地地形', H: '水系', S: '地标', L: '区域', R: '道路', V: '植被',
};

export async function gazetteerPlaces(raw: string, near: Coordinate | null, signal: AbortSignal, read = fetch): Promise<RoutePlace[]> {
  const term = raw.normalize('NFKC').replace(/\s+/g, '');
  if (!/^[\u3400-\u9fff]{2}[\u3400-\u9fff·()0-9a-zA-Z-]{0,58}$/.test(term)) return [];
  const res = await read('/place-cn/' + gazetteerBucket(term) + '.txt', { signal, cache: 'force-cache' });
  if (!res.ok) return [];
  const data = await res.text();
  signal.throwIfAborted();
  const results: RoutePlace[] = [];
  for (const row of data.split('\n')) {
    if (!row.startsWith(term)) continue;
    const [name, lon, lat, province, code] = row.split('\t');
    if (!name || !lon || !lat || !code || !categories[code]) continue;
    const coordinates = [Number(lon), Number(lat)];
    if (!coordinate(coordinates)) continue;
    const detail = [province, categories[code], 'GeoNames · 参考位置'].filter(Boolean).join(' · ');
    results.push({ name, coordinates, detail, source: 'offline', precision: 'locality' });
  }
  const distance = (place: RoutePlace) => near ? metresBetween(near, place.coordinates) : 0;
  return results.sort((a, b) => Number(b.name === term) - Number(a.name === term) || distance(a) - distance(b)).slice(0, 8);
}

// Keep the online source for near duplicates. Do not let prefix hits crowd out real matches.
export function supplementPlaces(places: RoutePlace[], local: RoutePlace[], query: string) {
  if (!local.length) return places;
  const term = query.trim().replace(/\s+/g, '');
  const extra = local.filter(item => (!places.length || item.name === term) &&
    !places.some(place => place.name === item.name && metresBetween(place.coordinates, item.coordinates) < 500));
  return extra.length ? [...places, ...extra] : places;
}
