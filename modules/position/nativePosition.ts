import { positionFix, type PositionFix, type LocationMode } from './types.ts';

export type NativePositionBridge = {
  locate(mode: string): void;
  locationState(): string;
  stopLocation(): void;
  locationPermissionGranted?(): boolean;
};

export function canStartNativeStartupLocation(
  bridge: Partial<NativePositionBridge> | undefined,
) {
  try {
    return Boolean(
      bridge &&
        typeof bridge.locate === 'function' &&
        typeof bridge.locationState === 'function' &&
        typeof bridge.stopLocation === 'function' &&
        bridge.locationPermissionGranted?.() === true,
    );
  } catch {
    return false;
  }
}

function decodeNativePositionState(state: Record<string, any> | null | undefined, now = Date.now()) {
  let fix: PositionFix | null = null;
  if (state?.fix && ['gps', 'network'].includes(state.fix.source)) {
    const value = positionFix({
      coords: state.fix,
      timestamp: state.fix.timestamp,
    } as GeolocationPosition);
    if (
      value &&
      value.timestamp <= now + 5000 &&
      now - value.timestamp <= 30000
    )
      fix = { ...value, source: state.fix.source,
        ...(Number.isFinite(state.fix.mslAltitudeMeters) && Number.isFinite(state.fix.mslAltitudeAccuracyMeters) &&
          state.fix.mslAltitudeAccuracyMeters > 0 && state.fix.mslAltitudeAccuracyMeters <= 30 ? { mslAltitudeMeters: state.fix.mslAltitudeMeters } : {}),
        ...(typeof state.fix.headingAccuracy === 'number' && Number.isFinite(state.fix.headingAccuracy) && state.fix.headingAccuracy >= 0 ? { headingAccuracy: state.fix.headingAccuracy } : {}) };
  }
  return {
    fix,
    error:
      typeof state?.error === 'string' && state.error
        ? state.error
        : state?.fix && !fix
          ? '位置已过期，正在等待新的定位结果'
          : '',
  };
}

export function readNativePosition(raw: string, now = Date.now()) {
  return decodeNativePositionState(JSON.parse(raw), now);
}

/** The activity owns permission/lifecycle; the hook owns this foreground subscription. */
export function watchNativePosition(
  bridge: NativePositionBridge,
  mode: LocationMode,
  onFix: (fix: PositionFix) => void,
  onError: (error: string) => void,
) {
  let previous = '',
    previousError = '',
    lastRaw = '',
    lastParsed: Record<string, any> | null = null,
    stopped = false;
  bridge.locate(mode);
  const update = () => {
    if (stopped) return;
    try {
      const raw = bridge.locationState();
      // Reuse parsed snapshot across 250ms polls when bridge JSON is unchanged,
      // while still evaluating timestamp freshness against Date.now().
      if (raw !== lastRaw) {
        lastParsed = JSON.parse(raw);
        lastRaw = raw;
      }
      const state = lastParsed;
      // The UI command is asynchronous; ignore the previous mode's snapshot.
      if (!state || state.mode !== mode) return;
      const result = decodeNativePositionState(state);
      if (result.fix && raw !== previous) {
        onFix(result.fix);
        previous = raw;
      }
      if (result.error !== previousError) {
        onError(result.error);
        previousError = result.error;
      }
    } catch {
      lastRaw = '';
      lastParsed = null;
      if (previousError !== '定位读取失败，请重新定位') {
        previousError = '定位读取失败，请重新定位';
        onError(previousError);
      }
    }
  };
  update();
  const timer = setInterval(update, 250);
  return () => {
    stopped = true;
    clearInterval(timer);
    bridge.stopLocation();
  };
}
