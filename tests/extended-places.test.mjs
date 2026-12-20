import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gazetteerBucket, gazetteerPlaces, supplementPlaces } from '../modules/navigation/localGazetteer.ts';
import { queryDevice } from '../modules/navigation/deviceSearch.ts';

const read = async url => ({ ok: true, text: () => readFile(new URL('../public'+url, import.meta.url), 'utf8') });
const signal = new AbortController().signal;
test('the bundled gazetteer finds real mountain, lake and city names in one shard per query', async () => {
  for (const name of ['玉龙雪山','泸沽湖','昆明','武功山']) {
    const calls = [];
    const result = await gazetteerPlaces(name, null, signal, url => { calls.push(url); return read(url); });
    assert.deepEqual(calls, ['/place-cn/'+gazetteerBucket(name)+'.txt']);
    assert.equal(result[0].name, name);
    assert.match(result[0].detail, /GeoNames/);
    assert.ok(result[0].coordinates[0] > 90 && result[0].coordinates[1] < 40);
  }
});
test('avoids network for non-name input and preserves online near-duplicate', async () => {
  for (const input of ['https://example.com/foo','北','geo:25,102','30.1,104.1'])
    assert.deepEqual(await gazetteerPlaces(input,null,signal, () => assert.fail()), []);
  const [item] = await gazetteerPlaces('玉龙雪山',null,signal,read);
  const actual = { ...item, source: 'tianditu' };
  assert.deepEqual(supplementPlaces([actual],[item],'玉龙雪山'), [actual]);
});
test('system results validate coordinates and discard replies after cancellation', async () => {
  let calls = 0;
  const bridge = { devicePlaceSearch: () => 'id', devicePlaceResult: () => {
    calls++;
    return JSON.stringify({state: 'ok', places: [{name:'北门咖啡',coordinates:[102,25]},{name:'越界',coordinates:[201,95]}]});
  }};
  const results = await queryDevice('北门咖啡',signal,bridge);
  assert.equal(results.length,1);
  assert.equal(results[0].source,'device');
  const controller = new AbortController();
  const pending = queryDevice('已取消',controller.signal,bridge);
  controller.abort();
  await assert.rejects(pending,{name:'AbortError'});
  assert.equal(calls,1);
  assert.deepEqual(await queryDevice('geo:12,23',signal,bridge),[]);
});
