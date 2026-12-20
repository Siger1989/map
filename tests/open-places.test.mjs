import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { openPlaces, mergeOpenPlaces } from '../modules/navigation/openPlaces.ts';

test('bundled OSM locations are searchable locally and distinguish same-name shops', async t => {
  const signal = new AbortController().signal;
  const local = t.mock.method(globalThis, 'fetch', async path => {
    assert.equal(path, '/poi-osm/yunnan.tsv');
    return new Response(await readFile('public'+path));
  });
  const point = [102.70764,25.04268];
  const matches = await openPlaces('云南 小粒咖啡','',point,signal);
  assert.ok(matches.length >= 3);
  assert.equal(matches[0].name,'云南小粒咖啡');
  assert.deepEqual(matches[0].coordinates,[102.7076431,25.042683]);
  assert.match(matches[0].detail,/光华街/);
  assert.equal(matches[0].source, 'osm');
  assert.equal((await openPlaces('小粒咖啡','昆明',point,signal))[0].name,'云南小粒咖啡');
  assert.equal((await openPlaces('小粒咖啡','武汉',point,signal)).length,0);
  assert.match((await openPlaces('翠湖公园','',point,signal))[0].detail,/区域参考点/);
  assert.equal(local.mock.callCount(),1);
  const online = {...matches[0],source:'tianditu'};
  const merged = mergeOpenPlaces([online],matches);
  assert.equal(merged[0].source, 'tianditu');
  assert.equal(merged.length,matches.length);
  await assert.rejects(openPlaces('云南小粒咖啡','',point,AbortSignal.abort()),{name:'AbortError'});
});
