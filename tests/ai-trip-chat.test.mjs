import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { parseHTML } from 'linkedom';

test('AI chat keeps follow-up context, previews sourced points and does not expose a key to other services', async t => {
  const { window }=parseHTML('<html><body><div id="root"></div></body></html>');
  Object.assign(globalThis,{window,document:window.document,IS_REACT_ACT_ENVIRONMENT:true});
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
  window.GuanyunNative={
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
  await change('input[type=password]','example-only');
  await click('.trip-settings button');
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
  assert.equal(pick('input[type=password]').value,'');
  await React.act(async()=>root.unmount());

  let state='locked';
  const fake='A'.repeat(22);
  window.GuanyunNative={
    tripGeminiState:()=>state,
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
  await change('input[type=password]','wrong');
  await click('.trip-settings .trip-primary');
  assert.match(document.body.textContent,/未能解锁/);
  assert.equal(pick('input[type=password]').value,'');
  await change('input[type=password]',fake);
  await click('.trip-settings .trip-primary');
  assert.match(document.body.textContent,/本机已启用/);
  assert.ok(!document.body.textContent.includes(fake));
  await React.act(async()=>privateRoot.unmount());
});
