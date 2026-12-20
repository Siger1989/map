import assert from 'node:assert/strict';
import test from 'node:test';
import { POST, OPTIONS } from '../app/api/place-search/route.ts';

const origin = 'https://appassets.androidplatform.net';
function request(body, options = {}) {
  return new Request('https://example.test/api/place-search', {
    method: options.method ?? 'POST',
    headers: { 'Content-Type': options.contentType ?? 'text/plain', ...(options.origin ? { Origin: options.origin } : {}), ...(options.ip ? { 'cf-connecting-ip': options.ip } : {}) },
    body: options.method === 'OPTIONS' ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  });
}

test('disabled unless server key and explicit enable flag are configured', async () => {
  const oldFlag = process.env.SHANTU_AMAP_POI_ENABLED; const oldKey = process.env.SHANTU_AMAP_WEB_KEY;
  delete process.env.SHANTU_AMAP_POI_ENABLED; delete process.env.SHANTU_AMAP_WEB_KEY;
  try { const response = await POST(request({ query: 'coffee' })); assert.equal(response.status, 503); }
  finally { if (oldFlag === undefined) delete process.env.SHANTU_AMAP_POI_ENABLED; else process.env.SHANTU_AMAP_POI_ENABLED = oldFlag; if (oldKey === undefined) delete process.env.SHANTU_AMAP_WEB_KEY; else process.env.SHANTU_AMAP_WEB_KEY = oldKey; }
});

test('uses fixed AMap endpoint and returns filtered raw GCJ-02 coordinates', async () => {
  const oldFlag = process.env.SHANTU_AMAP_POI_ENABLED; const oldKey = process.env.SHANTU_AMAP_WEB_KEY; const oldFetch = globalThis.fetch;
  process.env.SHANTU_AMAP_POI_ENABLED = '1'; process.env.SHANTU_AMAP_WEB_KEY = 'SYNTHETIC_KEY';
  let called;
  globalThis.fetch = async (url, options) => { called = { url: new URL(url), options }; return Response.json({ status: '1', pois: [
    { name: '测试店', address: '测试路1号', location: '116.4,39.9' },
    { name: '', location: '116,39' }, { name: '坏坐标', location: '181,39' },
  ] }); };
  try {
    const response = await POST(request({ query: '面包店', city: '北京' }, { origin, ip: 'test-success' }));
    assert.equal(response.status, 200); assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await response.json(), { ok: true, places: [{ name: '测试店', detail: '测试路1号', coordinates: [116.4, 39.9] }] });
    assert.equal(called.url.origin + called.url.pathname, 'https://restapi.amap.com/v3/place/text');
    assert.equal(called.url.searchParams.get('key'), 'SYNTHETIC_KEY'); assert.equal(called.url.searchParams.get('keywords'), '面包店');
    assert.equal(called.url.searchParams.get('city'), '北京'); assert.equal(called.url.searchParams.get('citylimit'), 'false');
    assert.equal(called.url.searchParams.get('offset'), '20'); assert.equal(called.url.searchParams.get('page'), '1');
    assert.equal(called.url.searchParams.get('extensions'), 'base'); assert.equal(called.options.redirect, 'manual');
  } finally { globalThis.fetch = oldFetch; if (oldFlag === undefined) delete process.env.SHANTU_AMAP_POI_ENABLED; else process.env.SHANTU_AMAP_POI_ENABLED = oldFlag; if (oldKey === undefined) delete process.env.SHANTU_AMAP_WEB_KEY; else process.env.SHANTU_AMAP_WEB_KEY = oldKey; }
});

test('rejects hostile origins, malformed input, and returns preflight only to allowed origins', async () => {
  assert.equal((await POST(request({ query: 'shop' }, { origin: 'https://evil.test' }))).status, 403);
  assert.equal((await POST(request({ query: 'shop' }, { contentType: 'application/json' }))).status, 415);
  const response = OPTIONS(request(null, { method: 'OPTIONS', origin }));
  assert.equal(response.status, 204); assert.equal(response.headers.get('access-control-allow-origin'), origin);
  const denied = OPTIONS(request(null, { method: 'OPTIONS', origin: 'https://evil.test' })); assert.equal(denied.status, 403);
});
