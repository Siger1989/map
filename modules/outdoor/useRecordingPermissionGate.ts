import { useEffect, useMemo, useRef, useState } from 'react';
import {
  missingRecordingPermissions,
  readRecordingSystem,
  recordingSystem,
  RECORDING_SYSTEM_STATE_EVENT,
  type RecordingPermissionIssue,
  type RecordingSetting,
  type RecordingSystemState,
} from './recordingSystem';

type StartAction = 'start' | 'resume';

const promptedMissingSets = new Set<string>();

export function resetRecordingPermissionPromptSession() {
  promptedMissingSets.clear();
}

function missingSetKey(issues: RecordingPermissionIssue[]) {
  return issues.map(issue => issue.key).join(',');
}

export function useRecordingPermissionGate(command: (action: StartAction) => void) {
  const bridge = recordingSystem();
  const [systemState, setSystemState] = useState<RecordingSystemState | null>(readRecordingSystem);
  const [pendingAction, setPendingAction] = useState<StartAction | null>(null);
  const pendingActionRef = useRef<StartAction | null>(null);
  const commandRef = useRef(command);
  commandRef.current = command;

  const issues = useMemo(() => missingRecordingPermissions(systemState), [systemState]);

  useEffect(() => {
    if (!bridge) return;
    const sync = () => {
      const fresh = readRecordingSystem();
      setSystemState(fresh);
      if (pendingActionRef.current && fresh && missingRecordingPermissions(fresh).length === 0) {
        const action = pendingActionRef.current;
        pendingActionRef.current = null;
        setPendingAction(null);
        commandRef.current(action);
      }
    };
    sync();
    const onVisibility = () => {
      if (!document.hidden) sync();
    };
    window.addEventListener(RECORDING_SYSTEM_STATE_EVENT, sync);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener(RECORDING_SYSTEM_STATE_EVENT, sync);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [bridge]);

  const request = (action: StartAction) => {
    if (!bridge) {
      commandRef.current(action);
      return;
    }
    const fresh = readRecordingSystem();
    setSystemState(fresh);
    const currentIssues = missingRecordingPermissions(fresh);
    if (currentIssues.length === 0) {
      commandRef.current(action);
      return;
    }
    const hasCritical = currentIssues.some(issue => issue.critical);
    const key = missingSetKey(currentIssues);
    if (!hasCritical && promptedMissingSets.has(key)) {
      commandRef.current(action);
      return;
    }
    pendingActionRef.current = action;
    setPendingAction(action);
  };

  const rememberIfNonCritical = () => {
    const fresh = readRecordingSystem() ?? systemState;
    const currentIssues = missingRecordingPermissions(fresh);
    if (currentIssues.length > 0 && !currentIssues.some(issue => issue.critical)) {
      promptedMissingSets.add(missingSetKey(currentIssues));
    }
  };

  const proceed = () => {
    const action = pendingActionRef.current;
    if (!action) return;
    rememberIfNonCritical();
    pendingActionRef.current = null;
    setPendingAction(null);
    commandRef.current(action);
  };

  const cancel = () => {
    rememberIfNonCritical();
    pendingActionRef.current = null;
    setPendingAction(null);
  };

  const openSetting = (setting: RecordingSetting) => {
    bridge?.openSettings(setting);
    setSystemState(readRecordingSystem());
  };

  const acknowledgeOemKeepalive = () => {
    bridge?.acknowledgeOemKeepalive?.();
    setSystemState(readRecordingSystem());
  };

  return {
    bridge,
    systemState,
    issues,
    promptOpen: pendingAction !== null,
    request,
    proceed,
    cancel,
    openSetting,
    acknowledgeOemKeepalive,
  };
}
