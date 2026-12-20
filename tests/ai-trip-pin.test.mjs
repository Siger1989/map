import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {parseHTML} from 'linkedom';
import {newAnnotation} from '../modules/annotations/data.ts';
import {saveGuide, loadGuides, updateGuide} from '../modules/aiTrip/guides.ts';

test('guide editor preserves the route and ordinary marker, writes visibility, detects a competing edit and confirms removal', async t => {
  const {window} = parseHTML('<html><body><div id="root"></div></body></html>');
  const values = new Map();
  const storage = {getItem: key => values.get(key) ?? null, setItem: (key,v) => values.set(key,v)};
  Object.assign(globalThis, {window, document:window.document, localStorage:storage, Event:window.Event,
    requestAnimationFrame:cb => setTimeout(cb,0), cancelAnimationFrame:clearTimeout, IS_REACT_ACT_ENVIRONMENT:true});
  await build({entryPoints:['modules/aiTrip/GuidePinEditor.tsx'],outdir:'.openai/guide-pin-test',bundle:true,
    format:'esm',platform:'node',packages:'external',jsx:'automatic',loader:{'.css':'empty'}});
  const React = await import('react');
  const {createRoot} = await import('react-dom/client');
  const {GuidePinEditor} = await import('../.openai/guide-pin-test/GuidePinEditor.js');
  const original = {...newAnnotation('pin',[102.69,25.05],1890,'user'),name:'翠湖公园',note:'在东门会合'};
  storage.setItem('guanyun.annotations.v1',JSON.stringify([original]));
  const saved = saveGuide({title:'昆明', mode:'line', body:'走到湖边', pending:[],preview:{pins:[original],
    lines:[{id:'line',name:'示意线',segments:[[[102.69,25.05],[102.70,25.06]]]}]}}, storage);
  const root=createRoot(document.getElementById('root'));
  t.after(async()=>React.act(async()=>root.unmount()));
  let back=0;
  const read=()=>loadGuides(storage)[0];
  const render=async key=>React.act(async()=>root.render(React.createElement(GuidePinEditor,{
    key,guide:read(),pin:read().preview.pins[0],actions:null,onShare(){},onClose(){},onBack(){back++},
    onUpdate(id,fn){try{updateGuide(id,fn,storage);return true;}catch{return false;}},
  })));
  const click=async label=>React.act(async()=>{
    const button=[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')===label||b.textContent===label);
    assert.ok(button,label);
    button.click();
  });
  await render(1);
  assert.equal(document.querySelector('[aria-label="标记名称"]').value,original.name);
  await click('隐藏标记');
  assert.equal(read().preview.pins[0].visible,false);
  await click('显示标记');
  assert.equal(read().preview.pins[0].visible,true);
  updateGuide(saved.id,g=>{g.preview.pins[0].note='另一处的更新';return g;},storage);
  await click('隐藏标记');
  assert.match(document.querySelector('[role="alert"]').textContent,/未保存/);
  assert.equal(read().preview.pins[0].note,'另一处的更新');
  await render(2);
  await click('删除');
  assert.equal(read().preview.pins.length,1);
  await click('确认删除');
  assert.equal(back,1);
  assert.equal(read().preview.pins.length,0);
  assert.deepEqual(read().preview.lines,saved.preview.lines);
  assert.deepEqual(JSON.parse(storage.getItem('guanyun.annotations.v1')),[original]);
});
