import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_LAYERS, applyLayerPatch, usesHighRasterQuality } from '../modules/map/types.ts';
import { LAYER_PREFERENCES_KEY, parseLayerPreferences, readLayerPreferences, saveLayerPreferences } from '../modules/map/layerPreferences.ts';
import { resolveAvailableMapSelection, resolveInitialMapSelection, settingsForBasemapSource, sourcePanelSettings } from '../modules/mapSources/selection.ts';

test('Tencent is the initial satellite map and upgrades previous satellite defaults only once', () => {
  const tencent = { id:'device-243', name:'【腾讯】卫星地图', kind:'online', ovmap:{sourceId:243} };
  const bing = { id:'device-201', name:'必应卫星图（19级）', kind:'online', ovmap:{sourceId:201} };
  const tdt = { id:'device-235', name:'【天地图】卫星图2025', kind:'online', ovmap:{sourceId:235} };
  const local = { id:'local', kind:'mbtiles', name:tencent.name };
  const maps = [local, bing, tdt, tencent];
  const satellite = { satellite:true, satelliteProvider:'tianditu', tiandituBase:'img' };
  assert.equal(resolveInitialMapSelection(null, maps, false), tencent.id);
  for (const id of [null, '', bing.id, tdt.id]) {
    assert.equal(resolveInitialMapSelection(id, maps, true, satellite), tencent.id);
    assert.equal(resolveInitialMapSelection(id, maps, true, null), id ?? '');
  }
  for (const id of [local.id, 'builtin-osm', tencent.id]) {
    assert.equal(resolveInitialMapSelection(id, maps, true, satellite), id);
  }
  assert.equal(resolveInitialMapSelection('', maps, true, {...satellite, offlineBasemap:true}), '');
  assert.equal(resolveInitialMapSelection('', maps, true, {...satellite, tiandituBase:'vec'}), '');
  assert.equal(resolveInitialMapSelection('', [bing], true, satellite), '');
});

test('without Tencent the bundled Bing satellite entry remains the fallback', () => {
  const aerial = { id: 'aerial', name: '必应Aerial（19级）', kind: 'online', ovmap: { sourceId: 222 } };
  const satellite = { id: 'satellite', name: '必应卫星图（19级）', kind: 'online', ovmap: { sourceId: 201 } };
  const maps = [aerial, satellite];
  assert.equal(resolveInitialMapSelection(null, maps, false), 'satellite');
  assert.equal(resolveInitialMapSelection(null, [aerial], false), '');
  assert.equal(resolveInitialMapSelection('aerial', maps, false), 'aerial');
  assert.equal(resolveInitialMapSelection('builtin-osm', maps, true), 'builtin-osm');
  assert.equal(resolveInitialMapSelection('', maps, false), '');
  assert.equal(resolveInitialMapSelection(null, maps, true), '');
});

test('map layer preferences round-trip actual user selections', () => {
  const values = new Map();
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  } });
  try {
    const selected = {
      ...DEFAULT_LAYERS,
      terrain: false, satellite: true, satelliteProvider: 'tianditu', tiandituBase: 'ter',
      tiandituLabels: 'vector', tiandituBoundaries: false, imageryMode: 'latest',
      roads: false, labels: false,
      outdoorContours: true,
      geology: true, geologySource: 'geocloud20w', geologyOpacity: 0.45,
      contours: true, contourInterval: 100, elevationColors: true,
      elevationColorsOpacity: 0.35, exaggeration: 1.6,
      offlineBasemap: true, offlineMaxZoom: 13, rasterLevel: 12,
      rasterQuality: 'standard',
      roadsOpacity: 0.6, rasterDatums: { 'custom:abc': 'gcj02' },
    };
    saveLayerPreferences(selected);
    const { rasterDatums: _datumPreferences, offlineMaxZoom: _retiredLimit, ...expected } = selected;
    expected.geologySource = 'world';
    expected.imageryMode = 'detail';
    expected.exaggeration = 1;
    assert.deepEqual(readLayerPreferences(), expected);
    const persisted = JSON.parse(values.get(LAYER_PREFERENCES_KEY));
    assert.equal(persisted.version, 1);
    assert.equal(persisted.layers.geologySource, 'world', 'retired detailed source migrates without changing unrelated preferences');
    assert.equal(persisted.layers.imageryMode, 'detail');
    assert.equal(persisted.layers.exaggeration, 1);
    assert.equal('rasterDatums' in persisted.layers, false, 'datum choices remain in their existing preference key');
    for (const key of ['clouds', 'cloudOpacity', 'cloudTime', 'rain', 'temperature', 'opacity']) assert.equal(key in persisted.layers, false, key + ' is retired');
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  }
});

test('legacy weather preferences and patches are ignored without losing other settings', () => {
  const legacy = { ...DEFAULT_LAYERS, terrain: false, satellite: true, roadsOpacity: 0.4, imageryMode: 'latest',
    clouds: true, cloudOpacity: 0.2, cloudTime: '202610030600', rain: true, temperature: true, opacity: 0.2 };
  const parsed = parseLayerPreferences(JSON.stringify({ version: 1, layers: legacy }), legacy);
  for (const key of ['clouds', 'cloudOpacity', 'cloudTime', 'rain', 'temperature', 'opacity']) {
    assert.equal(key in parsed, false, key + ' is omitted from parsed legacy preferences');
  }
  assert.equal(parsed.terrain, false);
  assert.equal(parsed.satellite, true);
  assert.equal(parsed.imageryMode, 'detail');
  assert.equal(parsed.roadsOpacity, 0.4);

  const patched = applyLayerPatch(legacy, { clouds: true, cloudOpacity: 1, cloudTime: '20261003', rain: true, temperature: true, opacity: 1, imageryMode: 'latest' });
  for (const key of ['clouds', 'cloudOpacity', 'cloudTime', 'rain', 'temperature', 'opacity']) {
    assert.equal(key in patched, false, key + ' cannot be restored by an external patch');
  }
  assert.equal(patched.roadsOpacity, 0.4);
  assert.equal(patched.satellite, true);
  assert.equal(patched.imageryMode, 'detail');
});

test('geology and elevation colours remain mutually exclusive', () => {
  assert.equal(applyLayerPatch(DEFAULT_LAYERS, { geology: true }).elevationColors, false);
  assert.equal(applyLayerPatch({ ...DEFAULT_LAYERS, geology: true }, { elevationColors: true }).geology, false);
});

test('outdoor contour presentation is an independent persisted preference defaulting off', () => {
  assert.equal(DEFAULT_LAYERS.outdoorContours, false);
  const off = parseLayerPreferences(JSON.stringify({ version: 1, layers: { ...DEFAULT_LAYERS } }));
  const on = parseLayerPreferences(JSON.stringify({ version: 1, layers: { ...DEFAULT_LAYERS, outdoorContours: true } }));
  assert.equal(off.outdoorContours, false);
  assert.equal(on.outdoorContours, true);
  const malformed = parseLayerPreferences(JSON.stringify({ version: 1, layers: { outdoorContours: 'yes' } }));
  assert.equal(malformed.outdoorContours, false);
});

test('legacy geology and terrain scaling migrate while preserving neighboring settings', () => {
  const legacy = { ...DEFAULT_LAYERS, geology: true, geologySource: 'geocloud20w', geologyOpacity: 0.55, satellite: true, roads: false, imageryMode: 'latest', exaggeration: 2 };
  const parsed = parseLayerPreferences(JSON.stringify({ version: 1, layers: legacy }));
  assert.equal(parsed?.geologySource, 'world');
  assert.equal(parsed?.geology, true);
  assert.equal(parsed?.geologyOpacity, 0.55);
  assert.equal(parsed?.satellite, true);
  assert.equal(parsed?.roads, false);
  assert.equal(parsed?.exaggeration, 1);
  assert.equal(applyLayerPatch(legacy, { geologySource: 'geocloud20w' }).geologySource, 'world');
  assert.equal(applyLayerPatch(legacy, { exaggeration: 0.5 }).exaggeration, 1);

  const values = new Map([[LAYER_PREFERENCES_KEY, JSON.stringify({ version: 1, layers: { ...legacy, unrelatedLegacySetting: 'keep' }, unrelatedEnvelopeData: 7 })]]);
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  } });
  try {
    assert.equal(readLayerPreferences().geologySource, 'world');
    const migrated = JSON.parse(values.get(LAYER_PREFERENCES_KEY));
    assert.equal(migrated.layers.geologySource, 'world');
    assert.equal(migrated.layers.imageryMode, 'detail');
    assert.equal(migrated.layers.exaggeration, 1);
    assert.equal(migrated.layers.unrelatedLegacySetting, 'keep');
    assert.equal(migrated.unrelatedEnvelopeData, 7);
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  }
});

test('malformed, missing and old preference formats retain current startup defaults', () => {
  const startup = { ...DEFAULT_LAYERS, satellite: true };
  for (const raw of [null, '{broken', JSON.stringify({ ...DEFAULT_LAYERS }), JSON.stringify({ version: 0, layers: DEFAULT_LAYERS })])
    assert.equal(parseLayerPreferences(raw, startup), null);
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => '{broken' } });
  try { assert.deepEqual(readLayerPreferences(startup), startup); }
  finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  }
});

test('new and missing raster quality defaults to high while saved standard and fixed levels are respected', () => {
  assert.equal(DEFAULT_LAYERS.rasterQuality, 'high');
  const oldLayers = parseLayerPreferences(JSON.stringify({ version: 1, layers: { satellite: true } }));
  assert.equal(oldLayers?.rasterQuality, 'high', 'old preference records inherit the new default');
  assert.equal(usesHighRasterQuality(oldLayers), true);

  const explicitStandard = parseLayerPreferences(JSON.stringify({
    version: 1,
    layers: { rasterQuality: 'standard' },
  }));
  assert.equal(explicitStandard?.rasterQuality, 'standard');
  assert.equal(usesHighRasterQuality(explicitStandard), false);

  assert.equal(usesHighRasterQuality({ rasterLevel: 14, rasterQuality: 'high' }), false,
    'fixed raster level takes priority over automatic high detail');
  assert.equal(usesHighRasterQuality({ rasterLevel: null, rasterQuality: undefined }), true,
    'missing quality falls back to high in the map renderer');
});

test('future preference versions are preserved while corrupt values can be replaced', () => {
  const values = new Map();
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  } });
  try {
    const future = JSON.stringify({ version: 2, layers: { satellite: false, futureField: 'keep me' } });
    values.set(LAYER_PREFERENCES_KEY, future);
    saveLayerPreferences({ ...DEFAULT_LAYERS, satellite: true });
    assert.equal(values.get(LAYER_PREFERENCES_KEY), future, 'startup saves must not downgrade a newer format');

    values.set(LAYER_PREFERENCES_KEY, '{corrupt');
    saveLayerPreferences({ ...DEFAULT_LAYERS, satellite: true });
    assert.equal(JSON.parse(values.get(LAYER_PREFERENCES_KEY)).version, 1, 'corrupt current data can be replaced');
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  }
});

test('invalid stored values fall back field by field and valid choices survive', () => {
  const fallback = { ...DEFAULT_LAYERS, satellite: true };
  const parsed = parseLayerPreferences(JSON.stringify({ version: 1, layers: {
    satellite: false, imageryMode: 'nonsense', terrain: 'false', roadsOpacity: 4,
    geologySource: 'unknown', clouds: true, rasterLevel: -1,
  } }), fallback);
  assert.equal(parsed?.satellite, false);
  assert.equal(parsed?.clouds, undefined);
  assert.equal(parsed?.terrain, fallback.terrain);
  assert.equal(parsed?.imageryMode, fallback.imageryMode);
  assert.equal(parsed?.roadsOpacity, fallback.roadsOpacity);
  assert.equal(parsed?.geologySource, fallback.geologySource);
  assert.equal(parsed?.rasterLevel, fallback.rasterLevel);
});

test('vector label choice is saved and invalid modes fall back to defaults', () => {
  const values = new Map();
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  } });
  try {
    const selected = { ...DEFAULT_LAYERS, satellite: true, satelliteProvider: 'tianditu', tiandituBase: 'img', tiandituLabels: 'vector' };
    saveLayerPreferences(selected);
    assert.equal(readLayerPreferences().tiandituLabels, 'vector');
    saveLayerPreferences({ ...selected, tiandituLabels: 'auto' });
    assert.equal(readLayerPreferences().tiandituLabels, 'auto', 'returning to original labels survives reopening preferences');
    for (const legacyMode of ['auto', 'cia', 'cva', 'cta', 'none']) {
      const legacy = parseLayerPreferences(JSON.stringify({ version: 1, layers: { tiandituLabels: legacyMode } }));
      assert.equal(legacy.tiandituLabels, legacyMode, `existing ${legacyMode} choice remains intact`);
    }
    const malformed = parseLayerPreferences(JSON.stringify({ version: 1, layers: { tiandituLabels: 'invalid' } }));
    assert.equal(malformed.tiandituLabels, DEFAULT_LAYERS.tiandituLabels);
    assert.equal(DEFAULT_LAYERS.tiandituLabels, 'vector', 'new settings default to clear text');
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  }
});

test('map source restoration accepts existing built-ins or stored maps and rejects removed IDs', () => {
  const maps = [{ id: 'custom-1' }];
  assert.equal(resolveAvailableMapSelection('custom-1', maps), 'custom-1');
  assert.equal(resolveAvailableMapSelection('builtin-osm', maps), 'builtin-osm');
  assert.equal(resolveAvailableMapSelection('deleted-custom-map', maps), '');
  assert.equal(resolveAvailableMapSelection(null, maps), '');
});

test('changing a basemap keeps user layer choices while adopting target source settings', () => {
  const current = {
    ...DEFAULT_LAYERS,
    terrain: false,
    contours: true,
    contourInterval: 50,
    elevationColors: true,
    elevationColorsOpacity: 0.35,
    geology: false,
    geologySource: 'geocloud20w',
    geologyOpacity: 0.55,
    roads: false,
    roadsOpacity: 0.4,
    labels: false,
    tiandituLabels: 'vector',
    tiandituBoundaries: false,
    exaggeration: 1.7,
  };
  const target = {
    ...DEFAULT_LAYERS,
    satellite: true,
    satelliteProvider: 'tianditu',
    tiandituBase: 'img',
    imageryMode: 'latest',
    rasterLevel: 12,
    rasterDatums: { 'source-b': 'gcj02' },
  };
  const switched = settingsForBasemapSource(target, current);

  for (const key of [
    'terrain', 'contours', 'contourInterval', 'elevationColors', 'elevationColorsOpacity',
    'geology', 'geologyOpacity', 'roads', 'roadsOpacity', 'labels',
    'tiandituLabels', 'tiandituBoundaries',
  ]) assert.equal(switched[key], current[key], key + ' is pane-local');
  assert.equal(switched.exaggeration, 1);
  assert.equal(switched.geologySource, 'world', 'the retired detailed source does not return when switching basemaps');
  assert.equal(switched.satelliteProvider, 'tianditu');
  assert.equal(switched.tiandituBase, 'img');
  assert.equal(switched.imageryMode, 'detail');
  assert.equal(switched.rasterLevel, 12);
  assert.deepEqual(switched.rasterDatums, { 'source-b': 'gcj02' });
});

test('Tianditu source panel layer controls do not trigger a basemap merge', () => {
  const current = {
    ...DEFAULT_LAYERS,
    satellite: true,
    satelliteProvider: 'tianditu',
    tiandituBase: 'img',
    tiandituLabels: 'auto',
    tiandituBoundaries: true,
    labels: true,
    contours: true,
    contourInterval: 50,
    roads: false,
  };

  const labels = sourcePanelSettings({ tiandituLabels: 'vector', labels: true }, current);
  assert.equal(labels.sourceChanged, false);
  assert.equal(labels.settings.satelliteProvider, 'tianditu');
  assert.equal(labels.settings.tiandituBase, 'img');
  assert.equal(labels.settings.tiandituLabels, 'vector');
  assert.equal(labels.settings.contours, true);
  assert.equal(labels.settings.roads, false);

  const boundaries = sourcePanelSettings({ tiandituBoundaries: false }, labels.settings);
  assert.equal(boundaries.sourceChanged, false);
  assert.equal(boundaries.settings.satelliteProvider, 'tianditu');
  assert.equal(boundaries.settings.tiandituBase, 'img');
  assert.equal(boundaries.settings.tiandituBoundaries, false);

  const datum = sourcePanelSettings({ rasterDatums: { 'saved-source': 'gcj02' } }, boundaries.settings);
  assert.equal(datum.sourceChanged, false);
  assert.deepEqual(datum.settings.rasterDatums, { 'saved-source': 'gcj02' });

  const base = sourcePanelSettings({ tiandituBase: 'vec', satelliteProvider: 'tianditu', rasterLevel: null }, datum.settings);
  assert.equal(base.sourceChanged, true);
  assert.equal(base.settings.tiandituBase, 'vec');
  assert.equal(base.settings.contours, true, 'switching base preserves overlay settings');
  assert.equal(base.settings.roads, false, 'switching base preserves road visibility');
  assert.equal(base.settings.tiandituLabels, 'vector', 'switching base preserves annotation preference');
  assert.equal(base.settings.tiandituBoundaries, false, 'switching base preserves boundary visibility');
  assert.deepEqual(base.settings.rasterDatums, { 'saved-source': 'gcj02' }, 'target starts from current source settings');
});


test('old offline package caps are ignored without changing source or user detail choice', () => {
  const parsed = parseLayerPreferences(JSON.stringify({ version: 1, layers: { offlineMaxZoom: 14, rasterLevel: 19, satellite: true, satelliteProvider: 'tianditu' } }));
  assert.equal(parsed.offlineMaxZoom, undefined);
  assert.equal(parsed.rasterLevel, 19);
  assert.equal(parsed.satelliteProvider, 'tianditu');
});
