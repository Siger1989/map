import {
  coordinate,
  metresBetween,
  type Coordinate,
} from '../navigation/types.ts';
import {
  DEFAULT_RECORDING_ACCURACY,
  readRecordingAccuracy,
} from './recordingPreferences.ts';
import type { TrackStyle } from '../tracks/style';
import { acceptsSample, type SamplingPolicy } from './samplingPolicy.ts';
export type Fix = {
  coordinates: Coordinate;
  time: number;
  accuracy: number;
  altitude: number | null;
  // Optional for recordings made before course information was stored.
  source?: 'gps' | 'network';
  heading?: number;
  headingAccuracy?: number;
  speed?: number;
};
export type Recording = {
  style?: TrackStyle;
  id: string;
  phase: 'idle' | 'recording' | 'paused' | 'finished';
  startedAt: number;
  segments: Fix[][];
  error: string;
  /** True only when the browser paused this active recording on backgrounding. */
  autoPaused?: boolean;
};
export const RECORDING_KEY = 'guanyun.recording.v1';
export const emptyRecording = (): Recording => ({
  id: '',
  phase: 'idle',
  startedAt: 0,
  segments: [],
  error: '',
});
export function validFix(f: Fix) {
  return (
    !!f &&
    coordinate(f.coordinates) &&
    Number.isFinite(f.time) &&
    Number.isFinite(f.accuracy) &&
    f.accuracy >= 0 &&
    f.accuracy <= 80 &&
    (f.altitude === null || Number.isFinite(f.altitude))
  );
}
export function readRecording(raw: string | null): Recording {
  if (!raw) return emptyRecording();
  const v = JSON.parse(raw) as Recording;
  if (
    !v ||
    typeof v.id !== 'string' ||
    !['idle', 'recording', 'paused', 'finished'].includes(v.phase) ||
    !Number.isFinite(v.startedAt) ||
    (v.autoPaused !== undefined && typeof v.autoPaused !== 'boolean') ||
    !Array.isArray(v.segments) ||
    v.segments.length > 100 ||
    !v.segments.every((s) => Array.isArray(s) && s.every(validFix))
  )
    throw new Error('记录存档损坏，请先导出备份');
  return v;
}
/** Reject stale, inaccurate and implausible fixes; keep pauses as separate segments. */
export function appendFix(
  record: Recording,
  fix: Fix,
  now = Date.now(),
  maximumAccuracy = DEFAULT_RECORDING_ACCURACY,
  sampling?: SamplingPolicy,
): Recording {
  if (
    record.phase !== 'recording' ||
    !validFix(fix) ||
    fix.accuracy > readRecordingAccuracy(maximumAccuracy) ||
    now - fix.time > 120000 ||
    fix.time > now + 5000
  )
    return record;
  const previous = record.segments.at(-1);
  const last = previous?.at(-1);
  if (last) {
    const seconds = (fix.time - last.time) / 1000,
      distance = metresBetween(last.coordinates, fix.coordinates),
      jitter = Math.min(15, Math.ceil(fix.accuracy * 0.5)),
      movementMetres = Math.max(sampling ? sampling.distanceMetres : 5, jitter);
    if (
      seconds <= 0 ||
      distance / seconds > 80 ||
      (sampling
        ? !acceptsSample(distance, seconds, { ...sampling, distanceMetres: movementMetres })
        : distance < movementMetres && seconds < 30)
    )
      return record;
  }
  // Rejected fixes allocate no geometry; accepted fixes copy only the active segment.
  const segments = previous
    ? [...record.segments.slice(0, -1), [...previous, fix]]
    : [[fix]];
  return { ...record, segments, error: '' };
}
export function resumeRecording(record: Recording): Recording {
  if (record.segments.length >= 100)
    throw new Error('分段已达上限，请结束保存');
  return {
    ...record,
    phase: 'recording',
    error: '',
    autoPaused: false,
    segments: [...record.segments.filter((s) => s.length), []],
  };
}
/** Resume only a session that was recording when the browser entered background. */
export function resumeAfterForeground(record: Recording): Recording {
  return record.autoPaused === true && record.phase === 'paused'
    ? { ...record, phase: 'recording', error: '', autoPaused: false }
    : record;
}
