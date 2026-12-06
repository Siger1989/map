export const OPEN_RECORDING_EVENT = 'shantu:open-recording';
export const RECORDING_SYSTEM_STATE_EVENT = 'shantu:recording-system-state';

export type RecordingSetting =
  | 'permissions'
  | 'location'
  | 'notifications'
  | 'battery'
  | 'powerSaver'
  | 'backgroundLocation'
  | 'backgroundKeepalive'
  | 'autostart';

export type RecordingSystemState = {
  preciseLocation: boolean;
  systemLocation: boolean;
  notifications: boolean;
  batteryUnrestricted: boolean;
  batterySaver: boolean;
  backgroundRestricted: boolean;
  backgroundLocation?: boolean;
  deviceBrand?: string;
  deviceBrandLabel?: string;
  oemKeepaliveRequired?: boolean;
  oemKeepaliveAcknowledged?: boolean;
  oemKeepaliveHint?: string;
  hasAutostartShortcut?: boolean;
  backgroundFreezeDetected?: boolean;
  backgroundFreezeAt?: number;
  backgroundFreezeGapSeconds?: number;
};

export type RecordingPermissionIssue = {
  key:
    | 'preciseLocation'
    | 'systemLocation'
    | 'notifications'
    | 'batteryUnrestricted'
    | 'backgroundLocation'
    | 'backgroundRestricted'
    | 'oemBackgroundKeepalive';
  label: string;
  hint?: string;
  actionLabel: string;
  setting: RecordingSetting;
  critical: boolean;
};

declare global {
  interface Window {
    ShantuRecordingSystem?: {
      state(): string;
      takeOpenRecording(): boolean;
      openSettings(setting: RecordingSetting): void;
      addTile(): void;
      acknowledgeOemKeepalive?(): void;
    };
  }
}

export function recordingSystem() {
  return typeof window !== 'undefined' ? window.ShantuRecordingSystem : undefined;
}

export function readRecordingSystem(): RecordingSystemState | null {
  try {
    const raw = recordingSystem()?.state();
    if (!raw) return null;
    const state = JSON.parse(raw);
    if (
      !state ||
      typeof state.preciseLocation !== 'boolean' ||
      typeof state.systemLocation !== 'boolean' ||
      typeof state.notifications !== 'boolean' ||
      typeof state.batteryUnrestricted !== 'boolean' ||
      typeof state.batterySaver !== 'boolean' ||
      typeof state.backgroundRestricted !== 'boolean' ||
      (state.backgroundLocation !== undefined &&
        state.backgroundLocation !== null &&
        typeof state.backgroundLocation !== 'boolean')
    )
      return null;
    const result: RecordingSystemState = {
      preciseLocation: state.preciseLocation,
      systemLocation: state.systemLocation,
      notifications: state.notifications,
      batteryUnrestricted: state.batteryUnrestricted,
      batterySaver: state.batterySaver,
      backgroundRestricted: state.backgroundRestricted,
    };
    if (typeof state.backgroundLocation === 'boolean') result.backgroundLocation = state.backgroundLocation;
    if (typeof state.deviceBrand === 'string') result.deviceBrand = state.deviceBrand;
    if (typeof state.deviceBrandLabel === 'string') result.deviceBrandLabel = state.deviceBrandLabel;
    if (typeof state.oemKeepaliveRequired === 'boolean') result.oemKeepaliveRequired = state.oemKeepaliveRequired;
    if (typeof state.oemKeepaliveAcknowledged === 'boolean') result.oemKeepaliveAcknowledged = state.oemKeepaliveAcknowledged;
    if (typeof state.oemKeepaliveHint === 'string') result.oemKeepaliveHint = state.oemKeepaliveHint;
    if (typeof state.hasAutostartShortcut === 'boolean') result.hasAutostartShortcut = state.hasAutostartShortcut;
    if (typeof state.backgroundFreezeDetected === 'boolean') result.backgroundFreezeDetected = state.backgroundFreezeDetected;
    if (typeof state.backgroundFreezeAt === 'number' && Number.isFinite(state.backgroundFreezeAt)) {
      result.backgroundFreezeAt = state.backgroundFreezeAt;
    }
    if (typeof state.backgroundFreezeGapSeconds === 'number' && Number.isFinite(state.backgroundFreezeGapSeconds)) {
      result.backgroundFreezeGapSeconds = state.backgroundFreezeGapSeconds;
    }
    return result;
  } catch {
    return null;
  }
}

export function missingRecordingPermissions(
  state: RecordingSystemState | null | undefined,
): RecordingPermissionIssue[] {
  if (!state) return [];
  const issues: RecordingPermissionIssue[] = [];
  if (state.preciseLocation === false) {
    issues.push({
      key: 'preciseLocation',
      label: '精确定位未允许',
      actionLabel: '去授权',
      setting: 'permissions',
      critical: true,
    });
  }
  if (state.systemLocation === false) {
    issues.push({
      key: 'systemLocation',
      label: '系统定位已关闭',
      actionLabel: '打开定位',
      setting: 'location',
      critical: true,
    });
  }
  if (state.notifications === false) {
    issues.push({
      key: 'notifications',
      label: '记录通知已关闭',
      actionLabel: '打开通知',
      setting: 'notifications',
      critical: false,
    });
  }
  if (state.batteryUnrestricted === false) {
    issues.push({
      key: 'batteryUnrestricted',
      label: '',
      actionLabel: '关闭电池优化',
      setting: 'battery',
      critical: false,
    });
  }
  if (state.backgroundLocation === false) {
    issues.push({
      key: 'backgroundLocation',
      label: '',
      actionLabel: '后台定位始终允许',
      setting: 'backgroundLocation',
      critical: false,
    });
  }
  if (state.backgroundRestricted === true) {
    issues.push({
      key: 'backgroundRestricted',
      label: '后台运行受限制',
      actionLabel: '应用设置',
      setting: 'permissions',
      critical: false,
    });
  }
  if (
    state.backgroundFreezeDetected === true ||
    (state.oemKeepaliveRequired === true && state.oemKeepaliveAcknowledged === false)
  ) {
    const label = state.backgroundFreezeDetected === true
      ? (typeof state.backgroundFreezeGapSeconds === 'number' && state.backgroundFreezeGapSeconds >= 60
        ? `检测到后台曾被冻结约 ${Math.max(1, Math.round(state.backgroundFreezeGapSeconds / 60))} 分钟`
        : '检测到后台记录曾被系统冻结')
      : `${state.deviceBrandLabel || '手机'}后台防冻结未确认`;
    issues.push({
      key: 'oemBackgroundKeepalive',
      label,
      hint: state.oemKeepaliveHint || '请在系统耗电管理中允许山兔后台运行，并开启自启动',
      actionLabel: '去设置防冻结',
      setting: 'backgroundKeepalive',
      critical: false,
    });
  }
  return issues;
}
