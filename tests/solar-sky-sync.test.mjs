import assert from 'node:assert/strict';
import test from 'node:test';
import {
  solarSkyForLocation,
  solarTerminatorGeoJson,
  sublunarLatLon,
  subsolarLatLon,
} from '../modules/map/sky.ts';

function parseHexRgb(hex) {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

test('solarSkyForLocation matches SkyViewer night, winter dawn/sunset glow, crisp day blue, and orbital space blend', () => {
  const chengdu = [104.06, 30.67];

  // Midnight in Chengdu (2026-12-14 00:00 CST = 2026-12-13T16:00Z): deep dark night sky
  const night = solarSkyForLocation(new Date('2026-12-13T16:00:00Z'), chengdu, 0);
  const nightSky = parseHexRgb(night['sky-color']);
  const nightHorizon = parseHexRgb(night['horizon-color']);
  assert.ok(nightSky[2] < 20 && nightHorizon[2] < 30, `expected dark night sky, got ${night['sky-color']} / ${night['horizon-color']}`);

  // Winter sunrise in Chengdu (2026-12-14 07:49 CST = 2026-12-13T23:49Z), looking ESE (115°) toward sun: warm orange-gold sunrise glow
  const dawnTowardSun = solarSkyForLocation(new Date('2026-12-13T23:49:00Z'), chengdu, 115);
  const dawnRgb = parseHexRgb(dawnTowardSun['horizon-color']);
  assert.ok(dawnRgb[0] > dawnRgb[2] + 50, `expected warm orange-gold sunrise horizon toward sun, got ${dawnTowardSun['horizon-color']}`);

  // Winter sunset in Chengdu (2026-12-14 18:02 CST = 2026-12-14T10:02Z), looking WSW (245°) toward sun: warm sunset glow
  const sunsetTowardSun = solarSkyForLocation(new Date('2026-12-14T10:02:00Z'), chengdu, 245);
  const sunsetAway = solarSkyForLocation(new Date('2026-12-14T10:02:00Z'), chengdu, 65);
  const sunsetRgb = parseHexRgb(sunsetTowardSun['horizon-color']);
  const awayRgb = parseHexRgb(sunsetAway['horizon-color']);
  assert.ok(sunsetRgb[0] > sunsetRgb[2] + 50, `expected warm sunset horizon, got ${sunsetTowardSun['horizon-color']}`);
  assert.ok(sunsetRgb[0] > awayRgb[0] + 30, 'sunset glow should be stronger when facing the sun than looking away');

  // Midday in Chengdu (2026-12-14 13:00 CST = 2026-12-14T05:00Z): clear azure blue sky, not pure white horizon
  const day = solarSkyForLocation(new Date('2026-12-14T05:00:00Z'), chengdu, 0);
  const daySky = parseHexRgb(day['sky-color']);
  const dayHorizon = parseHexRgb(day['horizon-color']);
  assert.ok(daySky[2] > daySky[0] + 80, `expected azure sky, got ${day['sky-color']}`);
  assert.ok(dayHorizon[0] < 220, `horizon should be crisp sky blue rather than pure white, got ${day['horizon-color']}`);

  // Zoomed out to globe scale (zoom 2.2): midday zenith fades smoothly into deep cosmic space
  const orbitSky = solarSkyForLocation(new Date('2026-12-14T05:00:00Z'), chengdu, 0, true, 2.2);
  const orbitRgb = parseHexRgb(orbitSky['sky-color']);
  assert.ok(orbitRgb[2] < 25, `expected deep cosmic space sky at orbital zoom, got ${orbitSky['sky-color']}`);
});

test('subsolar, sublunar, and solarTerminatorGeoJson compute valid day/night hemisphere geometry', () => {
  // 2026-12-14T04:00:00Z (12:00 CST): subsolar point near -23.2° lat, ~119°E lon
  const date = new Date('2026-12-14T04:00:00Z');
  const sun = subsolarLatLon(date);
  const moon = sublunarLatLon(date);
  assert.ok(sun.lat > -23.6 && sun.lat < -22.8, `expected winter declination near -23.2°, got ${sun.lat}`);
  assert.ok(sun.lon > 115 && sun.lon < 123, `expected noon subsolar longitude near 119°E, got ${sun.lon}`);
  assert.ok(Math.abs(moon.lat) <= 29, `sublunar latitude within ±29°, got ${moon.lat}`);
  assert.ok(moon.lon >= -180 && moon.lon <= 180, `sublunar longitude normalized, got ${moon.lon}`);

  const fc = solarTerminatorGeoJson(date);
  assert.equal(fc.features.length, 3);
  const penumbra = fc.features.find((f) => f.properties.kind === 'penumbra');
  const umbra = fc.features.find((f) => f.properties.kind === 'umbra');
  const terminator = fc.features.find((f) => f.properties.kind === 'terminator');
  assert.ok(penumbra && umbra && terminator);

  // At noon meridian (120°E) in northern winter, terminator crosses the Arctic Circle (~+66.8°N),
  // while at midnight meridian (-60°W) it crosses the Antarctic Circle (~-66.8°S).
  const coords = terminator.geometry.coordinates;
  const noonPt = coords.find(([lon]) => lon === 120);
  const midnightPt = coords.find(([lon]) => lon === -60);
  assert.ok(noonPt && noonPt[1] > 63 && noonPt[1] < 70, `expected Arctic Circle terminator at 120°E, got ${noonPt?.[1]}`);
  assert.ok(midnightPt && midnightPt[1] < -63 && midnightPt[1] > -70, `expected Antarctic Circle terminator at -60°W, got ${midnightPt?.[1]}`);

  // Umbra ring closes cleanly across the northern winter polar night (+85.05°N)
  const umbraRing = umbra.geometry.coordinates[0];
  assert.deepEqual(umbraRing[0], umbraRing[umbraRing.length - 1]);
  assert.ok(umbraRing.some(([, lat]) => lat > 84), 'winter night umbra covers north polar cap');
});
