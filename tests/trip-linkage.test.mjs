import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeTripMeta,
  computeTripProgress,
  createDemoTrips,
  looksLikeTripText,
  parseCalendarEventsToTrips,
  parseTripDeepLink,
  parseTripText,
  sampleGreatCircle,
  splitGeographicPath,
} from '../modules/trips/parser.ts';

test('parses flight SMS with specific terminal, gate, and airports offline', () => {
  const now = Date.UTC(2026, 11, 13, 12, 0);
  const parsed = parseTripText(
    '国航CA4101 12月14日 08:30 成都天府T2 - 11:15 北京首都T3 登机口B18',
    { source: 'share', now },
  );
  assert.ok(parsed);
  assert.equal(parsed.category, 'flight');
  assert.equal(parsed.code, 'CA4101');
  assert.equal(parsed.from.code, 'TFU');
  assert.equal(parsed.from.terminal, 'T2');
  assert.equal(parsed.to.code, 'PEK');
  assert.equal(parsed.to.terminal, 'T3');
  assert.match(parsed.extra ?? '', /登机口 B18/);
});

test('parses 12306 high-speed rail and classic train texts with distinct categories', () => {
  const now = Date.UTC(2026, 11, 13, 12, 0);
  const hsr = parseTripText(
    '【铁路12306】您已购买12月15日G2202次列车 成都东(09:15开)至重庆北(10:27到) 04车12F 检票口14A',
    { source: 'paste', now },
  );
  assert.ok(hsr);
  assert.equal(hsr.category, 'hsr');
  assert.equal(hsr.code, 'G2202');
  assert.equal(hsr.from.name, '成都东站');
  assert.equal(hsr.to.name, '重庆北站');
  assert.match(hsr.extra ?? '', /04车12F/);
  assert.match(hsr.extra ?? '', /检票口 14A/);

  const classic = parseTripText('Z49次 成都西至兰州 21:40开', { source: 'paste', now });
  assert.ok(classic);
  assert.equal(classic.category, 'classic');
  assert.equal(classic.code, 'Z49');
  assert.equal(classic.from.name, '成都西站');
  assert.equal(classic.to.name, '兰州站');
});

test('parses shantu://trip deep links and ignores unrelated text', () => {
  const now = Date.UTC(2026, 11, 13, 12, 0);
  assert.equal(looksLikeTripText('明天去公园吃火锅'), false);
  const trip = parseTripDeepLink('shantu://trip?mode=flight&code=3U8881&from=TFU&to=URC&extra=T1', now);
  assert.ok(trip);
  assert.equal(trip.category, 'flight');
  assert.equal(trip.code, '3U8881');
  assert.equal(trip.from.code, 'TFU');
  assert.equal(trip.to.code, 'URC');
});

test('distinguishes nearest upcoming flight from later flight and builds great-circle arcs', () => {
  const now = Date.UTC(2026, 11, 13, 12, 0);
  const demos = createDemoTrips(now);
  assert.equal(demos.length, 4);
  const nearFlight = demos.find((t) => t.code === 'CA4101');
  const farFlight = demos.find((t) => t.code === '3U8881');
  assert.ok(nearFlight && farFlight);

  const nearMeta = computeTripMeta(nearFlight, demos, now);
  const farMeta = computeTripMeta(farFlight, demos, now);
  assert.equal(nearMeta.urgency, 'nearest');
  assert.equal(nearMeta.isNearestUpcoming, true);
  assert.equal(farMeta.urgency, 'later');
  assert.equal(farMeta.isNearestUpcoming, false);
  assert.notEqual(nearMeta.color, farMeta.color);

  const arc = sampleGreatCircle(nearFlight.from.coordinates, nearFlight.to.coordinates, 24);
  assert.equal(arc.length, 25);
});

test('extracts upcoming calendar events into trips while filtering non-itinerary events', () => {
  const now = Date.UTC(2026, 11, 13, 12, 0);
  const trips = parseCalendarEventsToTrips(
    [
      { title: '产品周会', startAt: now + 3600_000 },
      {
        title: '航班 CA4101 成都天府T2-北京首都T3',
        description: '登机口 B18',
        startAt: now + 10 * 3600_000,
        endAt: now + 13 * 3600_000,
      },
    ],
    now,
  );
  assert.equal(trips.length, 1);
  assert.equal(trips[0].source, 'calendar');
  assert.equal(trips[0].code, 'CA4101');
});

test('estimates flight and rail progress smoothly by schedule time and honors delay calibration', () => {
  const totalMs = 165 * 60_000;
  const early = computeTripProgress(10 * 60_000, totalMs, 'flight');
  const mid = computeTripProgress(82.5 * 60_000, totalMs, 'flight');
  const late = computeTripProgress(150 * 60_000, totalMs, 'flight');
  assert.equal(early.phase, 'active');
  assert.ok(early.progress < early.linearProgress, 'taxi/takeoff should trail linear time progress');
  assert.equal(mid.phase, 'active');
  assert.equal(mid.phaseLabel, '估算巡航');
  assert.ok(mid.progress > 0.4 && mid.progress < 0.6);
  assert.equal(late.phaseLabel, '下降进近');
  assert.ok(late.progress > mid.progress && late.progress < 1);
  assert.equal(computeTripProgress(-1000, totalMs, 'flight').phase, 'upcoming');
  assert.equal(computeTripProgress(totalMs + 1000, totalMs, 'flight').phase, 'arrived');

  const baseNow = Date.UTC(2026, 11, 14, 1, 0);
  const demos = createDemoTrips(baseNow);
  const flight = {
    ...demos[0],
    departAt: baseNow - 60 * 60_000,
    arriveAt: baseNow + 100 * 60_000,
  };
  const activeMeta = computeTripMeta(flight, [flight], baseNow);
  assert.equal(activeMeta.phase, 'active');
  assert.match(activeMeta.countdownText, /时间估算/);
  assert.match(activeMeta.shortTimeCue, /估算\d+%/);
  assert.ok(activeMeta.estimatedKmDone > 0 && activeMeta.estimatedKmDone < activeMeta.distanceKm);

  const delayedMeta = computeTripMeta({ ...flight, delayMinutes: 30 }, [flight], baseNow);
  assert.equal(delayedMeta.phase, 'active');
  assert.ok(delayedMeta.progress < activeMeta.progress, 'positive delay should move estimated position back');
  assert.match(delayedMeta.timeRangeText, /\(\+30m\)/);

  const split = splitGeographicPath([[104, 30], [105, 30], [106, 30]], 0.5);
  assert.ok(Math.abs(split.point[0] - 105) < 0.05);
  assert.equal(split.completed.length >= 2 && split.remaining.length >= 2, true);
});
