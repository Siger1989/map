import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { previewOf, matchStop } from '../modules/aiTrip/plan.ts';

const stop=name=>({name,city:'昆明市',note:'停留 20 分钟'});

test('production lookup resolves local Kunming names and leaves gaps while requests finish',async t=>{
  const catalog=await readFile(new URL('../public/poi-osm/yunnan.tsv',import.meta.url),'utf8');
  t.mock.method(globalThis,'fetch',async url=>{
    assert.equal(url,'/poi-osm/yunnan.tsv');
    return new Response(catalog);
  });
  await build({
    entryPoints:['modules/aiTrip/lookup.ts'],outdir:'.openai/trip-lookup-test',bundle:true,
    format:'esm',platform:'node',packages:'external',
    plugins:[{name:'no-remote-service',setup(api){
      api.onResolve({filter:/navigation\/(?:provider|merchantSearch)(?:\.ts)?$/},()=>({path:'navigation',namespace:'standin'}));
      api.onLoad({filter:/.*/,namespace:'standin'},()=>({contents:
        'export const configuredMerchantEndpoint=()=>null,findMerchants=async()=>[],searchPlacesDetailed=async(name)=>{globalThis.lookupMiss(name);return {places:[]}}'}));
    }}]
  });
  const misses=[];
  globalThis.lookupMiss=n=>misses.push(n);
  t.after(()=>{delete globalThis.lookupMiss;});
  const {locateTrip}=await import('../.openai/trip-lookup-test/lookup.js');
  const progress=[];
  const names=['昆明市云南陆军讲武堂历史博物馆','翠湖公园','南来盛咖啡','海埂大坝'];
  const rows=await locateTrip(names.map(stop),new AbortController().signal,false,{},p=>progress.push(p));
  assert.deepEqual(misses,[]);
  assert.deepEqual(rows.map(r=>r.selected),[0,0,0,0]);
  assert.deepEqual(progress.map(p=>previewOf(p).pins.length),[1,2,3,4]);
  for(const p of progress)assert.deepEqual(p.map(r=>r.name),names);
  assert.equal(previewOf(rows).pins[1].note,'停留 20 分钟');
  const gap=await locateTrip([stop('翠湖公园'),stop('测试不存在的站点七八九'),stop('南来盛咖啡')],new AbortController().signal);
  assert.equal(previewOf(gap).pins.length,2);
  assert.equal(previewOf(gap).lines.length,0);
  assert.deepEqual(misses,['测试不存在的站点七八九']);
  const wrong=await locateTrip([{...stop('翠湖公园'),city:'北京市'}],new AbortController().signal);
  assert.equal(wrong[0].selected,-1);
  const c=new AbortController();c.abort();
  await assert.rejects(locateTrip(names.map(stop),c.signal),{name:'AbortError'});
});

test('city prefix, missing precision and unconfirmed names have distinct behavior',()=>{
  const hit={name:'翠湖公园',detail:'昆明市五华区',coordinates:[102.70,25.05]};
  assert.equal(matchStop(stop('昆明市翠湖公园'),[hit]).selected,0);
  assert.equal(matchStop(stop('翠湖公园'),[{...hit,name:'昆明翠湖公园'}]).selected,0);
  assert.equal(matchStop(stop('翠湖公园'),[{...hit,detail:'异地'}]).selected,-1);
  assert.equal(matchStop(stop('翠湖公园'),[hit,{...hit,coordinates:[102.8,25.05]}]).selected,-1);
});
