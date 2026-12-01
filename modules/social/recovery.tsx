import { useState, type FormEvent } from 'react';
import { exportSocialRecovery, importSocialRecovery } from './client';
import type { SocialPerson } from './avatar';

type Props = { profile?: SocialPerson; disabled: boolean; onImport: (verify: () => Promise<SocialPerson>) => Promise<boolean> };

export function RecoveryOptions({ profile, disabled, onImport }: Props) {
  const [oldCode, setOldCode] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [exported, setExported] = useState('');
  const [working, setWorking] = useState(false);
  const [feedback, setFeedback] = useState('');

  async function exportCode() {
    if (!profile) return;
    setWorking(true);
    setFeedback('');
    try { setExported(await exportSocialRecovery(profile.id)); }
    catch (failure) { setFeedback(failure instanceof Error ? failure.message : '恢复码导出失败。'); }
    finally { setWorking(false); }
  }

  async function copy() {
    try {
      const bridge = (window as Window & { GuanyunNative?: { clipboardWrite?(text: string): boolean } }).GuanyunNative;
      if (!bridge?.clipboardWrite?.(exported)) await navigator.clipboard.writeText(exported);
      setFeedback('恢复码已复制。');
    } catch { setFeedback('复制失败，请长按恢复码手动复制。'); }
  }

  async function restore(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const completed = await onImport(() => importSocialRecovery(recoveryCode, oldCode));
    if (completed) {
      setExported('');
      setRecoveryCode('');
      setOldCode('');
      setFeedback('');
    }
  }

  return <details className="friends-recovery" onToggle={event => {
    if (!event.currentTarget.open) { setExported(''); setRecoveryCode(''); setFeedback(''); }
  }}>
    <summary>账号恢复与备份</summary>
    {profile && <div className="friends-row">
      <button type="button" disabled={disabled || working} onClick={() => void exportCode()}>导出当前恢复码</button>
    </div>}
    {exported && <>
      <p>持有恢复码即可登录当前好友账号，请私下保存。</p>
      <div className="friends-row"><input readOnly aria-label="已导出的恢复码" value={exported} onFocus={event => event.currentTarget.select()} />
        <button type="button" onClick={() => void copy()}>复制恢复码</button>
        <button type="button" onClick={() => setExported('')}>隐藏</button></div>
    </>}
    <p>恢复旧账号需要先前导出的恢复码和旧好友码。只有好友码无法恢复。</p>
    <form className="friends-recovery-fields" onSubmit={restore}>
      <input aria-label="旧好友码" placeholder="旧好友码" value={oldCode} autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={12} onChange={event => setOldCode(event.target.value)} />
      <input aria-label="旧账号恢复码" placeholder="粘贴旧账号恢复码" type="password" autoComplete="off" value={recoveryCode} maxLength={128} onChange={event => setRecoveryCode(event.target.value)} />
      {profile && <small>核验成功后，此设备会切换到旧账号。</small>}
      <button type="submit" disabled={disabled || working || !/^[a-f0-9]{12}$/i.test(oldCode) || !recoveryCode.trim()}>核验并恢复</button>
    </form>
    {feedback && <p role="status">{feedback}</p>}
  </details>;
}
