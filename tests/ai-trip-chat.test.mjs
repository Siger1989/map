import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { parseHTML } from 'linkedom';

test('AI chat keeps follow-up context, previews sourced points and does not expose a key to other services', async t => {
  const { window }=parseHTML('<html><body><div id="root"></div></body></html>');
  Object.assign(globalThis,{window,document:window.document,IS_REACT_ACT_ENVIRONMENT:true});
  const nativeEvent=globalThis.Event;
  globalThis.Event=window.Event;
  t.after(()=>{globalThis.Event=nativeEvent;});
  const prefs=new Map();
  globalThis.localStorage={getItem:k=>prefs.get(k)??null,setItem:(k,v)=>prefs.set(k,v),removeItem:k=>prefs.delete(k)};
  t.after(()=>{delete globalThis.localStorage;});
  await build({
    entryPoints:['modules/aiTrip/TripChat.tsx'],outdir:'.openai/trip-ui-test',
    bundle:true,format:'esm',platform:'node',packages:'external',jsx:'automatic',
    plugins:[{name:'local-trip-candidates',setup(api){
      api.onResolve({filter:/navigation\/provider(?:\.ts)?$/},()=>({path:'provider',namespace:'trip'}));
      api.onLoad({filter:/.*/,namespace:'trip'},()=>({contents:
        "export const planRoute=async (a,b,mode)=>({coordinates:[a.coordinates,b.coordinates],distance:3000,duration:900,mode});export const searchPlacesDetailed=async (name)=>({places:[{name,detail:'昆明市',precision:'poi',coordinates:[name==='甲公园'?102.71:102.73,25.04]}]});"}));
    }}],
  });
  const React=await import('react');
  const {createRoot}=await import('react-dom/client');
  const {TripChat}=await import('../.openai/trip-ui-test/TripChat.js');
  const root=createRoot(document.getElementById('root'));
  const calls=[];
  let preview,focus,persisted;
  let articleCalls=0;
  const contextRequests=[];
  const fix={coordinates:[102.71,25.05],timestamp:Date.now(),accuracy:8};
  let proxy={mode:'auto',address:'',detected:'127.0.0.1:7890'};
  window.GuanyunNative={
    tripArticleStart(id,url){articleCalls++;assert.equal(url,'https://example.invalid/guide');return true;},
    tripArticleResult(){return '测试文章，推荐桥头休息。';},
    tripArticleCancel(){},
    tripAiProxyInfo:()=>JSON.stringify(proxy),
    tripAiProxySave(mode,address){proxy={...proxy,mode,address};return true;},
    tripAiStart(id,url,key,body){
      assert.equal(key,'example-only');
      assert.equal(url,'https://api.openai.com/v1/chat/completions');
      assert.ok(!body.includes(key));
      calls.push(JSON.parse(body));return true;
    },
    tripAiResult(){
      const names=calls.length===1?['甲公园','乙茶室']:['甲公园'];
      const answer={reply:'按要求安排',stops:names.map(name=>({name,city:'昆明',note:'停留一刻钟'}))};
      return JSON.stringify({choices:[{message:{content:JSON.stringify(answer)}}]});
    },
    tripAiCancel(){}
  };
  t.mock.method(globalThis,'fetch',async path=>{
    if(String(path).startsWith('https:')) {
      contextRequests.push(String(path));
      if(path.includes('/reverse'))return Response.json({features:[{properties:{city:'昆明'}}]});
      if(path.includes('/elevation'))return Response.json({elevation:[1910]});
      if(path.includes('/forecast'))return Response.json({daily:{time:['2026-12-21'],temperature_2m_min:[9],temperature_2m_max:[18],precipitation_probability_max:[20],wind_speed_10m_max:[11]}});
    }
    assert.equal(path,'/poi-osm/yunnan.tsv');
    return new Response('');
  });
  const pick=s=>document.querySelector(s);
  const change=async (s,value)=>React.act(async()=>{
    const e=pick(s);
    e[Object.keys(e).find(k=>k.startsWith('__reactProps$'))].onChange({target:{value}});
  });
  const click=async s=>React.act(async()=>pick(s).click());
  await React.act(async()=>root.render(React.createElement(TripChat,{fix,onPreview:(p,f,s)=>{preview=p;focus=f;persisted=s;},onClose(){},onSave(){}})));
  await click('[aria-label="服务设置"]');
  assert.match(document.body.textContent,/AI 网络代理/);
  assert.match(document.body.textContent,/127\.0\.0\.1:7890/);
  await change('[aria-label="AI 代理模式"]','proxy');
  assert.equal(proxy.mode,'proxy');
  await change('[aria-label="手动 HTTP 代理"]','127.0.0.1:8888');
  await click('.trip-proxy button');
  assert.equal(proxy.address,'127.0.0.1:8888');
  await click('.trip-proxy button:last-child');
  assert.equal(proxy.mode,'proxy');
  assert.equal(proxy.address,'');
  await change('[aria-label="模型"]','');
  await change('[aria-label="自定义模型"]','test-model');
  await change('select','1');
  await change('select','0');
  assert.match(pick('[aria-label="模型"]').textContent,/test-model/);
  await change('input[type=password]','example-only');
  await click('[aria-label="返回对话"]');
  await change('[aria-label="攻略消息"]','昆明看公园喝茶');
  await click('[aria-label="发送消息"]');
  assert.equal(preview.pins.length,2);
  assert.equal(focus,true);
  assert.match(pick('.trip-return').textContent,/已标 2 站/);
  await click('.trip-return button');
  assert.equal(preview.lines.length,1);
  await change('[aria-label="备注甲公园"]','晨骑前补水');
  assert.equal(preview.pins[0].note,'晨骑前补水');
  await change('[aria-label="绘制方式"]','bicycle');
  assert.equal(preview.lines.length,0);
  await click('.trip-stops > button');
  assert.equal(preview.lines.length,1);
  assert.match(preview.lines[0].name,/骑行/);
  await change('[aria-label="攻略消息"]','不喝茶了');
  await click('[aria-label="发送消息"]');
  assert.equal(calls.length,2);
  await click('.trip-return button');
  assert.match(calls[1].messages.at(-1).content,/晨骑前补水/);
  assert.deepEqual(calls[1].messages.map(m=>m.role),['system','user','assistant','user']);
  assert.equal(preview.pins.length,1);
  assert.equal(preview.lines.length,0);
  assert.ok(!document.body.textContent.includes('example-only'));
  assert.equal(contextRequests.length,0);
  await change('[aria-label="攻略消息"]','根据我的定位规划骑行');
  await click('[aria-label="发送消息"]');
  assert.equal(calls.length,3);
  assert.equal(contextRequests.length,1);
  assert.match(calls[2].messages.at(-1).content,/当前位置 昆明/);
  assert.equal(preview.pins[0].name,'当前位置');
  assert.equal(preview.pins.length,2);
  await click('.trip-return button');
  await click('.trip-auto');
  assert.equal(pick('.trip-auto').getAttribute('aria-checked'),'false');
  await change('[aria-label="攻略消息"]','我在哪');
  await click('[aria-label="发送消息"]');
  assert.equal(contextRequests.length,1);
  assert.ok(!calls[3].messages.at(-1).content.includes('102.71000'));
  await click('.trip-return button');
  await click('[aria-label="行程资料"]');
  await click('.trip-context-actions button');
  assert.equal(contextRequests.length,3);
  await click('.trip-context-actions button:nth-child(2)');
  assert.equal(contextRequests.length,4);
  assert.match(document.body.textContent,/1910/);
  assert.match(document.body.textContent,/Open-Meteo/);
  await click('.trip-done');
  await change('[aria-label="攻略消息"]','从当前位置骑行，参考 https://example.invalid/guide');
  await click('[aria-label="发送消息"]');
  assert.equal(articleCalls,0);
  await click('.trip-materials .trip-compose button');
  assert.equal(articleCalls,1);
  assert.equal(calls.length,4);
  await click('.trip-done');
  await click('[aria-label="发送消息"]');
  assert.equal(calls.length,5);
  assert.match(calls[4].messages.at(-1).content,/桥头休息/);
  assert.match(calls[4].messages.at(-1).content,/102.71000/);
  assert.ok(!calls[4].messages.at(-1).content.includes('https://example.invalid/guide'));
  assert.equal(preview.pins[0].name,'当前位置');
  assert.deepEqual(preview.pins[0].coordinates,fix.coordinates);
  assert.equal(preview.lines.length,0);
  const points=preview.pins.map(p=>p.coordinates);
  await click('.trip-collect');
  const [whole]=JSON.parse(prefs.get('shantu-guides-v1'));
  assert.equal(whole.body,'按要求安排');
  assert.equal(whole.preview.pins.length,2);
  assert.equal(whole.preview.pins[1].note,'停留一刻钟');
  assert.ok(!JSON.stringify(whole).includes('example-only'));
  assert.ok(!JSON.stringify(whole).includes('测试文章，推荐桥头休息'));
  assert.equal(persisted,true);
  assert.equal(focus,true);
  assert.deepEqual(preview.pins.map(p=>p.coordinates),points);
  await click('.trip-return button');
  await click('.trip-actions button');
  assert.equal(persisted,true);
  assert.equal(focus,true);
  assert.deepEqual(preview.pins.map(p=>p.coordinates),points);
  await click('.trip-return button');
  await click('[aria-label="服务设置"]');
  await change('select','1');
  assert.equal(proxy.mode,'proxy');
  assert.match(document.body.textContent,/仅通过本机代理/);
  await change('select','0');
  assert.match(pick('[aria-label="模型"]').textContent,/test-model/);
  assert.equal(calls[0].model,'test-model');
  assert.ok(!JSON.stringify([...prefs]).includes('example-only'));
  await change('select','1');
  assert.equal(pick('input[type=password]').value,'');
  await React.act(async()=>root.unmount());

  let state='locked';
  const fake='A'.repeat(22);
  window.GuanyunNative={
    tripGeminiState:()=>state,
    tripGeminiModels(){return true;},
    tripAiResult:()=>JSON.stringify({data:[{id:'models/gemini-future-pro'},{id:'models/gemini-future-image'}]}),
    tripAiCancel(){},
    tripGeminiUnlock(code){
      if(code!==fake) return false;
      state='ready';
      return true;
    }
  };
  const privateRoot=createRoot(document.getElementById('root'));
  await React.act(async()=>privateRoot.render(React.createElement(TripChat,{onPreview(){},onClose(){},onSave(){}})));
  assert.match(document.body.textContent,/解锁 Gemini/);
  await click('.trip-intro .trip-primary');
  assert.match(pick('[aria-label="模型"]').textContent,/gemini-4-argon/);
  await change('[aria-label="模型"]','gemini-3.8-flash');
  await change('input[type=password]','wrong');
  await click('.trip-settings .trip-primary');
  assert.match(document.body.textContent,/未能解锁/);
  assert.equal(pick('input[type=password]').value,'');
  await change('input[type=password]',fake);
  await click('.trip-settings .trip-primary');
  assert.match(document.body.textContent,/本机已启用/);
  assert.ok(!document.body.textContent.includes(fake));
  assert.match(document.body.textContent,/gemini-3.8-flash/);
  await click('[aria-label="服务设置"]');
  await click('[aria-label="刷新模型"]');
  const menu=pick('[aria-label="模型"]');
  assert.match(menu.textContent,/gemini-future-pro/);
  assert.match(menu.textContent,/gemini-future-image/);
  assert.match(menu.textContent,/gemini-3.8-flash/);
  await change('[aria-label="模型"]','gemini-future-pro');
  await React.act(async()=>privateRoot.unmount());
  const reopened=createRoot(document.getElementById('root'));
  await React.act(async()=>reopened.render(React.createElement(TripChat,{onPreview(){},onClose(){},onSave(){}})));
  assert.match(document.body.textContent,/gemini-future-pro/);
  await React.act(async()=>reopened.unmount());
});
