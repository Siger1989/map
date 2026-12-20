import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { parseHTML } from 'linkedom';

test('offline startup replay does not consume Tencent migration, manual choice survives the next launch', async t => {
  const { window } = parseHTML('<html><body><div id="root"></div></body></html>');
  const values = new Map([
    ['shantu-selected-map', ''],
    ['shantu.map.layer-preferences.v1', JSON.stringify({version:1,layers:{satellite:true, satelliteProvider:'tianditu', tiandituBase:'img'}})],
  ]);
  const localStorage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key,value) => values.set(key,value),
    removeItem: key => values.delete(key),
  };
  Object.assign(globalThis,{window,document:window.document,localStorage,IS_REACT_ACT_ENVIRONMENT:true});
  await build({
    entryPoints:['modules/mapSources/useMapSources.ts'],bundle:true,platform:'node',packages:'external',
    format:'esm',outfile:'.openai/source-launch/hook.mjs',
    plugins:[{name:'seed-fixture',setup(b) {
      b.onResolve({filter:/^\.\/(storage|defaultSeeds)$/}, args=>({path:args.path,namespace:'fixture'}));
      b.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:
        "export const addMaps=()=>{},ensureDefaultMaps=()=>{},removeMap=()=>{},loadDefaultSeedBundle=()=>{},listMaps=async()=>[{kind:'online',name:'【腾讯】卫星地图',id:'tencent-local',ovmap:{sourceId:243}}],seedThenList=async()=>listMaps();"
      }));
    }}],
  });
  const React = await import('react');
  const { createRoot } = await import('react-dom/client');
  const { useMapSources } = await import('../.openai/source-launch/hook.mjs');
  const root=createRoot(document.getElementById('root'));
  t.after(()=>React.act(async()=>root.unmount()));
  let sources;
  function App() {
    sources=useMapSources();
    React.useEffect(()=>{
      const id=localStorage.getItem('shantu-selected-map');
      if(id!==null) sources.select(id);
    },[]);
    return null;
  }
  async function launch(key) {
    await React.act(async()=>root.render(React.createElement(App,{key})));
    assert.equal(sources.ready,true);
  }
  await launch(1);
  assert.equal(sources.selected,'tencent-local');
  await React.act(async()=>sources.select(''));
  await launch(2);
  assert.equal(sources.selected,'');
  values.clear();
  await launch(3);
  assert.equal(sources.selected,'tencent-local');
});
