export const OPEN_RECORDING_EVENT = 'shantu:open-recording';
export const RECORDING_SYSTEM_STATE_EVENT = 'shantu:recording-system-state';

export type RecordingSetting = 'permissions' | 'location' | 'notifications' | 'battery' | 'powerSaver' | 'backgroundLocation';

export type RecordingSystemState = {
  preciseLocation: boolean;
  systemLocation: boolean;
  notifications: boolean;
  batteryUnrestricted: boolean;
  batterySaver: boolean;
  backgroundRestricted: boolean;
  backgroundLocation?: boolean;
};

export type RecordingPermissionIssue = {
  key: 'preciseLocation' | 'systemLocation' | 'notifications' | 'batteryUnrestricted' | 'backgroundLocation' | 'backgroundRestricted';
  label: string;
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
    if (state.backgroundLocation === null) {
      const { backgroundLocation: _, ...rest } = state;
      return rest as RecordingSystemState;
    }
    return state;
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
  return issues;
}
