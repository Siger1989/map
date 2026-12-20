import { importCoordinate } from '../dataTransfer/coordinateSystem.ts';
import { coordinate, type RoutePlace } from './types.ts';

const storageKey = 'shantu.poi.service.v1';
export const merchantConfigChanged = 'shantu-poi-service-changed';
export function merchantEndpoint(input: string) {
  if (!input.trim()) return '';
  const url = new URL(input.trim());
  if (url.protocol !== 'https:' || url.username || url.password || url.hash || url.search ||
      !['/', '/api/place-search'].includes(url.pathname) || url.hostname === 'restapi.amap.com') throw new Error('请输入山兔检索服务的 HTTPS 域名，不能填写密钥');
  return url.origin + '/api/place-search';
}

export function configuredMerchantEndpoint() {
  try {
    return merchantEndpoint(localStorage.getItem(storageKey) ?? process.env.NEXT_PUBLIC_SHANTU_PLACE_API_URL ?? '');
  } catch { return ''; }
}

export function configureMerchantEndpoint(input: string) {
  const endpoint = merchantEndpoint(input);
  localStorage.setItem(storageKey, endpoint);
  window.dispatchEvent(new Event(merchantConfigChanged));
}

export async function findMerchants(endpoint: string, query: string, city: string, signal: AbortSignal, transport = fetch) {
  const term = query.trim();
  if (!endpoint || term.length < 2 || term.length > 100 || !/\p{L}/u.test(term) || /:\/\/|geo:|www\./i.test(term)) return [];
  signal.throwIfAborted();
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal.addEventListener('abort', abort, { once: true });
  const timeout = setTimeout(abort, 5500);
  try {
    const response = await transport(merchantEndpoint(endpoint), {
      method: 'POST', credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', cache: 'no-store',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify({ query: term, city: city.trim().slice(0, 48) }), signal: controller.signal,
    });
    if (!response.ok) throw new Error('商户检索服务不可用');
    const data = await response.json() as { ok?: unknown; places?: unknown } | null;
    signal.throwIfAborted();
    if (data?.ok !== true || !Array.isArray(data.places)) throw new Error('商户检索未返回有效结果');
    const places: RoutePlace[] = [];
    for (const p of data.places.slice(0, 20)) {
      if (!coordinate(p?.coordinates) || p.coordinates.length !== 2 || typeof p.name !== 'string' || !p.name.trim()) continue;
      const coordinates = importCoordinate(p.coordinates, 'gcj02');
      if (!coordinate(coordinates)) continue;
      places.push({ name: p.name.trim(), coordinates, detail: typeof p.detail === 'string' ? p.detail : '',
        source: 'amap', precision: 'poi', coordinateSystem: 'WGS84' });
    }
    return places;
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener('abort', abort);
  }
}
