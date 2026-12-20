import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { parseHTML } from 'linkedom';

test('AI chat keeps follow-up context, previews sourced points and does not expose a key to other services', async t => {
  const { window }=parseHTML('<html><body><div id="root"></div></body></html>');
  Object.assign(globalThis,{window,document:window.document,IS_REACT_ACT_ENVIRONMENT:true});
  const prefs=new Map();
  globalThis.localStorage={getItem:k=>prefs.get(k)??null,setItem:(k,v)=>prefs.set(k,v)};
  t.after(()=>{delete globalThis.localStorage;});
  await build({
    entryPoints:['modules/aiTrip/TripChat.tsx'],outdir:'.openai/trip-ui-test',
    bundle:true,format:'esm',platform:'node',packages:'external',jsx:'automatic',
    plugins:[{name:'local-trip-candidates',setup(api){
      api.onResolve({filter:/navigation\/provider$/},()=>({path:'provider',namespace:'trip'}));
      api.onLoad({filter:/.*/,namespace:'trip'},()=>({contents:
        "export const searchPlacesDetailed=async (name)=>({places:[{name,detail:'昆明市',precision:'poi',coordinates:[name==='甲公园'?102.71:102.73,25.04]}]});"}));
    }}],
  });
  const React=await import('react');
  const {createRoot}=await import('react-dom/client');
  const {TripChat}=await import('../.openai/trip-ui-test/TripChat.js');
  const root=createRoot(document.getElementById('root'));
  const calls=[];
  let preview;
  let proxy={mode:'auto',address:'',detected:'127.0.0.1:7890'};
  window.GuanyunNative={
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
    assert.equal(path,'/poi-osm/yunnan.tsv');
    return new Response('');
  });
  const pick=s=>document.querySelector(s);
  const change=async (s,value)=>React.act(async()=>{
    const e=pick(s);
    e[Object.keys(e).find(k=>k.startsWith('__reactProps$'))].onChange({target:{value}});
  });
  const click=async s=>React.act(async()=>pick(s).click());
  await React.act(async()=>root.render(React.createElement(TripChat,{onPreview:p=>{preview=p;},onClose(){},onSave(){}})));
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
  await change('textarea','昆明看公园喝茶');
  await click('[aria-label="发送消息"]');
  assert.equal(preview.pins.length,2);
  assert.equal(preview.lines.length,1);
  await change('textarea','不喝茶了');
  await click('[aria-label="发送消息"]');
  assert.equal(calls.length,2);
  assert.deepEqual(calls[1].messages.map(m=>m.role),['system','user','assistant','user']);
  assert.equal(preview.pins.length,1);
  assert.equal(preview.lines.length,0);
  assert.ok(!document.body.textContent.includes('example-only'));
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
