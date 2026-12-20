import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { parseHTML } from 'linkedom';
import { explicitTripMode } from '../modules/aiTrip/routeIntent.ts';

test('explicit drawing and travel choices override the model with the current user request', () => {
  assert.equal(explicitTripMode('改成自驾'), 'auto');
  assert.equal(explicitTripMode('我骑车过去'), 'bicycle');
  assert.equal(explicitTripMode('不骑行，改徒步'), 'pedestrian');
  assert.equal(explicitTripMode('不要骑行了'), 'pins');
  assert.equal(explicitTripMode('自驾，地图上只标点'), 'pins');
  assert.equal(explicitTripMode('骑行，地图只画示意线'), 'line');
  assert.equal(explicitTripMode('坐地铁过去'), 'pins');
  assert.equal(explicitTripMode('推荐北京路步行街附近的公园'), undefined);
});

test('AI road drafts wait for every stop, retry on demand and keep their appearance', async t => {
  const {window}=parseHTML('<html><body><div id="root"></div></body></html>');
  Object.assign(globalThis,{window,document:window.document,IS_REACT_ACT_ENVIRONMENT:true});
  const nativeEvent=globalThis.Event;
  globalThis.Event=window.Event;
  t.after(()=>{globalThis.Event=nativeEvent;});
  const prefs=new Map([['trip-auto-origin','off']]);
  globalThis.localStorage={getItem:k=>prefs.get(k)??null,setItem:(k,v)=>prefs.set(k,v),removeItem:k=>prefs.delete(k)};
  t.after(()=>{delete globalThis.localStorage;delete globalThis.mockAutoRoad;});
  t.mock.method(globalThis,'fetch',async () => new Response(''));
  await build({
    entryPoints:['modules/aiTrip/TripChat.tsx'],outdir:'.openai/trip-auto-road-test',
    bundle:true,format:'esm',platform:'node',packages:'external',jsx:'automatic',
    plugins:[{name:'test-route-provider',setup(api){
      api.onResolve({filter:/navigation\/provider(?:\.ts)?$/},()=>({path:'provider',namespace:'road-test'}));
      api.onLoad({filter:/.*/,namespace:'road-test'},()=>({contents:`
        export const planRoute=(...args)=>globalThis.mockAutoRoad(...args);
        export const searchPlacesDetailed=async name=>({places:[
          {name,detail:'昆明市',precision:'poi',coordinates:[name==='甲公园'?102.71:102.73,25.04]},
          ...(name==='乙茶室'?[{name,detail:'昆明市',precision:'poi',coordinates:[102.75,25.04]}]:[])
        ]});
      `}));
    }}],
  });

  const React=await import('react');
  const {createRoot}=await import('react-dom/client');
  const {TripChat}=await import('../.openai/trip-auto-road-test/TripChat.js');
  const root=createRoot(document.getElementById('root'));
  const routeCalls=[];
  let pendingRoute;
  globalThis.mockAutoRoad=(from,to,mode,signal)=>new Promise((resolve,reject)=>{
    routeCalls.push({mode,signal,to:to.coordinates});
    pendingRoute={resolve:()=>resolve({coordinates:[from.coordinates,to.coordinates],distance:2000,duration:600,mode}),reject};
  });
  let answers=0;
  window.GuanyunNative={
    tripAiStart:()=>true,
    tripAiCancel(){},
    tripAiResult(){
      const stops=answers++===0 ? ['甲公园','乙茶室'].map(name=>({name,city:'昆明',note:'游览'})) : [];
      return JSON.stringify({choices:[{message:{content:JSON.stringify({reply:'出行计划',mode:'line',stops})}}]});
    },
  };
  let preview;
  const pick=s=>document.querySelector(s);
  const change=async (s,value)=>React.act(async()=>{
    const element=pick(s);
    element[Object.keys(element).find(k=>k.startsWith('__reactProps$'))].onChange({target:{value},currentTarget:{value}});
  });
  const click=async s=>React.act(async()=>pick(s).click());
  const send=async message=>{
    await change('[aria-label="攻略消息"]',message);
    await click('[aria-label="发送消息"]');
  };
  const assertMode=mode=>assert.equal(routeCalls.at(-1)?.mode,mode);
  const expectRouteCount=count=>assert.equal(routeCalls.length,count);

  await React.act(async()=>root.render(React.createElement(TripChat,{onPreview:p=>{preview=p;},onClose(){},onSave(){}})));
  await click('[aria-label="服务设置"]');
  await change('input[type=password]','example-only');
  await click('[aria-label="返回对话"]');
  await send('在昆明自驾去甲公园和乙茶室');
  expectRouteCount(0);
  assert.equal(preview.pins.length,1);
  await click('.trip-return button');
  assert.equal(pick('[aria-label="绘制方式"]').value,'auto');
  await change('[aria-label="核对乙茶室"]','0');
  expectRouteCount(1);
  assertMode('auto');
  assert.equal(preview.lines.length,0);
  await React.act(async()=>pendingRoute.reject(new Error('route unavailable')));
  assert.match(pick('[role="status"]').textContent,/规划失败/);
  expectRouteCount(1);
  await click('.trip-stops > button');
  expectRouteCount(2);
  await React.act(async()=>pendingRoute.resolve());
  assert.equal(preview.lines.length,1);

  await click('.trip-stops [aria-label="橙色"]');
  await change('[aria-label="路线粗细"]','5');
  expectRouteCount(2);
  assert.deepEqual(preview.lines[0].style,{color:'#ff7f00',width:5});
  await click('[aria-label="自动规划道路"]');
  assert.equal(prefs.get('trip-auto-road'),'off');
  await send('改成徒步');
  expectRouteCount(2);
  await click('.trip-return button');
  await click('[aria-label="自动规划道路"]');
  expectRouteCount(3);
  assertMode('pedestrian');
  const stop=[...document.querySelectorAll('button')].find(b=>b.textContent==='停止');
  await React.act(async()=>stop.click());
  assert.equal(routeCalls[2].signal.aborted,true);
  expectRouteCount(3);
  const stoppedRoute=pendingRoute;
  assert.equal(preview.lines.length,0);

  await click('[aria-label="自动规划道路"]');
  expectRouteCount(3);
  await click('[aria-label="自动规划道路"]');
  expectRouteCount(4);
  assertMode('pedestrian');
  await React.act(async()=>stoppedRoute.resolve());
  assert.equal(preview.lines.length,0);
  await React.act(async()=>pendingRoute.resolve());
  await change('[aria-label="绘制方式"]','bicycle');
  expectRouteCount(5);
  assertMode('bicycle');
  await React.act(async()=>pendingRoute.resolve());
  assert.deepEqual(preview.lines[0].style,{color:'#ff7f00',width:5});
  await click('.trip-actions .trip-primary');
  const [saved]=JSON.parse(prefs.get('shantu-guides-v1'));
  assert.deepEqual(saved.preview.lines[0].style,{color:'#ff7f00',width:5});
  await click('.trip-return button');
  await click('.trip-stops [aria-label="蓝色"]');
  await click('.trip-actions .trip-primary');
  expectRouteCount(5);
  const guides=JSON.parse(prefs.get('shantu-guides-v1'));
  assert.equal(guides.length,1);
  assert.equal(guides[0].id,saved.id);
  assert.deepEqual(guides[0].preview.lines[0].style,{color:'#377eb8',width:5});
  await React.act(async()=>root.unmount());
});
