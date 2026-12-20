import assert from 'node:assert/strict';
import test from 'node:test';
import { POST } from '../app/api/place-search/route.ts';
import { findMerchants, merchantEndpoint } from '../modules/navigation/merchantSearch.ts';
import { importCoordinate } from '../modules/dataTransfer/coordinateSystem.ts';

const service = 'https://poi.example.org';
test('gateway and client keep the original name and one WGS84 conversion', async t => {
  const key = 'not-a-real-secret';
  process.env.SHANTU_AMAP_POI_ENABLED = '1';
  process.env.SHANTU_AMAP_WEB_KEY = key;
  t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(url.searchParams.get('keywords'), '示例茶铺');
    assert.equal(url.searchParams.get('city'), '昆明');
    return Response.json({status:'1', pois:[
      { name: '示例茶铺（某某公园店）', cityname:'昆明市', adname:'五华区', address:'示例路', location:'102.715,25.043' },
      { name:'bad', location:',25.043' }, { name:'bad2', location:'0xFF,41' }
    ]});
  });
  const places = await findMerchants(service, '示例茶铺', '昆明', new AbortController().signal, async (url, init) => {
    assert.equal(url, service + '/api/place-search');
    assert.deepEqual(JSON.parse(init.body), {query:'示例茶铺', city:'昆明'});
    const res = await POST(new Request(url, {...init,headers:{...init.headers,origin:'https://appassets.androidplatform.net'}}));
    assert.ok(!(await res.clone().text()).includes(key));
    return res;
  });
  assert.deepEqual(places, [{ name:'示例茶铺（某某公园店）', coordinates:importCoordinate([102.715,25.043],'gcj02'),
    detail:'昆明市 五华区 示例路', source:'amap',precision:'poi',coordinateSystem:'WGS84' }]);
});
test('no service, links, coordinates and cancellation never call the merchant gateway', async () => {
  for (const invalid of ['http://bad.test','https://restapi.amap.com',service+'?key=no',service+'/other']) assert.throws(() => merchantEndpoint(invalid));
  const controller = new AbortController();
  const never = () => assert.fail('network');
  for (const [url, term] of [['','示例茶铺'], [service,'geo:33,11'],[service,'https://foo.test'],[service,'103.023,25.04']])
    assert.deepEqual(await findMerchants(url,term,'',controller.signal,never),[]);
  controller.abort();
  await assert.rejects(findMerchants(service,'示例茶铺','',controller.signal,never), {name:'AbortError'});
});
