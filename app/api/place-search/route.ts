const AMAP_ENDPOINT = 'https://restapi.amap.com/v3/place/text';
const MAX_BODY_BYTES = 4096;
const TIMEOUT_MS = 5000;
const ALLOWED_ORIGIN = 'https://appassets.androidplatform.net';
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 30;

type Place = { name: string; detail: string; coordinates: [number, number] };
const hits = new Map<string, { start: number; count: number }>();

function corsHeaders(request: Request): Headers {
  const headers = new Headers({ 'Cache-Control': 'no-store', Vary: 'Origin' });
  const origin = request.headers.get('origin');
  let allowed = origin === ALLOWED_ORIGIN;
  if (origin && !allowed) {
    try { allowed = new URL(request.url).origin === origin; } catch { allowed = false; }
  }
  if (allowed && origin) {
    headers.set('Access-Control-Allow-Origin', origin);
    headers.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
    headers.set('Access-Control-Allow-Headers', 'Content-Type');
    headers.set('Access-Control-Max-Age', '600');
  }
  return headers;
}

function json(request: Request, status: number, body: unknown): Response {
  const headers = corsHeaders(request);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  return new Response(JSON.stringify(body), { status, headers });
}

function rateLimited(request: Request): boolean {
  const key = request.headers.get('cf-connecting-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  const now = Date.now();
  const old = hits.get(key);
  if (!old || now - old.start >= RATE_WINDOW_MS) {
    if (!old && hits.size >= 10_000) {
      for (const [k, v] of hits) if (now - v.start >= RATE_WINDOW_MS) hits.delete(k);
      if (hits.size >= 10_000) return true;
    }
    hits.set(key, { start: now, count: 1 });
    return false;
  }
  old.count += 1;
  return old.count > RATE_LIMIT;
}

async function readBody(request: Request): Promise<unknown> {
  const declared = Number(request.headers.get('content-length') ?? 0);
  if (declared > MAX_BODY_BYTES) throw new Error('too-large');
  if (!request.body) throw new Error('invalid');
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) { await reader.cancel(); throw new Error('too-large'); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return JSON.parse(new TextDecoder().decode(bytes));
}

function parsePlaces(input: unknown): Place[] {
  const data = input as { status?: unknown; pois?: unknown } | null;
  if (data?.status !== '1' || !Array.isArray(data.pois)) throw new Error('upstream');
  return data.pois.slice(0, 20).flatMap((poi: Record<string, unknown> | null) => {
    const name = typeof poi?.name === 'string' ? poi.name.trim().slice(0, 160) : '';
    const detail = [...new Set([poi?.pname, poi?.cityname, poi?.adname, poi?.address]
      .map(value => typeof value === 'string' ? value.trim() : '').filter(Boolean))].join(' ').slice(0, 240);
    if (!name || typeof poi?.location !== 'string') return [];
    const parts = poi.location.split(',');
    if (parts.length !== 2 || parts.some(value => !/^-?\d+(?:\.\d+)?$/.test(value.trim()))) return [];
    const lon = Number(parts[0]); const lat = Number(parts[1]);
    if (!Number.isFinite(lon) || !Number.isFinite(lat) || lon < -180 || lon > 180 || lat < -90 || lat > 90 || (lon === 0 && lat === 0)) return [];
    return [{ name, detail, coordinates: [lon, lat] as [number, number] }];
  });
}

export function OPTIONS(request: Request): Response {
  if (!corsHeaders(request).has('Access-Control-Allow-Origin')) return new Response(null, { status: 403, headers: corsHeaders(request) });
  return new Response(null, { status: 204, headers: corsHeaders(request) });
}

export async function POST(request: Request): Promise<Response> {
  const headers = corsHeaders(request);
  const origin = request.headers.get('origin');
  if (origin && !headers.has('Access-Control-Allow-Origin')) return json(request, 403, { ok: false, error: 'origin_not_allowed' });
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'text/plain') return json(request, 415, { ok: false, error: 'content_type_must_be_text_plain' });
  if (process.env.SHANTU_AMAP_POI_ENABLED !== '1' || !process.env.SHANTU_AMAP_WEB_KEY) return json(request, 503, { ok: false, error: 'poi_search_unavailable' });
  if (rateLimited(request)) return json(request, 429, { ok: false, error: 'rate_limited' });
  let payload: any;
  try { payload = await readBody(request); } catch (error) { return json(request, error instanceof Error && error.message === 'too-large' ? 413 : 400, { ok: false, error: 'invalid_request' }); }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return json(request, 400, { ok: false, error: 'invalid_request' });
  const query = typeof payload.query === 'string' ? payload.query.trim() : '';
  const city = payload.city === undefined ? '' : typeof payload.city === 'string' ? payload.city.trim() : null;
  if (!query || query.length > 100 || /[\u0000-\u001f\u007f]/.test(query) || city === null || (city && (city.length > 50 || /[\u0000-\u001f\u007f]/.test(city)))) return json(request, 400, { ok: false, error: 'invalid_query' });
  const url = new URL(AMAP_ENDPOINT);
  url.searchParams.set('keywords', query);
  url.searchParams.set('key', process.env.SHANTU_AMAP_WEB_KEY);
  url.searchParams.set('offset', '20'); url.searchParams.set('page', '1'); url.searchParams.set('extensions', 'base');
  if (city) url.searchParams.set('city', city);
  url.searchParams.set('citylimit', 'false');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, { method: 'GET', redirect: 'manual', cache: 'no-store', signal: controller.signal, headers: { Accept: 'application/json' } });
    if (!response.ok || response.status >= 300) return json(request, 502, { ok: false, error: 'upstream_unavailable' });
    let data: unknown;
    try { data = await response.json(); } catch { return json(request, 502, { ok: false, error: 'upstream_unavailable' }); }
    try { return json(request, 200, { ok: true, places: parsePlaces(data) }); }
    catch { return json(request, 502, { ok: false, error: 'upstream_unavailable' }); }
  } catch { return json(request, 502, { ok: false, error: 'upstream_unavailable' }); }
  finally { clearTimeout(timer); }
}
