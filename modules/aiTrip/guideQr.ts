import { strToU8, unzlibSync, zlibSync } from 'fflate';
import { newAnnotation } from '../annotations/data.ts';
import { MARKER_ICONS, type MarkerIconId } from '../annotations/icons.ts';
import { closeBoundary } from '../areas/data.ts';
import { coordinate, type Coordinate, type TravelMode } from '../navigation/types.ts';
import { simplify } from '../routeShare/qrCodec.ts';
import { tripModes } from './client.ts';
import { guideLineLegs } from './guideDistances.ts';
import {
  guideLineAppearance, isGuideLineAppearance,
  type Guide, type GuideDraft,
} from './guides.ts';
import { defaultGuideRouteStyle } from './plan.ts';

export const GUIDE_QR_PREFIX = 'shantu-guide:1:';
export const GUIDE_QR_BUDGET = 1800;
const MAX_RAW_BYTES = 32_768;
const MAX_BODY = MAX_RAW_BYTES;
const MAX_NOTE = 500;
const MAX_NAME = 500;
const MAX_ITEMS = 160;
const MAX_PARTS = 150;
const MAX_PATH_POINTS = 6000;
const MAX_LEGS = MAX_PATH_POINTS;
const LEG_BYTES = 16;
const MIN_LEG_METRES = 0.01;
const PRECISION = 1e6;
const COLOR = '#4cddbd';
const CAPACITY_ERROR = '攻略站点或地图内容超出单张二维码容量。';
const INVALID_ERROR = '攻略二维码内容无效或已损坏。';
const BASE64_URL = /^[A-Za-z0-9_-]+$/;
const NAVIGATION_MODES: TravelMode[] = ['auto', 'bicycle', 'pedestrian', 'motorcycle'];

// Keep all visible station names and coordinates at every size. Geometry and
// reading material take turns releasing space as the code grows.
const LEVELS = [
  { metres: 0, body: MAX_BODY, note: MAX_NOTE },
  { metres: 10, body: MAX_BODY, note: MAX_NOTE },
  { metres: 50, body: 1800, note: 160 },
  { metres: 150, body: 900, note: 90 },
  { metres: 400, body: 520, note: 50 },
  { metres: 1200, body: 300, note: 24 },
  { metres: 4000, body: 160, note: 12 },
  { metres: 15000, body: 96, note: 6 },
  { metres: 500000, body: 60, note: 0 },
  { metres: 500000, body: 12, note: 0 },
  { metres: 500000, body: 2, note: 0 },
] as const;

function trimForQr(value: string, max: number) {
  if (value.length <= max) return value;
  if (!max) return '';
  let prefix = value.slice(0, max - 1);
  // Keep surrogate pairs intact when a note ends in an emoji or rare character.
  if (/[\ud800-\udbff]$/.test(prefix)) prefix = prefix.slice(0, -1);
  return prefix + '…';
}

function noteFor(flags: number) {
  const changes = [
    flags & 1 ? '地图线形' : '',
    flags & 2 ? '正文或备注' : '',
  ].filter(Boolean);
  return changes.length ? `二维码已精简${changes.join('、')}。` : '';
}

function colorOf(value: unknown): string {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value : COLOR;
}

function iconOf(value: unknown): MarkerIconId | undefined {
  return typeof value === 'string' && Object.hasOwn(MARKER_ICONS, value)
    ? (value as MarkerIconId)
    : undefined;
}

function navigationModeOf(value: unknown): TravelMode | undefined {
  return NAVIGATION_MODES.find((mode) => mode === value);
}

function packPath(path: Coordinate[]) {
  const deltas: number[] = [];
  let x = 0;
  let y = 0;
  for (const [lng, lat] of path) {
    const nextX = Math.round(lng * PRECISION);
    const nextY = Math.round(lat * PRECISION);
    deltas.push(nextX - x, nextY - y);
    x = nextX;
    y = nextY;
  }
  return deltas;
}

function smallerBoundary(boundary: Coordinate[], metres: number): Coordinate[] {
  // A large tolerance can flatten a closed ring. Try gentler tolerances,
  // keeping the original if none of the simplified rings are valid.
  for (let tolerance = Math.min(metres, 500); tolerance >= 2; tolerance /= 4) {
    const candidate = simplify(boundary, tolerance);
    if (candidate.length === boundary.length) return boundary;
    try {
      return closeBoundary(candidate);
    } catch {
      continue;
    }
  }
  return boundary;
}

function toBase64(bytes: Uint8Array) {
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join('');
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64(value: string) {
  return Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
}

function packLegs(legs: ReturnType<typeof guideLineLegs>) {
  if (legs.length > MAX_LEGS) throw new Error(CAPACITY_ERROR);
  const bytes = new Uint8Array(legs.length * LEG_BYTES);
  const data = new DataView(bytes.buffer);
  for (const [index, { coordinates: [lng, lat], metres, straight }] of legs.entries()) {
    const offset = index * LEG_BYTES;
    data.setInt32(offset, Math.round(lng * PRECISION));
    data.setInt32(offset + 4, Math.round(lat * PRECISION));
    // The sign records whether the leg is straight. The magnitude retains every bit of the distance.
    data.setFloat64(offset + 8, straight ? -metres : metres);
  }
  return toBase64(bytes);
}

function encode(payload: object) {
  const raw = strToU8(JSON.stringify(payload));
  if (raw.length > MAX_RAW_BYTES) return '';
  const compressed = zlibSync(raw, { level: 9 });
  if (compressed.length > GUIDE_QR_BUDGET) return '';
  return `${GUIDE_QR_PREFIX}${raw.length.toString(36)}:${toBase64(compressed)}`;
}

function* guideQrPayloads(guide: Guide) {
  const pins = guide.preview.pins.filter((pin) => pin.visible);
  const lines = guide.preview.lines
    .filter((line) => !line.hidden)
    .map((line) => ({
      name: line.name,
      navigationMode: line.navigationMode,
      segments: line.segments.filter((part) => part.length >= 2),
      legs: packLegs(guideLineLegs(guide, line)),
      style: line.style ? guideLineAppearance(line.style) : defaultGuideRouteStyle,
    }))
    .filter((line) => line.segments.length);
  const lineStyles = lines.map(({ style: { color, width } }) => (
    color === defaultGuideRouteStyle.color && width === defaultGuideRouteStyle.width
      ? null : [color, width] as const
  ));
  const areas = (guide.preview.areas ?? []).filter((area) => area.visible);
  if (
    Math.max(pins.length, lines.length, areas.length, guide.pending.length) > MAX_ITEMS ||
    lines.some((line) => line.segments.length > MAX_PARTS)
  ) throw new Error(CAPACITY_ERROR);

  for (const level of LEVELS) {
    let flags = 0;
    const clip = (value: string, max: number) => {
      const shortened = trimForQr(value, max);
      if (shortened !== value) flags |= 2;
      return shortened;
    };
    const payload = {
      n: clip(guide.title, MAX_NAME),
      m: guide.mode,
      b: clip(guide.body, level.body),
      s: clip(guide.stats ?? '', MAX_NOTE),
      p: pins.map(({ name, coordinates: [lng, lat], note, color, icon }) =>
        [name, lng, lat, clip(note, level.note), colorOf(color), iconOf(icon) ?? null]),
      l: lines.map(({ name, segments, navigationMode, legs }) => [
        name,
        segments.map((part) => {
          const smaller = simplify(part, level.metres);
          if (smaller.length !== part.length) flags |= 1;
          return packPath(smaller);
        }),
        navigationModeOf(navigationMode) ?? null,
        ...(legs.length ? [legs] as const : []),
      ] as const),
      a: areas.map(({ name, boundary, note, color, icon }) => {
        const smaller = smallerBoundary(boundary, level.metres);
        if (smaller.length !== boundary.length) flags |= 1;
        return [name, smaller.map(([lng, lat]) => [lng, lat]), clip(note, level.note), colorOf(color), iconOf(icon) ?? null];
      }),
      u: guide.pending.map(({ name, city, note }) => [name, city, clip(note, level.note)]),
      f: flags,
      // An optional top-level field leaves existing line tuples readable by older scanners.
      ...(lineStyles.some(Boolean) ? { c: lineStyles } : {}),
    };
    // Massively repetitive paths may compress well despite exceeding the
    // geometry limit. Simplify them before returning a QR the reader accepts.
    if (payload.l.some(([, parts]) =>
      parts.some((part) => part.length > MAX_PATH_POINTS * 2))) continue;
    yield payload;
  }
}

export function makeGuideQr(guide: Guide): { text: string; note: string } {
  for (const payload of guideQrPayloads(guide)) {
    const text = encode(payload);
    if (text && text.length <= GUIDE_QR_BUDGET) {
      // Stored legacy guides have only shallow validation. Reject malformed
      // local content before presenting an apparently usable QR.
      draftFrom(payload);
      return { text, note: noteFor(payload.f) };
    }
  }
  throw new Error(CAPACITY_ERROR);
}

function list(value: unknown, max: number, min = 0): unknown[] {
  if (!Array.isArray(value) || value.length < min || value.length > max) {
    throw new Error(INVALID_ERROR);
  }
  return value;
}

function string(value: unknown, max: number): string {
  if (typeof value !== 'string' || value.length > max) throw new Error(INVALID_ERROR);
  return value;
}

function point(value: unknown): Coordinate {
  const pair = list(value, 2, 2);
  if (!coordinate(pair)) throw new Error(INVALID_ERROR);
  return pair;
}

function unpackPath(value: unknown) {
  const data = list(value, MAX_PATH_POINTS * 2, 4);
  if (data.length % 2) throw new Error(INVALID_ERROR);
  const path: Coordinate[] = [];
  let x = 0;
  let y = 0;
  for (let i = 0; i < data.length; i += 2) {
    const dx = data[i];
    const dy = data[i + 1];
    if (typeof dx !== 'number' || !Number.isSafeInteger(dx) ||
        typeof dy !== 'number' || !Number.isSafeInteger(dy)) throw new Error(INVALID_ERROR);
    x += dx;
    y += dy;
    path.push(point([x / PRECISION, y / PRECISION]));
  }
  return path;
}

function unpackLegs(value: unknown): ReturnType<typeof guideLineLegs> {
  if (typeof value !== 'string' || !BASE64_URL.test(value)) throw new Error(INVALID_ERROR);
  const bytes = fromBase64(value);
  if (!bytes.length || bytes.length % LEG_BYTES || bytes.length > MAX_LEGS * LEG_BYTES ||
      toBase64(bytes) !== value) throw new Error(INVALID_ERROR);
  const data = new DataView(bytes.buffer);
  const legs: ReturnType<typeof guideLineLegs> = [];
  for (let offset = 0; offset < bytes.length; offset += LEG_BYTES) {
    const x = data.getInt32(offset) / PRECISION;
    const y = data.getInt32(offset + 4) / PRECISION;
    const signedMetres = data.getFloat64(offset + 8);
    const metres = Math.abs(signedMetres);
    if (!Number.isFinite(metres) || metres < MIN_LEG_METRES) throw new Error(INVALID_ERROR);
    legs.push({ coordinates: point([x, y]), metres, straight: signedMetres < 0 });
  }
  return legs;
}

function draftFrom(value: object): { draft: GuideDraft; note: string } {
  const { n, b, m, s, p, l, a, u, f, c } = value as Record<string, unknown>;
  const mode = tripModes.find((item) => item === m);
  if (!mode || typeof f !== 'number' || !Number.isInteger(f) || f < 0 || f > 3) {
    throw new Error(INVALID_ERROR);
  }
  const title = string(n, MAX_NAME);
  const body = string(b, MAX_BODY);
  const stats = string(s, MAX_NOTE);
  const pins = list(p, MAX_ITEMS).map((entry, i) => {
    const [name, lng, lat, note, color, marker] = list(entry, 6, 6);
    const icon = iconOf(marker);
    return {
      ...newAnnotation('pin', point([lng, lat]), null, `guide-qr-pin-${i}`),
      name: string(name, MAX_NAME),
      note: string(note, MAX_NOTE),
      color: colorOf(color),
      ...(icon ? { icon } : {}),
    };
  });
  const lineEntries = list(l, MAX_ITEMS);
  const lineStyles = c === undefined ? [] : list(c, lineEntries.length, lineEntries.length);
  const lines = lineEntries.map((entry, i) => {
    const [name, paths, nav, legs] = list(entry, 4, 3);
    const navigationMode = navigationModeOf(nav);
    const appearance = lineStyles[i];
    let style = { ...defaultGuideRouteStyle };
    if (appearance !== undefined && appearance !== null) {
      const [color, width] = list(appearance, 2, 2);
      const candidate = { color, width };
      if (!isGuideLineAppearance(candidate)) throw new Error(INVALID_ERROR);
      style = candidate;
    }
    return {
      id: `guide-qr-line-${i}`,
      name: string(name, MAX_NAME),
      segments: list(paths, MAX_PARTS, 1).map(unpackPath),
      createdAt: 0,
      source: 'manual' as const,
      style,
      ...(navigationMode ? { navigationMode } : {}),
      ...(legs !== undefined ? { guideLegs: unpackLegs(legs) } : {}),
    };
  });
  const areas = list(a, MAX_ITEMS).map((entry, i) => {
    const [name, ring, note, color, marker] = list(entry, 5, 5);
    const icon = iconOf(marker);
    return {
      id: `guide-qr-area-${i}`,
      name: string(name, MAX_NAME),
      boundary: closeBoundary(list(ring, MAX_PATH_POINTS + 1, 3).map(point)),
      createdAt: 0,
      note: string(note, MAX_NOTE),
      color: colorOf(color),
      visible: true,
      ...(icon ? { icon } : {}),
    };
  });
  const pending = list(u, MAX_ITEMS).map((entry) => {
    const [name, city, note] = list(entry, 3, 3);
    return { name: string(name, MAX_NOTE), city: string(city, MAX_NOTE), note: string(note, MAX_NOTE) };
  });
  return {
    draft: { title, body, mode, preview: { pins, lines, areas }, pending, ...(stats ? { stats } : {}) },
    note: noteFor(f),
  };
}

function adler32(raw: Uint8Array) {
  let a = 1;
  let b = 0;
  for (const byte of raw) {
    a = (a + byte) % 65521;
    b = (b + a) % 65521;
  }
  return ((b << 16) | a) >>> 0;
}

function guideQrContent({ n, m, b, s, p, l, a, u, f }: Record<string, unknown>) {
  return JSON.stringify([n, m, b, s, p, l, a, u, f]);
}

export function readGuideQr(text: string): { draft: GuideDraft; note: string; matchesGuide: (guide: Guide) => boolean } {
  if (!text.startsWith(GUIDE_QR_PREFIX) || text.length > GUIDE_QR_BUDGET) {
    throw new Error('不是受支持的山兔攻略二维码。');
  }
  try {
    const [size, encoded, ...extra] = text.slice(GUIDE_QR_PREFIX.length).split(':');
    if (extra.length || !/^[0-9a-z]{1,3}$/.test(size) || !encoded || !BASE64_URL.test(encoded)) {
      throw new Error(INVALID_ERROR);
    }
    const length = Number.parseInt(size, 36);
    if (length < 2 || length > MAX_RAW_BYTES) throw new Error(INVALID_ERROR);
    const bytes = fromBase64(encoded);
    if (bytes.length < 7) throw new Error(INVALID_ERROR);
    // The fixed output allocation bounds untrusted decompression. An extra
    // byte distinguishes an exact fit from fflate's truncated output buffer.
    const raw = unzlibSync(bytes, { out: new Uint8Array(length + 1) });
    const checksum = new DataView(bytes.buffer).getUint32(bytes.length - 4);
    if (raw.length !== length || adler32(raw) !== checksum) throw new Error(INVALID_ERROR);
    const value: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(raw));
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(INVALID_ERROR);
    const result = draftFrom(value);
    const content = guideQrContent(value as Record<string, unknown>);
    function matchesGuide(guide: Guide) {
      if (guide.mode !== result.draft.mode || trimForQr(guide.title, MAX_NAME) !== result.draft.title) return false;
      try {
        // The amount of simplification may change when a new style takes up space.
        // Compare each candidate before compression, excluding the appearance field.
        for (const payload of guideQrPayloads(guide)) {
          if (guideQrContent(payload) === content) return true;
        }
      } catch { return false; }
      return false;
    }
    return { ...result, matchesGuide };
  } catch {
    throw new Error(INVALID_ERROR);
  }
}
