import { coordinate, metresBetween, type Coordinate, type RoutePlace } from './types.ts';

const normalize = (value: string) => value.normalize('NFKC').toLowerCase().replace(/[\s\p{P}]/gu, '');
type Index = { row: string; name: string }[];
let index: Promise<Index> | undefined;

// The shared request only reads a bundled local asset. Cancelling a query must
// not cancel a second search made from the route panel.
function loadIndex() {
  return index ??= fetch('/poi-osm/yunnan.tsv', { cache: 'force-cache' }).then(async response => {
    if (!response.ok) throw new Error('Missing regional POIs');
    return (await response.text()).split('\n').map(row => ({ row, name: normalize(row.split('\t', 1)[0]!) }));
  }).catch(error => { index = undefined; throw error; });
}

export async function openPlaces(raw: string, city: string, near: Coordinate | null, signal: AbortSignal): Promise<RoutePlace[]> {
  const term = normalize(raw);
  const region = normalize(city).replace(/市$/, '');
  if (term.length < 2 || term.length > 100 || !/\p{L}/u.test(term) || /:\/\/|geo:/i.test(raw)) return [];
  signal.throwIfAborted();
  const rows = await loadIndex();
  signal.throwIfAborted();
  const results: { place: RoutePlace; rank: number; distance: number }[] = [];
  for (const item of rows) {
    if (!item.name.includes(term)) continue;
    const [name, lon, lat, address, id] = item.row.split('\t');
    if (!name || !lon || !lat || !id || !/^[wn]\d+$/.test(id)) continue;
    if (region && !normalize('云南省' + (address ?? '') + name).includes(region)) continue;
    const coordinates = [Number(lon), Number(lat)];
    if (!coordinate(coordinates)) continue;
    const detail = [address || '云南', id.startsWith('w') ? '区域参考点，需核对入口' : '开放地图地点'].join(' · ');
    results.push({ place: { name, coordinates, detail, source: 'osm', precision: 'poi', coordinateSystem: 'WGS84' },
      rank: item.name === term ? 0 : item.name.startsWith(term) ? 1 : 2,
      distance: near ? metresBetween(near, coordinates) : 0 });
  }
  return results.sort((a,b) => a.rank - b.rank || a.distance - b.distance).slice(0, 10).map(r => r.place);
}

// For an unaddressed local POI, only use corroborating addresses within
// 2.5 km. This is city evidence, never a substitute point or a street address.
export async function nearbyOpenCity(point: Coordinate, city: string, signal: AbortSignal) {
  const term=normalize(city).replace(/市$/, '');
  if(term.length<2 || !index)return false;
  const records=await index;
  signal.throwIfAborted();
  const addresses=new Set<string>();
  for(const {row} of records){
    if(!row.includes(term+'市'))continue;
    const [,x,y,address]=row.split('\t');
    if(!address || !address.startsWith(term+'市') || !x || !y)continue;
    const at=[Number(x),Number(y)];
    if(!coordinate(at) || Math.abs(at[1]-point[1])>0.025 || metresBetween(at,point)>2500)continue;
    addresses.add(address);
    if(addresses.size>=2)return true;
  }
  return false;
}

export function mergeOpenPlaces(other: RoutePlace[], local: RoutePlace[]) {
  if (!local.length) return other;
  const merged = [...other];
  for (const p of local) {
    if (!merged.some(q => normalize(p.name) === normalize(q.name) && metresBetween(p.coordinates, q.coordinates) < 30)) merged.push(p);
  }
  return merged;
}
