import test from 'node:test';
import assert from 'node:assert/strict';
import {matchStop,previewOf,savePreview} from '../modules/aiTrip/plan.ts';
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
