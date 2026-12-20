import type { Coordinate, RoutePlace } from '../navigation/types';
import { importCoordinate } from '../dataTransfer/coordinateSystem.ts';

export type IncomingPlaceDatum = 'WGS84' | 'GCJ-02';
export type ParsedIncomingPlace =
  | { kind: 'place'; place: RoutePlace; inputDatum: IncomingPlaceDatum; format: 'geo-uri' | 'tencent-marker' | 'tencent-geocoder' | 'qqmap-marker' | 'qqmap-geocoder' | 'google-maps' | 'amap-poi' | 'amap-marker' }
  | { kind: 'unsupported'; reason: string };

const MAX_TEXT = 8192;
const DECIMAL = /^-?\d+(?:\.\d+)?$/;
const GEO_QUERY_COORDINATE = /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)(?:\s*\(([^()]*)\))?\s*$/;
const GEO_QUERY_COORDINATE_PREFIX = /^\s*-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?/;
const UNSUPPORTED = '无法从分享内容确认地点。请分享带坐标的单个地点链接。';
const GOOGLE_UNSUPPORTED = '此分享没有可确认的单个地点坐标。请打开地点详情后重新分享，或分享带坐标的位置链接。';

function parsePair(value: string, order: 'lat-lon' | 'lon-lat'): Coordinate | null {
  const values = value.trim().split(',');
  if (values.length !== 2 || !values.every(part => DECIMAL.test(part.trim()))) return null;
  const first = Number(values[0]), second = Number(values[1]);
  const lat = order === 'lat-lon' ? first : second;
  const lon = order === 'lat-lon' ? second : first;
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 85 || Math.abs(lon) > 180) return null;
  return [lon, lat];
}

function safeName(value: string | undefined, fallback: string): string {
  const cleaned = value?.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  return cleaned ? cleaned.slice(0, 100) : fallback;
}

function placeResult(
  coordinate: Coordinate,
  inputDatum: IncomingPlaceDatum,
  name: string,
  detail?: string,
  format: Extract<ParsedIncomingPlace, { kind: 'place' }>['format'] = 'geo-uri',
): ParsedIncomingPlace {
  const wgs84 = inputDatum === 'GCJ-02' ? importCoordinate(coordinate, 'gcj02') : [...coordinate] as Coordinate;
  return {
    kind: 'place', inputDatum, format,
    place: {
      name: safeName(name, '收到的位置'),
      coordinates: wgs84,
      ...(detail?.trim() ? { detail: detail.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 240) } : {}),
      coordinateSystem: 'WGS84',
      precision: 'unknown',
    },
  };
}

function decodeUriText(raw: string): string | null {
  try { return decodeURIComponent(raw); } catch { return null; }
}

function parseGeoUri(uri: string): ParsedIncomingPlace {
  const match = /^geo:(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)(?:,(-?\d+(?:\.\d+)?))?(?:;([^?]*))?(?:\?(.*))?$/i.exec(uri);
  if (!match) return { kind: 'unsupported', reason: UNSUPPORTED };
  const coordinate = parsePair(`${match[1]},${match[2]}`, 'lat-lon');
  if (!coordinate) return { kind: 'unsupported', reason: '分享中的坐标无效或超出山兔地图支持范围。' };
  const params = (match[4] ?? '').split(';').filter(Boolean);
  let crs: string | undefined, uncertainty: string | undefined;
  for (const param of params) {
    const [key, ...rest] = param.split('=');
    const value = rest.join('=');
    if (key.toLowerCase() === 'crs' && crs === undefined) crs = value.toLowerCase();
    else if (key.toLowerCase() === 'u' && uncertainty === undefined && DECIMAL.test(value) && Number(value) >= 0) uncertainty = value;
    else return { kind: 'unsupported', reason: UNSUPPORTED };
  }
  if (crs !== undefined && crs !== 'wgs84') return { kind: 'unsupported', reason: '此 geo 链接使用了山兔暂不支持的坐标参考系。' };
  void uncertainty;
  let label = '';
  let destination = coordinate;
  if (match[5]) {
    const query = new URLSearchParams(match[5]);
    if (query.getAll('q').length > 1 || [...query.keys()].some(key => key !== 'q'))
      return { kind: 'unsupported', reason: UNSUPPORTED };
    if (query.has('q')) {
      const q = query.get('q')?.trim() ?? '';
      const qCoordinate = GEO_QUERY_COORDINATE.exec(q);
      if (qCoordinate) {
        const parsed = parsePair(`${qCoordinate[1]},${qCoordinate[2]}`, 'lat-lon');
        if (!parsed) return { kind: 'unsupported', reason: '分享中的查询坐标无效或超出山兔地图支持范围。' };
        destination = parsed;
        label = qCoordinate[3] ?? '';
      } else if (GEO_QUERY_COORDINATE_PREFIX.test(q)) {
        return { kind: 'unsupported', reason: '分享中的查询坐标格式无效或存在歧义。' };
      } else {
        // geo:0,0?q=place is a search request, not a coordinate share. Without
        // a geocoder we must not present its conventional 0,0 search origin as
        // the user's destination.
        if (coordinate[0] === 0 && coordinate[1] === 0)
          return { kind: 'unsupported', reason: '分享只包含地点名称或地址，没有可直接导入的坐标。' };
        label = q;
      }
    }
  }
  return placeResult(destination, 'WGS84', label, undefined, 'geo-uri');
}

function parseTencentCoordinateUrl(urlText: string): ParsedIncomingPlace {
  let url: URL;
  try { url = new URL(urlText); } catch { return { kind: 'unsupported', reason: UNSUPPORTED }; }
  const qqmap = url.protocol === 'qqmap:' && url.hostname.toLowerCase() === 'map' && !url.username && !url.password && !url.port && !url.hash;
  const web = url.protocol === 'https:' && url.hostname.toLowerCase() === 'apis.map.qq.com' && !url.username && !url.password && !url.port && !url.hash;
  const marker = (qqmap && url.pathname === '/marker') || (web && url.pathname === '/uri/v1/marker');
  const geocoder = (qqmap && url.pathname === '/geocoder') || (web && url.pathname === '/uri/v1/geocoder');
  if (!marker && !geocoder) return { kind: 'unsupported', reason: UNSUPPORTED };
  const typeValues = url.searchParams.getAll('coord_type');
  if (typeValues.length > 1) return { kind: 'unsupported', reason: UNSUPPORTED };
  const coordType = typeValues[0] ?? '2';
  if (coordType !== '1' && coordType !== '2') return { kind: 'unsupported', reason: '腾讯地图链接声明了不支持的坐标类型。' };
  const key = marker ? 'marker' : 'coord';
  if (url.searchParams.has(marker ? 'coord' : 'marker')) return { kind: 'unsupported', reason: UNSUPPORTED };
  const values = url.searchParams.getAll(key);
  if (values.length !== 1 || !values[0]) return { kind: 'unsupported', reason: UNSUPPORTED };
  let coordinateText = values[0]!;
  let name = '';
  let detail: string | undefined;
  if (marker) {
    if (/I\s*(?:marker\s*=\s*)?(?:coord|title|addr)\s*:/i.test(coordinateText)) return { kind: 'unsupported', reason: '暂不支持包含多个地点的腾讯地图分享，请单独分享一个地点。' };
    const fields = coordinateText.split(';');
    const attrs = new Map<string, string>();
    for (const field of fields) {
      const split = field.indexOf(':');
      if (split <= 0) continue;
      const fieldKey = field.slice(0, split).trim().toLowerCase();
      if (!['coord', 'title', 'addr'].includes(fieldKey)) continue;
      if (/marker\s*=\s*coord\s*:/i.test(field.slice(split + 1))) return { kind: 'unsupported', reason: UNSUPPORTED };
      if (attrs.has(fieldKey)) return { kind: 'unsupported', reason: '腾讯地图分享重复声明了地点字段。' };
      attrs.set(fieldKey, field.slice(split + 1).trim());
    }
    coordinateText = attrs.get('coord') ?? '';
    name = attrs.get('title') ?? '';
    detail = attrs.get('addr');
  }
  const coordinate = parsePair(coordinateText, 'lat-lon');
  if (!coordinate) return { kind: 'unsupported', reason: '腾讯地图分享中的坐标无效或超出山兔地图支持范围。' };
  const datum: IncomingPlaceDatum = coordType === '1' ? 'WGS84' : 'GCJ-02';
  const format = qqmap ? (marker ? 'qqmap-marker' : 'qqmap-geocoder') : marker ? 'tencent-marker' : 'tencent-geocoder';
  return placeResult(coordinate, datum, name, detail, format);
}

function isAmapPoiUrl(url: URL): boolean {
  return url.protocol === 'https:' && url.hostname.toLowerCase() === 'm.amap.com' && url.pathname === '/poi/detail' &&
    !url.username && !url.password && !url.port && !url.hash;
}

function parseAmapPoi(urlText: string): ParsedIncomingPlace {
  const url = new URL(urlText);
  if (!isAmapPoiUrl(url)) return { kind: 'unsupported', reason: UNSUPPORTED };
  const payload = url.searchParams.getAll('__p');
  const ids = url.searchParams.getAll('poiid');
  // Known mobile POI share: id,latitude,longitude,name,address. This is not
  // the lon/lat ordering of AMap's different, public marker URI API.
  const parts = payload.length === 1 ? payload[0]!.split(',') : [];
  if (parts.length !== 5 || !/^[A-Za-z0-9]{6,40}$/.test(parts[0]!) || !parts[3]!.trim() ||
    ids.length > 1 || (ids.length === 1 && ids[0] !== parts[0]) ||
    ['position', 'location', 'lat', 'lon', 'lng', 'latitude', 'longitude', 'coordinate', 'coord_type'].some(key => url.searchParams.has(key)))
    return { kind: 'unsupported', reason: '高德地点分享缺少完整的单点名称、坐标，或包含冲突字段。请重新分享单个地点。' };
  const coordinate = parsePair(`${parts[1]},${parts[2]}`, 'lat-lon');
  if (!coordinate) return { kind: 'unsupported', reason: '高德分享中的坐标无效或超出山兔地图支持范围。' };
  // Share tokens and tracking parameters never enter the saved marker.
  return placeResult(coordinate, 'GCJ-02', parts[3]!, parts[4], 'amap-poi');
}

function isAmapMarkerUrl(url: URL): boolean {
  return url.protocol === 'https:' && url.hostname.toLowerCase() === 'uri.amap.com' && url.pathname === '/marker' &&
    !url.username && !url.password && !url.port && !url.hash;
}

function parseAmapMarker(urlText: string): ParsedIncomingPlace {
  let url: URL;
  try { url = new URL(urlText); } catch { return { kind: 'unsupported', reason: UNSUPPORTED }; }
  if (!isAmapMarkerUrl(url)) return { kind: 'unsupported', reason: UNSUPPORTED };
  const positions = url.searchParams.getAll('position');
  const names = url.searchParams.getAll('name');
  const coordinates = url.searchParams.getAll('coordinate');
  if (positions.length !== 1 || names.length > 1 || coordinates.length > 1 ||
      [...url.searchParams.keys()].some(key => !['position', 'name', 'coordinate', 'callnative'].includes(key)))
    return { kind: 'unsupported', reason: '高德标记链接必须只包含一个明确坐标。' };
  const coordinate = parsePair(positions[0] ?? '', 'lon-lat');
  if (!coordinate) return { kind: 'unsupported', reason: '高德标记中的坐标无效或超出山兔地图支持范围。' };
  const datum = coordinates[0] ?? 'gaode';
  if (datum !== 'gaode' && datum !== 'wgs84') return { kind: 'unsupported', reason: '高德标记链接声明了不支持的坐标类型。' };
  return placeResult(coordinate, datum === 'wgs84' ? 'WGS84' : 'GCJ-02', names[0] || '高德标记', undefined, 'amap-marker');
}

function isGoogleMapsUrl(url: URL): boolean {
  const host = url.hostname.toLowerCase();
  return url.protocol === 'https:' && (host === 'google.com' || host === 'www.google.com' || host === 'maps.google.com') &&
    !url.username && !url.password && !url.port &&
    (/^\/maps(?:\/|$)/i.test(url.pathname) || (host === 'maps.google.com' && url.pathname === '/'));
}

function decodeGoogleName(value: string): string {
  try { return decodeURIComponent(value.replace(/\+/g, ' ')).replace(/\s+/g, ' ').trim(); }
  catch { return ''; }
}

function isGenericGoogleName(value: string): boolean {
  return /^(?:google\s*maps?|谷歌地图|google地图)$/i.test(value.trim());
}

function googleName(url: URL, sharedName?: string, beforeUrl = '', queryName = ''): string {
  const placeMatch = /^\/maps\/place\/([^/]+)/i.exec(url.pathname);
  const pathName = placeMatch ? decodeGoogleName(placeMatch[1]) : '';
  if (pathName && !parsePair(pathName, 'lat-lon') && !isGenericGoogleName(pathName)) return pathName;
  for (const candidate of [queryName, sharedName ?? '', beforeUrl]) {
    const name = candidate.replace(/^[\s:：,，;；\-]+|[\s:：,，;；\-]+$/g, '').trim();
    if (name && !isGenericGoogleName(name)) return name;
  }
  return 'Google 地点';
}

/** A coordinate title can round the selected data point; it is not another pin. */
function matchesGoogleCoordinateTitle(coordinate: Coordinate, latitude: string, longitude: string): boolean {
  const roundedValueMatches = (precise: number, display: string) => {
    const value = Number(display);
    if (precise === value) return true;
    const decimals = display.split('.')[1]?.length ?? 0;
    // Only account for explicitly shown precision (4+ decimals), never use a
    // broad proximity/nearest-place rule. The widest interval is <8m diagonal.
    if (decimals < 4) return false;
    const halfStep = 0.5 * 10 ** -decimals;
    const floatingError = Number.EPSILON * Math.max(1, Math.abs(precise), Math.abs(value)) * 4;
    return Math.abs(precise - value) <= halfStep + floatingError;
  };
  return roundedValueMatches(coordinate[1], latitude) && roundedValueMatches(coordinate[0], longitude);
}

function parseGoogleMaps(urlText: string, sharedName?: string, beforeUrl = ''): ParsedIncomingPlace {
  let url: URL;
  try { url = new URL(urlText); } catch { return { kind: 'unsupported', reason: GOOGLE_UNSUPPORTED }; }
  if (!isGoogleMapsUrl(url) || url.hash) return { kind: 'unsupported', reason: GOOGLE_UNSUPPORTED };

  const coordinates: Coordinate[] = [];
  let queryName = '';
  const addLatLon = (lat: string, lon: string): boolean => {
    const coordinate = parsePair(`${lat},${lon}`, 'lat-lon');
    if (!coordinate) return false;
    coordinates.push(coordinate);
    return true;
  };

  // Read the selected place's data field, never unrelated tracking parameters
  // or the viewport/route's camera coordinates.
  const placePath = /^\/maps\/place\/([^/]+)/i.exec(url.pathname);
  if (/^\/maps\/(?:dir|@)/i.test(url.pathname)) return { kind: 'unsupported', reason: GOOGLE_UNSUPPORTED };
  const dataFields = url.pathname.split('/').filter(part => part.startsWith('data=')).map(part => part.slice(5));
  dataFields.push(...url.searchParams.getAll('data'));
  if (dataFields.length > 1 || (dataFields.length && !placePath)) return { kind: 'unsupported', reason: GOOGLE_UNSUPPORTED };
  let data = '';
  try { data = dataFields.length ? decodeURIComponent(dataFields[0]!) : ''; }
  catch { return { kind: 'unsupported', reason: GOOGLE_UNSUPPORTED }; }
  const latTokens = [...data.matchAll(/!3d([^!&]+)/g)].map(match => match[1]);
  const lonTokens = [...data.matchAll(/!4d([^!&]+)/g)].map(match => match[1]);
  if (latTokens.length || lonTokens.length) {
    const pair = /!3d([^!&]+)!4d([^!&]+)/.exec(data);
    if (latTokens.length !== 1 || lonTokens.length !== 1 || !pair || !addLatLon(pair[1]!, pair[2]!))
      return { kind: 'unsupported', reason: GOOGLE_UNSUPPORTED };
  }

  const pathName = placePath ? decodeGoogleName(placePath[1]!) : '';
  const pathCoordinate = GEO_QUERY_COORDINATE.exec(pathName);
  if (pathCoordinate) {
    if (!parsePair(`${pathCoordinate[1]},${pathCoordinate[2]}`, 'lat-lon'))
      return { kind: 'unsupported', reason: 'Google 地图分享中的坐标无效或超出山兔地图支持范围。' };
    if (coordinates.length) {
      if (!matchesGoogleCoordinateTitle(coordinates[0]!, pathCoordinate[1]!, pathCoordinate[2]!))
        return { kind: 'unsupported', reason: 'Google 地图分享包含互相冲突的地点坐标。' };
      // Preserve the explicit selected data point; do not average or replace it
      // with the path's rounded display coordinate or the camera's @ position.
    } else addLatLon(pathCoordinate[1]!, pathCoordinate[2]!);
  }

  const isSearchPath = /^\/maps\/search\/?$/i.test(url.pathname);
  const isMapsPath = /^\/maps\/?$/i.test(url.pathname) || (url.hostname === 'maps.google.com' && url.pathname === '/');
  if (url.searchParams.has('q') && url.searchParams.has('query'))
    return { kind: 'unsupported', reason: GOOGLE_UNSUPPORTED };
  const coordinateParams = isSearchPath ? url.searchParams.getAll('query') : isMapsPath ? url.searchParams.getAll('q') : [];
  if (coordinateParams.length > 1) return { kind: 'unsupported', reason: GOOGLE_UNSUPPORTED };
  if (coordinateParams.length === 1) {
    const value = coordinateParams[0]!.trim();
    const match = GEO_QUERY_COORDINATE.exec(value);
    if (match) {
      if (!addLatLon(match[1]!, match[2]!))
        return { kind: 'unsupported', reason: 'Google 地图分享中的坐标无效或超出山兔地图支持范围。' };
      queryName = match[3] ?? '';
    } else if (GEO_QUERY_COORDINATE_PREFIX.test(value)) {
      return { kind: 'unsupported', reason: GOOGLE_UNSUPPORTED };
    }
  }
  if (!coordinates.length) return { kind: 'unsupported', reason: /!1s[^!]+/.test(data)
    ? '这类 Google 分享只有地点 ID，本版尚不能据此确认坐标。可在 Google 复制经纬度，再粘贴到山兔搜索框。'
    : GOOGLE_UNSUPPORTED };
  if (coordinates.some(coordinate => coordinate[0] !== coordinates[0]![0] || coordinate[1] !== coordinates[0]![1]))
    return { kind: 'unsupported', reason: 'Google 地图分享包含互相冲突的地点坐标。' };
  return placeResult(coordinates[0]!, 'WGS84', googleName(url, sharedName, beforeUrl, queryName), undefined, 'google-maps');
}

/** Strictly parses coordinate-bearing location shares; arbitrary URLs and place names are never geocoded. */
export function parseIncomingPlace(input: unknown, sharedName?: string): ParsedIncomingPlace {
  if (typeof input !== 'string' || input.length === 0 || input.length > MAX_TEXT)
    return { kind: 'unsupported', reason: UNSUPPORTED };
  const text = input.trim();
  const trimSharePunctuation = (value: string) => {
    let result = value.replace(/[，。；;]+$/g, '');
    while (result.endsWith(')')) {
      const opens = [...result].filter(char => char === '(').length;
      const closes = [...result].filter(char => char === ')').length;
      if (closes <= opens) break;
      result = result.slice(0, -1);
    }
    return result;
  };
  const geoMatchResults = [...text.matchAll(/geo:[^\s<>"']+/ig)];
  const geoMatches = geoMatchResults.map(match => trimSharePunctuation(match[0]));
  const tencentMatches = [...text.matchAll(/(?:https:\/\/apis\.map\.qq\.com\/uri\/v1\/(?:marker|geocoder)|qqmap:\/\/map\/(?:marker|geocoder))(?:\?[^\s<>"']*)?/ig)].map(match => match[0].replace(/[),，。；]+$/g, ''));
  const googleMatches = [...text.matchAll(/https:\/\/[^\s<>"']+/ig)].map(match => ({
    url: trimSharePunctuation(match[0]), index: match.index!,
  })).filter(match => {
    try { return isGoogleMapsUrl(new URL(match.url)); } catch { return false; }
  });
  const amapMatches = [...text.matchAll(/https:\/\/[^\s<>"']+/ig)].map(match => trimSharePunctuation(match[0])).filter(value => {
    try { const url = new URL(value); return isAmapPoiUrl(url) || isAmapMarkerUrl(url); } catch { return false; }
  });
  const shortGoogleLinks = [...text.matchAll(/https:\/\/[^\s<>"']+/ig)].some(match => {
    try {
      const url = new URL(match[0].replace(/[),，。；]+$/g, ''));
      return url.protocol === 'https:' && ['maps.app.goo.gl', 'goo.gl'].includes(url.hostname.toLowerCase());
    } catch { return false; }
  });
  if (shortGoogleLinks && !googleMatches.length)
    return { kind: 'unsupported', reason: '这是 Google 地图短链接，需先联网展开为完整地点链接后才能导入。' };
  const httpsLinks = [...text.matchAll(/https?:\/\/[^\s<>"']+/ig)];
  if (tencentMatches.length && [...text.matchAll(/(?:https?|qqmap):\/\/[^\s<>"']+/ig)].length !== 1)
    return { kind: 'unsupported', reason: UNSUPPORTED };
  if ((googleMatches.length || amapMatches.length) && httpsLinks.length !== 1) return { kind: 'unsupported', reason: UNSUPPORTED };
  if (geoMatches.length + tencentMatches.length + googleMatches.length + amapMatches.length !== 1) return { kind: 'unsupported', reason: UNSUPPORTED };
  if (amapMatches.length === 1) {
    const url = new URL(amapMatches[0]!);
    return isAmapMarkerUrl(url) ? parseAmapMarker(amapMatches[0]!) : parseAmapPoi(amapMatches[0]!);
  }
  if (geoMatches.length === 1) {
    const match = geoMatchResults[0]!;
    const tail = text.slice(match.index! + match[0].length);
    if (tail.trim() && !/^[\s，。；;)]*$/.test(tail)) return { kind: 'unsupported', reason: UNSUPPORTED };
    const decoded = decodeUriText(geoMatches[0]);
    return decoded ? parseGeoUri(decoded) : { kind: 'unsupported', reason: UNSUPPORTED };
  }
  if (tencentMatches.length === 1) return parseTencentCoordinateUrl(tencentMatches[0]!);
  const google = googleMatches[0]!;
  const prefix = text.slice(0, google.index).split(/\r?\n/).map(line => line.trim()).filter(Boolean).at(-1) ?? '';
  return parseGoogleMaps(google.url, sharedName, prefix);
}
