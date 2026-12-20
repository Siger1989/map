import test from 'node:test';
import assert from 'node:assert/strict';
import { GUIDES_KEY, loadGuides, saveGuide, updateGuide } from '../modules/aiTrip/guides.ts';

class MemoryStorage {
  values = new Map();
  getItem(k){return this.values.has(k)?this.values.get(k):null;}
  setItem(k,v){this.values.set(k,String(v));}
}
const draft=(title='周末路线')=>({title,body:'完整正文和备注\n第二行',mode:'line',pending:[{name:'未匹配地点',city:'杭州',note:'保留完整的待补充备注'}],stats:'12 公里',preview:{pins:[{id:'temp-pin',createdAt:1,name:'湖边',note:'pin note',visible:true,coordinates:[120,30]}],lines:[{id:'temp-line',createdAt:2,name:'路线',segments:[[[120,30],[121,31]]]}],areas:[{id:'temp-area',createdAt:3,name:'范围',note:'区域备注',visible:true,boundary:[[120,30],[121,30],[120,31],[120,30]]}]}});

test('保存完整攻略并为所有图元分配唯一 guide ID，完全相同内容去重',()=>{
  const s=new MemoryStorage(),a=saveGuide(draft(),s),b=saveGuide(draft(),s);
  assert.equal(a.id,b.id);assert.equal(loadGuides(s).length,1);
  assert.match(a.id,/^guide-/);assert.equal(a.body,'完整正文和备注\n第二行');assert.equal(a.pending[0].note,'保留完整的待补充备注');
  const ids=[a.id,...a.preview.pins.map(x=>x.id),...a.preview.lines.map(x=>x.id),...a.preview.areas.map(x=>x.id)];
  assert.equal(new Set(ids).size,ids.length);assert.ok(ids.every(x=>x.startsWith('guide-')));
});
test('单点隐藏保持独立，重新显示整体不会重置单点偏好',()=>{
  const s=new MemoryStorage(),g=saveGuide(draft(),s);
  updateGuide(g.id,x=>({...x,preview:{...x.preview,pins:x.preview.pins.map(p=>({...p,visible:false}))}}),s);
  updateGuide(g.id,x=>({...x,visible:false}),s);updateGuide(g.id,x=>({...x,visible:true}),s);
  const saved=loadGuides(s)[0];assert.equal(saved.visible,true);assert.equal(saved.preview.pins[0].visible,false);
});
test('删除仅影响指定攻略',()=>{
  const s=new MemoryStorage(),a=saveGuide(draft('A'),s),b=saveGuide(draft('B'),s);
  updateGuide(a.id,()=>null,s);assert.deepEqual(loadGuides(s).map(x=>x.id),[b.id]);
});
test('损坏数据读取不崩溃且不会覆盖原值',()=>{
  const s=new MemoryStorage();s.setItem(GUIDES_KEY,'{broken');
  assert.deepEqual(loadGuides(s),[]);assert.throws(()=>saveGuide(draft(),s));assert.equal(s.getItem(GUIDES_KEY),'{broken');
  assert.throws(()=>updateGuide('guide-absent',()=>null,s));assert.equal(s.getItem(GUIDES_KEY),'{broken');
});

import {guideLayers,oldGuides} from '../modules/aiTrip/guideLayers.ts';
test('shared physical place has independent guide pins and line visibility after reload',()=>{
  const s=new MemoryStorage(), a=saveGuide(draft('上午'),s), b=saveGuide(draft('下午'),s);
  assert.notEqual(a.preview.pins[0].id,b.preview.pins[0].id);
  updateGuide(a.id,g=>{g.preview.pins[0].visible=false;return g;},s);
  updateGuide(b.id,g=>({...g,visible:false}),s);
  const layers=guideLayers(loadGuides(s));
  assert.equal(layers.preview.pins.length,0);
  assert.equal(layers.preview.lines.length,1);
  assert.equal(layers.preview.areas.length,1);
  assert.equal(layers.owners.get(a.preview.lines[0].id).id,a.id);
  assert.equal(layers.owners.has(b.preview.pins[0].id),false);
  assert.equal(saveGuide(draft('上午'),s).id,a.id);
  assert.equal(loadGuides(s).length,2);
  updateGuide(b.id,g=>({...g,visible:true}),s);
  const show=guideLayers(loadGuides(s));
  assert.deepEqual(show.preview.pins.map(p=>p.id),[b.preview.pins[0].id]);
  assert.equal(show.owners.get(b.preview.pins[0].id).pinId,b.preview.pins[0].id);
});
test('legacy ids are grouped without re-creating or hiding unrelated objects',()=>{
  const id='trip-1797790020111-xyz',objects=draft().preview;
  objects.pins[0].id=id+'-0';
  objects.lines[0].id=id;
  objects.areas[0].id=id+'-area-0';
  objects.pins.push({...objects.pins[0],id:'user-42'});
  const original=JSON.stringify(objects);
  const grouped=oldGuides(objects,{[id]:{visible:false}});
  assert.equal(grouped.length,1);assert.equal(grouped[0].preview.pins.length,1);
  const view=guideLayers(grouped);
  assert.deepEqual([...view.hidden],[id+'-0',id,id+'-area-0']);
  assert.equal(view.hidden.has('user-42'),false);
  assert.equal(guideLayers(oldGuides(objects,{})).preview.pins.length,0);
  assert.equal(JSON.stringify(objects),original);
});
test('text guide, malformed geometry and quota errors preserve prior data',()=>{
  const s=new MemoryStorage(), a=saveGuide({...draft(),preview:{pins:[],lines:[]}},s);
  assert.equal(loadGuides(s)[0].body,a.body);
  const before=s.getItem(GUIDES_KEY);
  const bad=draft();bad.preview.pins[0].coordinates=[400,200];
  assert.throws(()=>saveGuide(bad,s));
  s.setItem=()=>{throw new Error('quota')};
  assert.throws(()=>saveGuide(draft('额外行程'),s));
  assert.equal(s.getItem(GUIDES_KEY),before);
});
