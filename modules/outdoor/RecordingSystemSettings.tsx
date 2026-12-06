import { useEffect, useState } from 'react';
import { readRecordingSystem, recordingSystem, RECORDING_SYSTEM_STATE_EVENT } from './recordingSystem';

export function RecordingSystemSettings() {
  const bridge = recordingSystem();
  const [expanded, setExpanded] = useState(false);
  const [state, setState] = useState(readRecordingSystem);

  useEffect(() => {
    if (!bridge || !expanded) return;
    const sync = () => setState(readRecordingSystem());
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
  }, [bridge, expanded]);

  if (!bridge) return null;
  return <details className="record-function-group record-group-system" open={expanded}
    onToggle={event => setExpanded(event.currentTarget.open)}>
    <summary>后台记录与快捷按钮</summary>
    <div className="record-system-settings">
      {!state && <small role="status">正在读取安卓设置…</small>}
      <div><span>精确定位{state ? state.preciseLocation ? ' · 已允许' : ' · 待授权' : ''}</span>
        <button type="button" onClick={() => bridge.openSettings('permissions')}>应用权限</button></div>
      {state?.systemLocation === false && <div><span>系统定位 · 已关闭</span>
        <button type="button" onClick={() => bridge.openSettings('location')}>系统定位</button></div>}
      {typeof state?.backgroundLocation === 'boolean' && <div><span>后台定位{state.backgroundLocation ? ' · 始终允许' : ' · 仅使用时'}</span>
        <button type="button" onClick={() => bridge.openSettings('backgroundLocation')}>去设置</button></div>}
      <div><span>记录通知{state ? state.notifications ? ' · 已开启' : ' · 已关闭' : ''}</span>
        <button type="button" onClick={() => bridge.openSettings('notifications')}>通知设置</button></div>
      <div><span>电池优化{state ? state.batteryUnrestricted ? ' · 不优化' : ' · 优化中' : ''}</span>
        <button type="button" onClick={() => bridge.openSettings('battery')}>{state && !state.batteryUnrestricted ? '关闭电池优化' : '电池设置'}</button></div>
      {state?.batterySaver && <div><span>系统省电模式 · 已开启</span>
        <button type="button" onClick={() => bridge.openSettings('powerSaver')}>省电设置</button></div>}
      {state?.backgroundRestricted && <div><span>后台运行 · 受限制</span>
        <button type="button" onClick={() => bridge.openSettings('permissions')}>应用设置</button></div>}
      <small>锁屏断记录时：关闭电池优化、后台定位选「始终允许」，并在手机管家里允许山兔后台活动/自启动。</small>
      <button type="button" onClick={() => bridge.addTile()}>添加「轨迹记录」到下拉快捷设置</button>
    </div>
  </details>;
}
