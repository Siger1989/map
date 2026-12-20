import test from 'node:test';
import assert from 'node:assert/strict';
import { needsOrigin, getAutoOrigin } from '../modules/aiTrip/autoOrigin.ts';

test('origin intent is selective',()=>{
  for(const s of ['从我这里骑行去公园','附近有什么好玩的','按定位安排周边游','本地游推荐','现在我的地址是什么','我在哪','我现在在哪儿','明天去骑行','附近咖啡店','帮我做个攻略','我现在在什么位置','周边一日游']) assert.equal(needsOrigin(s),true,s);
  for(const s of ['不要使用定位，介绍下天气','从北京出发去杭州','解释什么是地图','附近的词语用法','翠湖公园附近有什么','从洱海出发骑行','骑行是什么意思','给我规划杭州一日游']) assert.equal(needsOrigin(s),false,s);
});
test('fresh device fix becomes compatible trip origin',async t=>{
 t.mock.method(globalThis,'fetch',async()=>Response.json({features:[{properties:{city:'上海市',street:'测试路'}}]}));
 const fix={coordinates:[121.5,31.2],accuracy:12,timestamp:Date.now(),source:'gps',mslAltitudeMeters:8};
 const result=await getAutoOrigin(()=>fix,undefined,new AbortController().signal);
 assert.match(result.text,/上海市 测试路/); assert.deepEqual(result.origin?.coordinates,fix.coordinates); assert.match(result.text||'',/当前位置/); assert.match(result.text||'',/海拔约 8/);
});
test('IP fix is not accepted',async()=>{
 await assert.rejects(getAutoOrigin(()=>({coordinates:[0,0],accuracy:10,timestamp:Date.now(),provider:'ip'}),undefined,new AbortController().signal),/无法获取可靠/);
});

test('refreshes a stale fix once, survives address failure and stops on abort',async t=>{
 let fix={coordinates:[102.71,25.04],accuracy:12,timestamp:Date.now()-90000};
 let attempts=0;
 t.mock.method(globalThis,'fetch',async()=>{throw new Error('offline')});
 const result=await getAutoOrigin(()=>fix,()=>{attempts++;fix={...fix,timestamp:Date.now()};},new AbortController().signal);
 assert.equal(attempts,1);assert.match(result.text,/102.71000/);
 const c=new AbortController();c.abort();
 await assert.rejects(getAutoOrigin(()=>fix,undefined,c.signal),{name:'AbortError'});
});
