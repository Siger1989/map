import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {parseHTML} from 'linkedom';
import {guideLayers} from '../modules/aiTrip/guideLayers.ts';

test('map selection opens the matching station, toggles do not conflate pin and guide, and removal requires confirmation',async t=>{
  const {window}=parseHTML('<html><body><div id="root"></div></body></html>');
  Object.assign(globalThis,{window,document:window.document,IS_REACT_ACT_ENVIRONMENT:true});
  window.HTMLElement.prototype.scrollIntoView=()=>{};
  await build({entryPoints:['modules/aiTrip/GuideShelf.tsx'],outdir:'.openai/trip-shelf-test',bundle:true,format:'esm',platform:'node',packages:'external',jsx:'automatic'});
  const React=await import('react');
  const {createRoot}=await import('react-dom/client');
  const {GuideShelf}=await import('../.openai/trip-shelf-test/GuideShelf.js');
  const root=createRoot(document.getElementById('root'));
  t.after(async()=>React.act(async()=>root.unmount()));
  const station={id:'guide-one-p',name:'翠湖公园',note:'沿湖散步，东门集合',visible:true};
  let guide={id:'guide-one',title:'半日游',body:'一份完整的攻略',mode:'line',createdAt:1,visible:true,pending:[],preview:{pins:[station],lines:[]}};
  const initial={id:guide.id,pinId:station.id};
  let located;
  const render=async(query='')=>React.act(async()=>root.render(React.createElement(GuideShelf,{
    guides:guide?[guide]:[],query,initial,onLocate:(g,id)=>located=[g.id,id],onUpdate:(id,fn)=>{assert.equal(id,guide.id);guide=fn(guide);},
  })));
  const click=async label=>React.act(async()=>[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')===label||b.textContent.trim()===label).click());
  await render();
  assert.match(document.body.textContent,/沿湖散步，东门集合/);
  await click('定位到翠湖公园');
  assert.deepEqual(located,['guide-one','guide-one-p']);
  await click('隐藏翠湖公园');await render();
  await click('隐藏整份攻略');await render();
  await click('显示整份攻略');await render();
  assert.equal(guideLayers([guide]).preview.pins.length,0);
  await click('显示翠湖公园');await render('东门集合');
  assert.equal(guideLayers([guide]).preview.pins.length,1);
  assert.match(document.body.textContent,/一份完整的攻略/);
  await render('不匹配');
  assert.match(document.body.textContent,/没有匹配/);
  await render();await click('删除攻略');await click('取消');assert.ok(guide);
  await click('删除攻略');await click('确认删除');await render();
  assert.match(document.body.textContent,/还没有收藏攻略/);
});
