import test from 'node:test';
import assert from 'node:assert/strict';
import { requestTrip, GEMINI_CHAT, listTripModels } from '../modules/aiTrip/client.ts';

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

test('system requires stops for travel plans, separates place and city, and avoids unrelated chat', async () => {
  const oldFetch=globalThis.fetch; let body;
  globalThis.fetch=async(_url,opts)=>{body=JSON.parse(opts.body);return new Response(JSON.stringify(openai(answer)),{status:200});};
  try {
    await requestTrip(config,[{role:'user',content:'安排杭州一日游'}],new AbortController().signal);
    const prompt=body.messages[0].content;
    assert.match(prompt,/必须.*具体可识别地点.*stops/s);
    assert.match(prompt,/name与city分开/);
    assert.match(prompt,/普通闲聊.*不得转成站点/);
    assert.match(prompt,/不得虚构距离/);
  } finally {globalThis.fetch=oldFetch;}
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

test('device Gemini stays on Google and never passes a key through JS or falls back to fetch', async t => {
  const cfg = { baseUrl: GEMINI_CHAT, model: 'gemini-3.1-flash-lite', key: '', deviceGemini: true };
  const run = setup => requestTrip(setup, [{role:'user',content:'昆明半日游'}], new AbortController().signal);
  const web = t.mock.method(globalThis, 'fetch', async () => { throw new Error('unexpected fetch'); });
  let count = 0;
  await withWindow({
    tripGeminiStart(...args) {
      count++;
      assert.equal(args.length,2);
      const data = JSON.parse(args[1]);
      assert.equal(data.response_format.type, 'json_object');
      assert.equal(data.model,cfg.model);
      assert.equal('key' in data,false);
      return true;
    },
    tripAiResult: () => JSON.stringify(openai(answer)), tripAiCancel() {}
  }, async () => {
    assert.deepEqual(await run(cfg), answer);
    await assert.rejects(run({...cfg,baseUrl:config.baseUrl}));
    assert.equal(count,1);
  });
  await withWindow({},async () => { await assert.rejects(run(cfg)); });
  assert.equal(web.mock.callCount(),0);
});

test('AI network errors explain missing proxy, timeout and unreachable hosts without retrying', async () => {
  for (const [code,message] of [[-1,/未找到本机代理/],[-2,/超时/],[-3,/无法连接/]]) {
    let attempts=0;
    await withWindow({
      tripAiStart() { attempts++; return true; },
      tripAiResult: () => JSON.stringify({shantuError:'failure',code}),
      tripAiCancel() {}
    }, async () => {
      await assert.rejects(requestTrip(config,[{role:'user',content:'go'}],new AbortController().signal),message);
      assert.equal(attempts,1);
    });
  }
});

test('Gemini catalog keeps future, preview and special-purpose IDs on the fixed device bridge', async () => {
  const cfg={baseUrl:GEMINI_CHAT,model:'',key:'',deviceGemini:true};
  let called=0;
  await withWindow({
    tripGeminiModels(...args){assert.equal(args.length,1);called++;return true;},
    tripAiResult:()=>JSON.stringify({data:[
      {id:'models/gemini-4-neon'}, {id:'models/gemini-pro-latest'}, {id:'models/gemini-4-neon'},
      {id:'models/gemini-3.8-live'}, {id:'models/future-preview'}, {id:'<invalid>'}
    ]}), tripAiCancel(){}
  },async()=>{
    const models=await listTripModels(cfg,new AbortController().signal);
    assert.deepEqual(new Set(models),new Set(['gemini-4-neon','gemini-pro-latest','gemini-3.8-live','future-preview']));
    await assert.rejects(listTripModels({...cfg,baseUrl:config.baseUrl},new AbortController().signal));
    assert.equal(called,1);
  });
});

test('custom API catalogs reuse the provider endpoint, without following redirects or sending a prompt', async t=>{
  const get=t.mock.method(globalThis,'fetch',async(url,opts)=>{
    assert.equal(String(url),'https://example.test/v1/models');
    assert.equal(opts.method,'GET');
    assert.equal(opts.redirect,'error');
    assert.equal(opts.body,undefined);
    return new Response(JSON.stringify({data:[{id:'lab/new-model:free'}]}));
  });
  assert.deepEqual(await listTripModels(config,new AbortController().signal),['lab/new-model:free']);
  assert.equal(get.mock.callCount(),1);
});

test('location and article are explicit one-turn inputs; inline image and supported style reach the model',async()=>{
  let body;
  const reply={reply:'按顺序骑行',mode:'bicycle',stops:[{name:'当前位置',city:'昆明',note:'补水15分钟',icon:'water',color:'#01aaff'}]};
  await withWindow({tripAiStart(id,url,key,b){body=JSON.parse(b);return true;},tripAiResult:()=>JSON.stringify(openai(reply)),tripAiCancel(){}},async()=>{
    const inputs={context:'测试出发地',article:'公开文章测试',image:'data:image/jpeg;base64,YQ=='};
    const q=[{role:'user',content:'做攻略'}];
    assert.deepEqual(await requestTrip(config,q,new AbortController().signal,inputs),reply);
    const content=body.messages.at(-1).content;
    assert.equal(content[1].image_url.url,inputs.image);
    assert.ok(content[0].text.includes(inputs.context)&&content[0].text.includes(inputs.article));
    await requestTrip(config,q,new AbortController().signal);
    assert.equal(body.messages.at(-1).content,'做攻略');
    await assert.rejects(requestTrip(config,q,new AbortController().signal,{image:'https://invalid.test/picture'}));
  });
});
