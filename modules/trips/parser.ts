import { findHubsInText, resolveHub } from './hubs.ts';
import type {
  CalendarEventInput,
  TripCategory,
  TripDisplayMeta,
  TripPhase,
  TripPlace,
  TripRecord,
  TripSource,
  TripUrgency,
} from './types.ts';

const AIRLINE_PREFIXES = new Set([
  'CA', 'MU', 'CZ', 'HU', '3U', 'MF', 'ZH', 'SC', 'FM', 'HO', '9C', 'GS', 'JD', 'PN', 'EU', 'TV',
  'KN', '8L', 'G5', 'GJ', 'BK', 'OQ', 'KY', 'NS', 'DR', 'DZ', 'QW', 'UQ', 'Y8', 'RY', 'GY', 'A6',
  'CX', 'HX', 'NX', 'CI', 'BR', 'JL', 'NH', 'KE', 'OZ', 'SQ', 'TG', 'MH', 'EK', 'QR', 'LH', 'AF',
  'BA', 'UA', 'AA', 'DL', 'QF',
]);

const RAD = Math.PI / 180;

export function greatCircleKm(a: [number, number], b: [number, number]): number {
  const dLat = (b[1] - a[1]) * RAD;
  const dLng = (b[0] - a[0]) * RAD;
  const lat1 = a[1] * RAD;
  const lat2 = b[1] * RAD;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return Math.round(6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h))));
}

/** Exact floating-point great-circle distance in km for polyline weighting. */
function greatCircleKmExact(a: [number, number], b: [number, number]): number {
  const dLat = (b[1] - a[1]) * RAD;
  const dLng = (b[0] - a[0]) * RAD;
  const lat1 = a[1] * RAD;
  const lat2 = b[1] * RAD;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
}

/** Compute total path distance in km along an ordered sequence of [lng, lat] points. */
export function routePathKm(coords: Array<[number, number]>): number {
  if (coords.length < 2) return 0;
  let total = 0;
  for (let i = 0; i < coords.length - 1; i++) {
    total += greatCircleKmExact(coords[i], coords[i + 1]);
  }
  return Math.round(total);
}

type SpeedStage = { end: number; weight: number; label: string };

const FLIGHT_STAGES: readonly SpeedStage[] = [
  { end: 0.08, weight: 0.25, label: '滑跑/起飞' },
  { end: 0.20, weight: 0.78, label: '爬升中' },
  { end: 0.82, weight: 1.18, label: '估算巡航' },
  { end: 1.0, weight: 0.65, label: '下降进近' },
];

const RAIL_STAGES: readonly SpeedStage[] = [
  { end: 0.06, weight: 0.65, label: '出站提速' },
  { end: 0.92, weight: 1.05, label: '估算运行中' },
  { end: 1.0, weight: 0.68, label: '进站减速' },
];

function integrateSpeedStages(u: number, stages: readonly SpeedStage[]): { progress: number; label: string } {
  const clamped = Math.max(0, Math.min(1, u));
  let totalArea = 0;
  let prev = 0;
  for (const stage of stages) {
    totalArea += (stage.end - prev) * stage.weight;
    prev = stage.end;
  }
  let area = 0;
  prev = 0;
  let label = stages[stages.length - 1].label;
  for (const stage of stages) {
    if (clamped <= stage.end) {
      area += (clamped - prev) * stage.weight;
      label = stage.label;
      break;
    }
    area += (stage.end - prev) * stage.weight;
    prev = stage.end;
  }
  return {
    progress: totalArea > 0 ? Math.max(0, Math.min(1, area / totalArea)) : clamped,
    label,
  };
}

/**
 * Pure offline time-based progress estimator.
 * Uses a climb/cruise/descent speed profile for flights and gentle station accel/decel for rail.
 * Explicitly an estimate from schedule + optional user delay offset — never real GPS.
 */
export function computeTripProgress(
  elapsedMs: number,
  totalMs: number,
  category: TripCategory,
): { phase: TripPhase; progress: number; linearProgress: number; phaseLabel: string } {
  if (totalMs <= 0 || elapsedMs <= 0) {
    return {
      phase: 'upcoming',
      progress: 0,
      linearProgress: 0,
      phaseLabel: category === 'flight' ? '待起飞' : '待发车',
    };
  }
  if (elapsedMs >= totalMs) {
    return {
      phase: 'arrived',
      progress: 1,
      linearProgress: 1,
      phaseLabel: category === 'flight' ? '已落地' : '已到达',
    };
  }
  const linear = Math.max(0, Math.min(1, elapsedMs / totalMs));
  const stages = category === 'flight' ? FLIGHT_STAGES : RAIL_STAGES;
  const curved = integrateSpeedStages(linear, stages);
  return {
    phase: 'active',
    progress: curved.progress,
    linearProgress: linear,
    phaseLabel: curved.label,
  };
}

/**
 * Split a geographic [lng, lat] path (with optional per-point altitude) at a normalized
 * distance fraction t in [0, 1], returning completed prefix, remaining suffix, and the split point.
 */
export function splitGeographicPath(
  coords: Array<[number, number]>,
  t: number,
): {
  completed: Array<[number, number]>;
  remaining: Array<[number, number]>;
  point: [number, number];
  fraction: number;
} {
  if (coords.length === 0) {
    return { completed: [], remaining: [], point: [0, 0], fraction: 0 };
  }
  if (coords.length === 1) {
    return { completed: [coords[0]], remaining: [coords[0]], point: coords[0], fraction: 0 };
  }
  const clamped = Math.max(0, Math.min(1, t));
  if (clamped <= 0) {
    return { completed: [coords[0]], remaining: [...coords], point: coords[0], fraction: 0 };
  }
  if (clamped >= 1) {
    const end = coords[coords.length - 1];
    return { completed: [...coords], remaining: [end], point: end, fraction: 1 };
  }
  const segLens: number[] = [];
  let total = 0;
  for (let i = 0; i < coords.length - 1; i++) {
    const len = greatCircleKmExact(coords[i], coords[i + 1]);
    segLens.push(len);
    total += len;
  }
  if (total <= 0) {
    return { completed: [coords[0]], remaining: [...coords], point: coords[0], fraction: clamped };
  }
  let target = clamped * total;
  for (let i = 0; i < segLens.length; i++) {
    const len = segLens[i];
    if (target <= len || i === segLens.length - 1) {
      const r = len > 0 ? Math.max(0, Math.min(1, target / len)) : 0;
      const a = coords[i];
      const b = coords[i + 1];
      const pt: [number, number] = [a[0] + (b[0] - a[0]) * r, a[1] + (b[1] - a[1]) * r];
      const completed = [...coords.slice(0, i + 1), pt];
      const remaining = [pt, ...coords.slice(i + 1)];
      return { completed, remaining, point: pt, fraction: clamped };
    }
    target -= len;
  }
  const end = coords[coords.length - 1];
  return { completed: [...coords], remaining: [end], point: end, fraction: 1 };
}

/** Sample intermediate points along a spherical great-circle path between two coordinates. */
export function sampleGreatCircle(a: [number, number], b: [number, number], steps = 36): Array<[number, number]> {
  const lon1 = a[0] * RAD, lat1 = a[1] * RAD;
  const lon2 = b[0] * RAD, lat2 = b[1] * RAD;
  const x1 = Math.cos(lat1) * Math.cos(lon1), y1 = Math.cos(lat1) * Math.sin(lon1), z1 = Math.sin(lat1);
  const x2 = Math.cos(lat2) * Math.cos(lon2), y2 = Math.cos(lat2) * Math.sin(lon2), z2 = Math.sin(lat2);
  const dot = Math.max(-1, Math.min(1, x1 * x2 + y1 * y2 + z1 * z2));
  const omega = Math.acos(dot);
  if (omega < 1e-5) return [a, b];
  const sinOmega = Math.sin(omega);
  const out: Array<[number, number]> = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const s1 = Math.sin((1 - t) * omega) / sinOmega;
    const s2 = Math.sin(t * omega) / sinOmega;
    const x = s1 * x1 + s2 * x2;
    const y = s1 * y1 + s2 * y2;
    const z = s1 * z1 + s2 * z2;
    out.push([Math.atan2(y, x) / RAD, Math.atan2(z, Math.hypot(x, y)) / RAD]);
  }
  return out;
}

function parseDateTime(text: string, now: number, fallbackStart?: number): { departAt: number; arriveAt?: number } {
  const base = new Date(now);
  let year = base.getFullYear();
  let month = base.getMonth();
  let day = base.getDate();
  let explicitDate = false;

  const isoDate = text.match(/(20\d{2})[-/.年](\d{1,2})[-/.月](\d{1,2})日?/);
  if (isoDate) {
    year = Number(isoDate[1]);
    month = Number(isoDate[2]) - 1;
    day = Number(isoDate[3]);
    explicitDate = true;
  } else {
    const mdDate = text.match(/(\d{1,2})月(\d{1,2})日?/);
    if (mdDate) {
      month = Number(mdDate[1]) - 1;
      day = Number(mdDate[2]);
      explicitDate = true;
      const probe = new Date(year, month, day);
      if (probe.getTime() < now - 45 * 86400_000) year += 1;
    } else if (/大后天/.test(text)) {
      const d = new Date(now + 3 * 86400_000);
      year = d.getFullYear(); month = d.getMonth(); day = d.getDate(); explicitDate = true;
    } else if (/后天/.test(text)) {
      const d = new Date(now + 2 * 86400_000);
      year = d.getFullYear(); month = d.getMonth(); day = d.getDate(); explicitDate = true;
    } else if (/明天/.test(text)) {
      const d = new Date(now + 86400_000);
      year = d.getFullYear(); month = d.getMonth(); day = d.getDate(); explicitDate = true;
    }
  }

  const times = [...text.matchAll(/\b([01]?\d|2[0-3]):([0-5]\d)\b/g)].map((m) => ({
    h: Number(m[1]),
    m: Number(m[2]),
  }));

  if (!explicitDate && fallbackStart) {
    const start = new Date(fallbackStart);
    year = start.getFullYear(); month = start.getMonth(); day = start.getDate();
  }

  if (times.length >= 1) {
    const depart = new Date(year, month, day, times[0].h, times[0].m, 0, 0).getTime();
    let arrive: number | undefined;
    if (times.length >= 2) {
      arrive = new Date(year, month, day, times[1].h, times[1].m, 0, 0).getTime();
      if (arrive <= depart) arrive += 86400_000;
    }
    return { departAt: depart, arriveAt: arrive };
  }

  return { departAt: fallbackStart ?? (now + 12 * 3600_000) };
}

function extractExtra(text: string): string | undefined {
  const parts: string[] = [];
  const gate = text.match(/登机口[:：\s]*([A-Z]?\d{1,3}[A-Z]?)/i);
  if (gate) parts.push(`登机口 ${gate[1].toUpperCase()}`);
  const checkGate = text.match(/检票口[:：\s]*([A-Z0-9一-龥]{1,8})/i);
  if (checkGate) parts.push(`检票口 ${checkGate[1]}`);
  const seat = text.match(/(\d{1,2}车\s*\d{1,3}[A-F座号上下中铺]{1,2})/i);
  if (seat) parts.push(seat[1].replace(/\s+/g, ''));
  return parts.length ? parts.join(' · ') : undefined;
}

/** Detect whether a raw text / deep-link looks like a flight or train itinerary. */
export function looksLikeTripText(text: string): boolean {
  const raw = text.trim();
  if (!raw) return false;
  if (/^shantu:\/\/(?:trip|flight)/i.test(raw)) return true;
  if (/(?:航班|机票|登机口|航站楼|值机|起飞|12306|铁路|高铁|动车|检票口|次列车)/.test(raw)) return true;
  if (/\b[GDZTKCY]\d{1,4}\b/.test(raw) && /站|开|到|→|-|至/.test(raw)) return true;
  const flightCode = raw.match(/\b([A-Z0-9]{2})(\d{3,4})\b/);
  if (flightCode && AIRLINE_PREFIXES.has(flightCode[1])) return true;
  return false;
}

/** Parse a `shantu://trip?...` or `shantu://flight?...` URL into a TripRecord. */
export function parseTripDeepLink(rawUrl: string, now = Date.now()): TripRecord | null {
  if (!/^shantu:\/\/(?:trip|flight)/i.test(rawUrl.trim())) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    const textParam = parsed.searchParams.get('text');
    if (textParam) return parseTripText(textParam, { source: 'share', now });

    const modeParam = (parsed.searchParams.get('mode') || parsed.hostname || '').toLowerCase();
    const code = (parsed.searchParams.get('code') || '').trim().toUpperCase();
    let category: TripCategory = 'flight';
    if (modeParam === 'hsr' || /^[GDC]\d+/i.test(code)) category = 'hsr';
    else if (modeParam === 'classic' || modeParam === 'train' || /^[ZTKY]\d+/i.test(code)) category = 'classic';

    const preferredKind = category === 'flight' ? 'airport' : 'station';
    const fromRaw = parsed.searchParams.get('from') || '';
    const toRaw = parsed.searchParams.get('to') || '';
    const from = resolveHub(fromRaw, preferredKind);
    const to = resolveHub(toRaw, preferredKind);
    if (!from || !to) return null;

    const depStr = parsed.searchParams.get('dep') || '';
    const arrStr = parsed.searchParams.get('arr') || '';
    const departAt = depStr && Number.isFinite(Date.parse(depStr)) ? Date.parse(depStr) : now + 12 * 3600_000;
    const arriveAt = arrStr && Number.isFinite(Date.parse(arrStr)) ? Date.parse(arrStr) : undefined;
    const extra = parsed.searchParams.get('extra') || undefined;
    return {
      id: `trip-${category}-${code || 'link'}-${departAt}`,
      category,
      code: code || (category === 'flight' ? '航班' : category === 'hsr' ? '高铁' : '列车'),
      from,
      to,
      departAt,
      arriveAt,
      extra,
      source: 'share',
      visible: true,
      createdAt: now,
    };
  } catch {
    return null;
  }
}

/** Parse freeform SMS / 12306 / airline / calendar text into a structured TripRecord. */
export function parseTripText(
  rawText: string,
  options: { source?: TripSource; now?: number; fallbackStart?: number; fallbackEnd?: number } = {},
): TripRecord | null {
  const now = options.now ?? Date.now();
  const source = options.source ?? 'paste';
  const text = rawText.trim();
  if (!text) return null;

  if (/^shantu:\/\/(?:trip|flight)/i.test(text)) {
    return parseTripDeepLink(text, now);
  }

  // Detect train code first (e.g. G2202 / D5112 / C6301 / Z49 / T8 / K118)
  const trainMatch = text.match(/(?:^|[^A-Za-z0-9])([GDCZTKY]\d{1,4})(?:次|(?=$|[^A-Za-z0-9]))/i);
  // Detect airline flight code (e.g. CA4101 / 3U8881 / MU5402)
  let flightCode: string | null = null;
  for (const m of text.matchAll(/\b([A-Z0-9]{2})(\d{3,4})\b/g)) {
    if (AIRLINE_PREFIXES.has(m[1])) {
      flightCode = `${m[1]}${m[2]}`;
      break;
    }
  }

  const hasRailHint = /(?:12306|铁路|高铁|动车|火车|次列车|检票口|车厢|软卧|硬卧|二等座|一等座)/.test(text);
  const hasFlightHint = /(?:航班|机票|机场|航站楼|登机口|起飞|降落|值机|航司|航空)/.test(text);

  let category: TripCategory | null = null;
  let code = '';
  if (flightCode && (!trainMatch || hasFlightHint)) {
    category = 'flight';
    code = flightCode.toUpperCase();
  } else if (trainMatch) {
    code = trainMatch[1].toUpperCase();
    category = /^[GDC]/.test(code) ? 'hsr' : 'classic';
  } else if (hasFlightHint) {
    category = 'flight';
    code = '航班';
  } else if (hasRailHint) {
    category = /高铁|动车/.test(text) ? 'hsr' : 'classic';
    code = category === 'hsr' ? '高铁' : '火车';
  }
  if (!category) return null;

  const preferredKind = category === 'flight' ? 'airport' : 'station';
  // Try explicit arrow / dash / 至 split first for higher precision
  let from: TripPlace | null = null;
  let to: TripPlace | null = null;
  const pairMatch = text.match(/([一-龥A-Za-z0-9]{2,14}(?:\s*T[1-5])?)\s*(?:→|->|—|–|－|-|至|飞往|开往)\s*([一-龥A-Za-z0-9]{2,14}(?:\s*T[1-5])?)/);
  if (pairMatch) {
    from = resolveHub(pairMatch[1], preferredKind);
    to = resolveHub(pairMatch[2], preferredKind);
  }
  if (!from || !to) {
    const found = findHubsInText(text, preferredKind);
    if (found.length >= 2) {
      from = found[0].place;
      to = found[1].place;
    }
  }
  if (!from || !to || (from.short === to.short && from.code === to.code)) return null;

  const { departAt, arriveAt } = parseDateTime(text, now, options.fallbackStart);
  const finalArriveAt = arriveAt ?? (options.fallbackEnd && options.fallbackEnd > departAt ? options.fallbackEnd : undefined);
  const extra = extractExtra(text);

  return {
    id: `trip-${category}-${code}-${from.short}-${to.short}-${Math.round(departAt / 60000)}`,
    category,
    code,
    from,
    to,
    departAt,
    arriveAt: finalArriveAt,
    extra,
    source,
    visible: true,
    createdAt: now,
  };
}

export function parseCalendarEventsToTrips(events: CalendarEventInput[], now = Date.now()): TripRecord[] {
  const results: TripRecord[] = [];
  const seen = new Set<string>();
  for (const ev of events) {
    const combined = [ev.title, ev.location, ev.description].filter(Boolean).join(' ');
    if (!looksLikeTripText(combined)) continue;
    const parsed = parseTripText(combined, {
      source: 'calendar',
      now,
      fallbackStart: ev.startAt,
      fallbackEnd: ev.endAt,
    });
    if (!parsed || seen.has(parsed.id)) continue;
    seen.add(parsed.id);
    results.push(parsed);
  }
  results.sort((a, b) => a.departAt - b.departAt);
  return results;
}

export function formatDurationText(departAt: number, arriveAt: number | undefined, distanceKm: number, category: TripCategory): string {
  const minutes = arriveAt && arriveAt > departAt
    ? Math.round((arriveAt - departAt) / 60000)
    : Math.max(30, Math.round((distanceKm / (category === 'flight' ? 760 : category === 'hsr' ? 250 : 95)) * 60 + (category === 'flight' ? 35 : 10)));
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h <= 0) return `${m}m`;
  return m > 0 ? `${h}h${String(m).padStart(2, '0')}m` : `${h}h`;
}

function formatShortMinutes(minutes: number): string {
  const clamped = Math.max(0, Math.round(minutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  if (h <= 0) return `${Math.max(1, m)}m`;
  return m > 0 ? `${h}h${String(m).padStart(2, '0')}m` : `${h}h`;
}

export function computeTripMeta(trip: TripRecord, allTrips: TripRecord[], now = Date.now()): TripDisplayMeta {
  const routeCoords: Array<[number, number]> = [
    trip.from.coordinates,
    ...(trip.waypoints?.map((w) => w.coordinates) ?? []),
    trip.to.coordinates,
  ];
  const distanceKm = trip.category === 'flight'
    ? greatCircleKm(trip.from.coordinates, trip.to.coordinates)
    : routePathKm(routeCoords);

  const delayMinutes = Number.isFinite(trip.delayMinutes) ? Math.round(trip.delayMinutes!) : 0;
  const delayMs = delayMinutes * 60_000;
  const estMinutes = trip.arriveAt && trip.arriveAt > trip.departAt
    ? Math.round((trip.arriveAt - trip.departAt) / 60000)
    : Math.max(30, Math.round((distanceKm / (trip.category === 'flight' ? 760 : trip.category === 'hsr' ? 250 : 95)) * 60 + (trip.category === 'flight' ? 35 : 10)));
  const scheduledArriveAt = trip.arriveAt && trip.arriveAt > trip.departAt ? trip.arriveAt : trip.departAt + estMinutes * 60000;
  const effectiveDepartAt = trip.departAt + delayMs;
  const effectiveArriveAt = scheduledArriveAt + delayMs;
  const totalMs = Math.max(60_000, effectiveArriveAt - effectiveDepartAt);

  const { phase, progress, linearProgress, phaseLabel } = computeTripProgress(
    now - effectiveDepartAt,
    totalMs,
    trip.category,
  );
  const remainingMinutes = phase === 'arrived'
    ? 0
    : phase === 'active'
      ? Math.max(1, Math.round((effectiveArriveAt - now) / 60_000))
      : estMinutes;
  const estimatedKmDone = Math.round(distanceKm * progress);

  const upcoming = allTrips
    .filter((t) => {
      if (!t.visible) return false;
      const tDelayMs = (Number.isFinite(t.delayMinutes) ? Math.round(t.delayMinutes!) : 0) * 60_000;
      const tDep = t.departAt + tDelayMs;
      const tArr = (t.arriveAt && t.arriveAt > t.departAt ? t.arriveAt : t.departAt + 3 * 3600_000) + tDelayMs;
      return tArr >= now || tDep >= now - 3 * 3600_000;
    })
    .sort((a, b) => (a.departAt + (a.delayMinutes ?? 0) * 60_000) - (b.departAt + (b.delayMinutes ?? 0) * 60_000));
  const nearestId = upcoming[0]?.id ?? null;
  const isNearestUpcoming = trip.id === nearestId;
  const diffMs = effectiveDepartAt - now;
  const hoursAway = diffMs / 3600_000;

  let urgency: TripUrgency;
  if (phase === 'active') urgency = 'nearest';
  else if (phase === 'arrived') urgency = 'past';
  else if (isNearestUpcoming && hoursAway <= 36) urgency = 'nearest';
  else if (hoursAway <= 96) urgency = 'soon';
  else urgency = 'later';

  const durationText = formatDurationText(effectiveDepartAt, effectiveArriveAt, distanceKm, trip.category);

  let countdownText: string;
  let shortTimeCue: string;
  if (phase === 'active') {
    const pct = Math.round(progress * 100);
    const remText = formatShortMinutes(remainingMinutes);
    countdownText = `时间估算 ${pct}% · 约剩 ${remText}`;
    shortTimeCue = `估算${pct}% · 剩${remText}`;
  } else if (phase === 'arrived') {
    countdownText = trip.category === 'flight' ? '时间估算 · 已落地' : '时间估算 · 已到达';
    shortTimeCue = '已到达';
  } else if (hoursAway < 1) {
    const mins = Math.max(1, Math.round(diffMs / 60000));
    countdownText = `${mins}分钟后${trip.category === 'flight' ? '起飞' : '发车'}`;
    shortTimeCue = `${mins}m后`;
  } else if (hoursAway < 24) {
    const hrs = Math.round(hoursAway);
    countdownText = `${hrs}h 后${trip.category === 'flight' ? '起飞' : '发车'}`;
    shortTimeCue = `${hrs}h后`;
  } else {
    const days = Math.floor(hoursAway / 24);
    const remH = Math.round(hoursAway % 24);
    countdownText = remH > 0 ? `${days}天${remH}h 后${trip.category === 'flight' ? '起飞' : '发车'}` : `${days}天后${trip.category === 'flight' ? '起飞' : '发车'}`;
    shortTimeCue = days === 1 ? '明天' : days === 2 ? '后天' : `${days}天后`;
  }

  const d = new Date(effectiveDepartAt);
  const departTimeText = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  const departLabel = `${d.getMonth() + 1}月${d.getDate()}日 ${departTimeText}`;

  const a = new Date(effectiveArriveAt);
  const arriveClock = `${String(a.getHours()).padStart(2, '0')}:${String(a.getMinutes()).padStart(2, '0')}`;
  const dayDiff = Math.round(
    (new Date(a.getFullYear(), a.getMonth(), a.getDate()).getTime() -
      new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) /
      86400_000,
  );
  const arriveTimeText = dayDiff >= 1 ? (dayDiff === 1 ? `次日${arriveClock}` : `+${dayDiff}天${arriveClock}`) : arriveClock;
  const delaySuffix = delayMinutes !== 0 ? ` (${delayMinutes > 0 ? `+${delayMinutes}` : delayMinutes}m)` : '';
  const timeRangeText = `${d.getMonth() + 1}月${d.getDate()}日 ${departTimeText} → ${arriveTimeText}${delaySuffix}`;

  const modeLabel = trip.category === 'flight'
    ? (phase === 'active' ? `航班 · ${phaseLabel}` : isNearestUpcoming ? '航班 · 最近' : urgency === 'later' ? '航班 · 远期' : '航班')
    : trip.category === 'hsr'
      ? (phase === 'active' ? `高铁 · ${phaseLabel}` : '高铁/动车')
      : (phase === 'active' ? `火车 · ${phaseLabel}` : '普速火车');

  const sourceLabel = trip.source === 'calendar'
    ? '手机日历同步'
    : trip.source === 'share'
      ? '系统分享导入'
      : trip.source === 'demo'
        ? '演示示例'
        : '文本导入';

  const color = trip.category === 'flight'
    ? (phase === 'active' || urgency === 'nearest' ? '#fec343' : '#93c5fd')
    : trip.category === 'hsr'
      ? '#38bdf8'
      : '#fb923c';

  return {
    urgency,
    phase,
    progress,
    linearProgress,
    phaseLabel,
    estimatedKmDone,
    remainingMinutes,
    effectiveDepartAt,
    effectiveArriveAt,
    delayMinutes,
    isNearestUpcoming,
    distanceKm,
    durationText,
    countdownText,
    shortTimeCue,
    departLabel,
    departTimeText,
    arriveTimeText,
    timeRangeText,
    modeLabel,
    sourceLabel,
    color,
  };
}

/** Realistic built-in sample trips so users can immediately preview flight + HSR + train on their real 3D globe. */
export function createDemoTrips(now = Date.now()): TripRecord[] {
  const hour = 3600_000;
  const tfuT2 = resolveHub('成都天府 T2', 'airport')!;
  const tfuT1 = resolveHub('成都天府 T1', 'airport')!;
  const pek = resolveHub('北京首都 T3', 'airport')!;
  const urc = resolveHub('乌鲁木齐', 'airport')!;
  const cdEast = resolveHub('成都东站', 'station')!;
  const cqNorth = resolveHub('重庆北站', 'station')!;
  const zyNorth = resolveHub('资阳北站', 'station')!;
  const njNorth = resolveHub('内江北站', 'station')!;
  const cdWest = resolveHub('成都西站', 'station')!;
  const lz = resolveHub('兰州站', 'station')!;
  const gy = resolveHub('广元站', 'station')!;
  const ln = resolveHub('陇南站', 'station')!;

  return [
    {
      id: 'demo-ca4101',
      category: 'flight',
      code: 'CA4101',
      from: tfuT2,
      to: pek,
      departAt: now + 14 * hour,
      arriveAt: now + 16.75 * hour,
      extra: '登机口 B18 · 巡航 ~10,400m',
      source: 'demo',
      visible: true,
      createdAt: now,
    },
    {
      id: 'demo-g2202',
      category: 'hsr',
      code: 'G2202',
      from: cdEast,
      to: cqNorth,
      waypoints: [zyNorth, njNorth],
      departAt: now + 58 * hour,
      arriveAt: now + 59.2 * hour,
      extra: '04车 12F · 检票口 14A',
      source: 'demo',
      visible: true,
      createdAt: now,
    },
    {
      id: 'demo-3u8881',
      category: 'flight',
      code: '3U8881',
      from: tfuT1,
      to: urc,
      departAt: now + 125 * hour,
      arriveAt: now + 128.67 * hour,
      extra: '远期虚弧 · 巡航 ~11,000m',
      source: 'demo',
      visible: true,
      createdAt: now,
    },
    {
      id: 'demo-z49',
      category: 'classic',
      code: 'Z49',
      from: cdWest,
      to: lz,
      waypoints: [gy, ln],
      departAt: now + 210 * hour,
      arriveAt: now + 220.4 * hour,
      extra: '软卧 08车 14下 · 枕木铁道',
      source: 'demo',
      visible: true,
      createdAt: now,
    },
  ];
}
