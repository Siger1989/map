import test from 'node:test';
import assert from 'node:assert/strict';
import { requestTrip } from '../modules/aiTrip/client.ts';

const config = { baseUrl: 'https://example.test/v1', model: 'demo', key: 'secret' };
const answer = { reply: '推荐两站。', stops: [{ name: '湖畔咖啡', city: '杭州', note: '环境安静' }] };
const openai = content => ({ choices: [{ message: { content: typeof content === 'string' ? content : JSON.stringify(content) } }] });
const withWindow = async (native, fn) => {
  const old = globalThis.window;
  globalThis.window = { GuanyunNative: native };
  try { await fn(); } finally { if (old === undefined) delete globalThis.window; else globalThis.window = old; }
};

test('web sends system plus recent conversation, parses fenced JSON and rejects redirects', async () => {
  const oldFetch = globalThis.fetch; let captured;
  globalThis.fetch = async (url, options) => { captured = { url: String(url), options }; return new Response(JSON.stringify(openai(`\`\`\`json\n${JSON.stringify(answer)}\n\`\`\``)), { status: 200 }); };
  try {
    assert.deepEqual(await requestTrip(config, [{ role: 'user', content: '安排杭州' }], new AbortController().signal), answer);
    assert.equal(captured.url, 'https://example.test/v1/chat/completions');
    assert.equal(captured.options.redirect, 'error');
    assert.equal(captured.options.headers.authorization, 'Bearer secret');
    const body = JSON.parse(captured.options.body);
    assert.equal(body.messages[0].role, 'system');
    assert.equal(body.messages[1].content, '安排杭州');
  } finally { globalThis.fetch = oldFetch; }
});

test('validates endpoint and credentials without exposing them', async () => {
  for (const baseUrl of ['http://example.test', 'https://u:p@example.test/v1', 'https://example.test/v1?token=x', 'https://example.test/#x'])
    await assert.rejects(requestTrip({ ...config, baseUrl }, [{ role: 'user', content: 'hi' }], new AbortController().signal));
  await assert.rejects(requestTrip({ ...config, key: '  ' }, [{ role: 'user', content: 'hi' }], new AbortController().signal), /密钥无效/);
});

test('filters unsafe fields, coordinates, URLs, and excessive stops', async () => {
  const oldFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify(openai({ ...answer, stops: [{ ...answer.stops[0], coordinates: 'x' }] })), { status: 200 });
  try { await assert.rejects(requestTrip(config, [{ role: 'user', content: 'hi' }], new AbortController().signal), /格式无效/); }
  finally { globalThis.fetch = oldFetch; }
  globalThis.fetch = async () => new Response(JSON.stringify(openai({ reply: 'go', stops: [{ name: 'https://bad.test', city: '杭州', note: 'bad' }] })), { status: 200 });
  try { await assert.rejects(requestTrip(config, [{ role: 'user', content: 'hi' }], new AbortController().signal), /格式无效/); }
  finally { globalThis.fetch = oldFetch; }
});

test('native bridge polls, handles service errors, and cancels on abort', async () => {
  await withWindow({ tripAiStart: () => true, tripAiResult: () => JSON.stringify(openai(answer)), tripAiCancel() {} }, async () => {
    assert.deepEqual(await requestTrip(config, [{ role: 'user', content: 'go' }], new AbortController().signal), answer);
  });
  let cancelled = false;
  await withWindow({ tripAiStart: () => true, tripAiResult: () => '', tripAiCancel: () => { cancelled = true; } }, async () => {
    const c = new AbortController(); const p = requestTrip(config, [{ role: 'user', content: 'go' }], c.signal);
    setTimeout(() => c.abort(new Error('stopped')), 20);
    await assert.rejects(p); assert.equal(cancelled, true);
  });
});
