import test from 'node:test';
import assert from 'node:assert/strict';
import {matchStop,previewOf,savePreview,hasPinChanges} from '../modules/aiTrip/plan.ts';
import {collectData} from '../modules/dataTransfer/storage.ts';

const place = (name,lon=102.71,detail='昆明市') => ({name,coordinates:[lon,25.05],precision:'poi',detail});
const stop = name => ({name,city:'昆明',note:'游览'});
function mockStore() {
  const map=new Map();
  return {getItem:k=>map.get(k)??null, setItem:(k,v)=>map.set(k,v), removeItem:k=>map.delete(k)};
}
test('only a single exact city-confirmed POI may be automatically selected',()=>{
  const match = (...hits)=>matchStop(stop('公园'), hits).selected;
  assert.equal(match(place('公园')),0);
  assert.equal(match(place('公园'),place('公园',102.8)),-1);
  assert.equal(match(place('公园东门')),-1);
  assert.equal(match(place('公园',102,'其他城市')),-1);
  assert.equal(match(place('公园',400)),-1);
  assert.equal(match({...place('公园'),precision:'street'}),-1);
  assert.equal(match(),-1);
});
test('never connect across an unresolved stop, preserve storage and avoid duplicates',()=>{
  const names = ['公园','茶楼','待确认','东门','展馆'];
  const rows = names.map((name,i)=>matchStop(stop(name),i===2?[]:[place(name,102+i/100)]));
  const preview=previewOf(rows);
  assert.deepEqual(preview.lines[0].segments, [[[102,25.05],[102.01,25.05]],[[102.03,25.05],[102.04,25.05]]]);
  const storage=mockStore();
  assert.equal(collectData(storage).annotations.length,0);
  savePreview(preview,storage);
  const first=collectData(storage);
  assert.equal(first.annotations.length,4);
  assert.equal(first.tracks.length,1);
  assert.equal(first.tracks[0].source,'manual');
  savePreview(preview,storage);
  assert.deepEqual(collectData(storage),first);
});
test('failed writes roll back lines and points together',()=>{
  const storage=mockStore(), original=storage.setItem;
  let n=0;
  storage.setItem=(k,v)=>{ if (++n===2) throw new Error('quota'); original(k,v); };
  const preview=previewOf(['公园','茶楼'].map((name,i)=>matchStop(stop(name),[place(name,102+i/100)])));
  assert.throws(()=>savePreview(preview,storage));
  assert.deepEqual(collectData(storage).tracks,[]);
  assert.deepEqual(collectData(storage).annotations,[]);
});

test('per-stop full notes, colors, icons and area persist atomically; edits require opt-in',()=>{
  const rows=['公园','桥','茶室'].map((n,i)=>matchStop({...stop(n),note:'停留15分钟，补水后继续骑行。'.repeat(18),color:'#123abc',icon:'water'},
    [{...place(n),coordinates:[[102,25],[102.01,25.01],[102,25.02]][i]}]));
  const db=mockStore();
  const a=previewOf(rows,'area');
  assert.equal(a.areas[0].boundary.length,4);
  assert.equal(a.lines.length,0);
  savePreview(a,db);
  let first=collectData(db);
  assert.equal(first.areas.length,1);
  assert.equal(first.annotations[0].note,rows[0].note);
  assert.equal(first.annotations[0].color,'#123abc');
  assert.equal(first.annotations[0].icon,'water');
  assert.equal(hasPinChanges(a,db),false);
  rows[0].note='休息10分钟，补充饮用水。';
  const next=previewOf(rows,'area');
  assert.equal(hasPinChanges(next,db),true);
  savePreview(next,db,false);
  assert.equal(collectData(db).annotations[0].note,first.annotations[0].note);
  savePreview(next,db,true);
  assert.equal(collectData(db).annotations[0].note,rows[0].note);
  assert.equal(collectData(db).areas.length,1);
  const broken=mockStore(), set=broken.setItem;
  broken.setItem=(k,v)=>{if(k==='shantu.areas.v1')throw Error('quota');set(k,v);};
  assert.throws(()=>savePreview(a,broken));
  assert.equal(collectData(broken).annotations.length,0);
});

test('road preview needs a computed geometry and never substitutes a straight segment',()=>{
  const rows=['公园','桥'].map((n,i)=>matchStop(stop(n),[place(n,102+i/100)]));
  assert.equal(previewOf(rows,'bicycle').lines.length,0);
  const coordinates=[[102,25.05],[102.003,25.052],[102.01,25.05]];
  const p=previewOf(rows,'bicycle',{coordinates});
  assert.deepEqual(p.lines[0].segments,[coordinates]);
  assert.match(p.lines[0].name,/骑行/);
  assert.equal(previewOf(rows,'area').areas,undefined);
  assert.equal(previewOf(rows,'pins').lines.length,0);
});
