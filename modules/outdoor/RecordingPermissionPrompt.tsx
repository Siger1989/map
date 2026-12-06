import { createPortal } from 'react-dom';
import type { RecordingPermissionIssue, RecordingSetting } from './recordingSystem';

const PROMPT_LABELS: Record<RecordingPermissionIssue['key'], string> = {
  preciseLocation: '精确定位未允许',
  systemLocation: '系统定位已关闭',
  notifications: '记录通知已关闭',
  batteryUnrestricted: '电池优化未关闭',
  backgroundLocation: '后台定位未选始终允许',
  backgroundRestricted: '后台运行受限制',
  oemBackgroundKeepalive: '手机后台防冻结未确认',
};

export function RecordingPermissionPrompt({
  open,
  issues,
  onOpenSetting,
  onProceed,
  onCancel,
}: {
  open: boolean;
  issues: RecordingPermissionIssue[];
  onOpenSetting: (setting: RecordingSetting) => void;
  onProceed: () => void;
  onCancel: () => void;
}) {
  if (!open || issues.length === 0) return null;
  const content = (
    <div
      className="route-dialog-backdrop record-perm-backdrop"
      data-native-map-ui=""
      data-native-modal="true"
      onPointerDown={event => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <section
        className="route-dialog record-perm-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="记录权限提醒"
        onPointerDown={event => event.stopPropagation()}
      >
        <strong className="record-perm-title">权限不足，锁屏可能中断记录</strong>
        <ul className="record-perm-list">
          {issues.map(issue => (
            <li key={issue.key}>
              <div className="record-perm-item-copy">
                <span>{issue.label || PROMPT_LABELS[issue.key]}</span>
                {issue.hint && <small className="record-perm-hint">{issue.hint}</small>}
              </div>
              <button type="button" onClick={() => onOpenSetting(issue.setting)}>
                {issue.actionLabel}
              </button>
            </li>
          ))}
        </ul>
        <div className="record-perm-actions">
          <button type="button" onClick={onCancel}>取消</button>
          <button type="button" className="is-primary" onClick={onProceed}>仍然开始</button>
        </div>
      </section>
    </div>
  );
  const target = typeof document !== 'undefined'
    ? (document.querySelector('.observatory.home-map') ?? document.body)
    : null;
  return target ? createPortal(content, target) : content;
}
