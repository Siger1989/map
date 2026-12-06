import type { Recording } from './recording.ts';

const STALE_FIX_MS = 120_000;

/** Notice shown in native mode when recording is active but no new fix arrived for > 2 minutes. */
export function staleRecordingNote(record: Recording, now = Date.now(), resumedAt = 0): string {
  if (record.phase !== 'recording') return '';
  let lastTime = 0;
  for (let i = record.segments.length - 1; i >= 0; i--) {
    const segment = record.segments[i];
    if (segment.length > 0) {
      lastTime = segment[segment.length - 1].time;
      break;
    }
  }
  if (!lastTime) lastTime = record.startedAt;
  // A freshly resumed (still empty) segment must not count the paused time as missing fixes.
  if (record.segments.at(-1)?.length === 0 && Number.isFinite(resumedAt)) lastTime = Math.max(lastTime, resumedAt);
  if (!Number.isFinite(lastTime) || lastTime <= 0) return '';
  const elapsed = now - lastTime;
  if (elapsed <= STALE_FIX_MS) return '';
  const minutes = Math.floor(elapsed / 60_000);
  return `已 ${minutes} 分钟没有新的定位点，请到开阔处或检查定位与后台设置`;
}
