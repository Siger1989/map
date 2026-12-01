import { useCallback, useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { canStartNativeStartupLocation, type NativePositionBridge } from '../position/nativePosition';
import type { PositionFix } from '../position/types';
import { AvatarImage, type SocialPerson } from './avatar';
import { callSocial, nativeSocialSender, SocialRequestError, startNativeSharing } from './client';
import { TEAM_FIX_FRESH_MS } from './teamMapLayout';

type Person = SocialPerson;
type Membership = { teamId: string | null; members: Person[]; incoming: Person[]; outgoing: Person[] };
type TeamFix = Person & { lng: number; lat: number; time: number; expiresAt: number };
type Snapshot = { teamId: string | null; locations: TeamFix[]; enabled: boolean; grantToken: string | null; expiresAt: number; consentNonce?: string; myFixTime?: number | null };
type TeamAction = 'teamInvite' | 'teamJoin' | 'teamDecline' | 'teamLeave';
const empty: Snapshot = { teamId: null, locations: [], enabled: false, grantToken: null, expiresAt: 0 };
const interval = 30_000;

function changePendingPreference(id: string, value?: boolean) {
  try {
    const key = `shantu-location-switch-pending:${id}`;
    if (value === undefined) localStorage.removeItem(key);
    else localStorage.setItem(key, value ? 'on' : 'off');
  } catch { /* The live hook still preserves the pending switch while open. */ }
}

function pendingPreference(id: string) {
  try {
    const value = localStorage.getItem(`shantu-location-switch-pending:${id}`);
    return value === 'off' ? false : undefined;
  } catch { return undefined; }
}

export function fixTime(time: number) {
  return new Date(time).toLocaleString('zh-CN', {
    month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  });
}

function shareableFix(value: PositionFix | null) {
  if (!value || value.provider === 'ip' || value.source !== 'gps' ||
      !Number.isFinite(value.accuracy) || value.accuracy < 0 || value.accuracy > 80 ||
      value.timestamp > Date.now() + 5000 || Date.now() - value.timestamp > 90_000) return undefined;
  return { lng: value.coordinates[0], lat: value.coordinates[1], time: value.timestamp, accuracy: value.accuracy };
}

function nativePositionBridge() {
  return (window as Window & { GuanyunNative?: Partial<NativePositionBridge> }).GuanyunNative;
}

function stopNative() {
  try { nativeSocialSender()?.stop(); }
  catch { /* A bridge failure cannot delay revoking the cloud grant. */ }
}

function scopedLocations(data: Snapshot, team: Membership, self: string): Snapshot {
  if (!team.teamId || data.teamId !== team.teamId) return empty;
  const now = Date.now();
  const peers = new Set(team.members.filter(member => member.id !== self).map(member => member.id));
  return {
    ...data,
    locations: data.locations.filter(point => peers.has(point.id) && point.expiresAt > now),
    grantToken: data.enabled && peers.size && data.expiresAt > now ? data.grantToken : null,
  };
}

export function useTeammates(open: boolean, position: PositionFix | null, locate: () => void) {
  const [self, setSelf] = useState('');
  const [membership, setMembership] = useState<Membership>();
  const [watchMembership, setWatchMembership] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [snapshot, setSnapshot] = useState<Snapshot>(empty);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [nativeNotice, setNativeNotice] = useState('');
  const verified = useRef<Membership | undefined>(undefined);
  const lastTeamId = useRef<string | null>(null);
  const latest = useRef(snapshot);
  const fix = useRef(position);
  const locationSession = useRef('');
  fix.current = position;
  const requestFix = useRef(locate);
  requestFix.current = locate;
  const awaitingPreference = useRef<boolean | undefined>(undefined);
  const identity = useRef('');
  const refreshAfterPoll = useRef(false);
  const currentPoll = useRef<() => Promise<void>>(async () => {});
  const polling = useRef(false);
  const changing = useRef(false);
  const generation = useRef(0);
  const revokedAt = useRef(0);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const saveLocations = useCallback((next: Snapshot) => {
    if (!alive.current) return;
    latest.current = next;
    setSnapshot(next);
  }, []);

  const saveMembership = useCallback((response: Membership) => {
    const next = response.teamId && response.members.some(person => person.id === self)
      ? response : { ...response, teamId: null, members: [] };
    if (next.members.length < 2 || (lastTeamId.current && lastTeamId.current !== next.teamId)) {
      stopNative();
      setNativeNotice('');
    }
    lastTeamId.current = next.teamId;
    verified.current = next;
    saveLocations(scopedLocations(latest.current, next, self));
    setMembership(next);
    setWatchMembership(!!next.teamId);
    return next;
  }, [self, saveLocations]);

  const acceptLocations = useCallback(async (data: Snapshot, roster: Membership, current: () => boolean) => {
    if (!current()) return;
    if (typeof data.enabled !== 'boolean') throw new Error('队伍位置服务需要更新。');
    if (data.teamId !== roster.teamId) {
      stopNative();
      saveLocations(empty);
      setNativeNotice('');
      verified.current = undefined;
      setMembership(undefined);
      return;
    }
    const next = scopedLocations(data, roster, self);
    saveLocations(next);
    setEnabled(awaitingPreference.current ?? data.enabled);
    if (!next.enabled || !next.teamId || !next.grantToken || awaitingPreference.current === false) {
      locationSession.current = '';
      stopNative();
      setNativeNotice('');
      return;
    }
    const sender = nativeSocialSender();
    if (!sender) {
      if (locationSession.current !== next.grantToken) {
        locationSession.current = next.grantToken;
        const native = nativePositionBridge();
        const allowed = native ? canStartNativeStartupLocation(native)
          : await navigator.permissions?.query({ name: 'geolocation' }).then(result => result.state === 'granted').catch(() => false);
        if (allowed && current()) requestFix.current();
      }
      return;
    }
    if (sender.active(next.teamId, next.grantToken)) return;
    if (!canStartNativeStartupLocation(nativePositionBridge())) {
      setNativeNotice('允许系统定位后即可上传。');
      return;
    }
    try {
      const notice = await startNativeSharing(next.expiresAt, next.teamId, next.grantToken, current);
      if (current()) {
        setNativeNotice(notice);
        if (notice && locationSession.current !== next.grantToken) {
          locationSession.current = next.grantToken;
          requestFix.current();
        }
      }
    } catch {
      if (current()) setNativeNotice('后台定位尚未启动，当前仅在前台更新');
    }
  }, [self, saveLocations]);

  const onReady = useCallback((profile?: Person) => {
    const id = profile?.id ?? '';
    if (identity.current === id) return;
    identity.current = id;
    generation.current++;
    stopNative();
    verified.current = undefined;
    lastTeamId.current = null;
    setMembership(undefined);
    setWatchMembership(false);
    setNativeNotice('');
    saveLocations(empty);
    const pending = id ? pendingPreference(id) : undefined;
    awaitingPreference.current = pending;
    setEnabled(false);
    setSelf(id);
  }, [saveLocations]);
  const active = open || watchMembership || membership === undefined;
  useEffect(() => {
    const expiries = snapshot.locations.map(point => point.expiresAt);
    if (snapshot.grantToken) expiries.push(snapshot.expiresAt);
    if (!expiries.length || !membership) return;
    const timer = window.setTimeout(() => {
      if (latest.current.grantToken && latest.current.expiresAt <= Date.now()) {
        stopNative();
        setNativeNotice('');
      }
      saveLocations(scopedLocations(latest.current, membership, self));
    }, Math.min(...expiries) - Date.now() + 5);
    return () => window.clearTimeout(timer);
  }, [snapshot, membership, self, saveLocations]);

  const poll = useCallback(async function refresh(): Promise<void> {
    if (!self || polling.current || changing.current || document.hidden) return;
    const previous = verified.current;
    if (previous) {
      const pruned = scopedLocations(latest.current, previous, self);
      if (latest.current.grantToken && !pruned.grantToken) stopNative();
      if (pruned.locations.length !== latest.current.locations.length || pruned.grantToken !== latest.current.grantToken) saveLocations(pruned);
    }
    const revision = generation.current;
    const current = () => alive.current && revision === generation.current;
    polling.current = true;
    let confirmedRoster = false;
    try {
      const status = await callSocial<Membership>('team');
      if (!current()) return;
      const roster = saveMembership(status);
      confirmedRoster = true;
      const pending = awaitingPreference.current;
      if (roster.teamId || pending !== undefined) {
        const base = { teamPolicy: true, teamId: roster.teamId };
        const token = latest.current.grantToken;
        const bridge = nativePositionBridge();
        const permitted = !bridge || canStartNativeStartupLocation(bridge);
        // Native active only proves the service started. A real foreground GPS fix can
        // still reach the server when the native uploader is waiting for its first fix.
        const myFix = permitted && pending === undefined && roster.teamId && token
          ? shareableFix(fix.current) : undefined;
        const newer = myFix && myFix.time > Math.max(revokedAt.current, latest.current.myFixTime ?? 0);
        let locations: Snapshot;
        try {
          locations = await callSocial<Snapshot>('locations', pending !== undefined ? { ...base, enabled: pending }
            : newer ? { ...base, grantToken: token, source: 'gps', fix: myFix } : base);
        } catch (failure) {
          if (!current()) return;
          if (!(failure instanceof SocialRequestError) || failure.code !== 'LOCATION_GRANT_INACTIVE') throw failure;
          stopNative();
          saveLocations({ ...latest.current, grantToken: null, expiresAt: 0 });
          locations = await callSocial<Snapshot>('locations', base);
        }
        if (!current()) return;
        if (pending !== undefined && locations.enabled === pending) {
          awaitingPreference.current = undefined;
          changePendingPreference(self);
        }
        await acceptLocations(locations, roster, current);
      }
      if (current()) setError('');
    } catch (failure) {
      if (current()) {
        if (!confirmedRoster) {
          verified.current = undefined;
          saveLocations(empty);
          setMembership(undefined);
        }
        setError(awaitingPreference.current === false ? '本机已停止上传，联网后会同步关闭设置。'
          : !confirmedRoster && lastTeamId.current ? '队伍身份暂未确认，位置已隐藏。'
            : failure instanceof Error ? failure.message : '队伍位置尚未同步。');
      }
    } finally {
      polling.current = false;
      if (refreshAfterPoll.current) {
        refreshAfterPoll.current = false;
        if (alive.current) void currentPoll.current();
      }
    }
  }, [self, saveLocations, saveMembership, acceptLocations]);
  currentPoll.current = poll;

  useEffect(() => {
    if (!self || !active) return;
    const refresh = () => void poll();
    refresh();
    const timer = window.setInterval(refresh, interval);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    window.addEventListener('online', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('online', refresh);
    };
  }, [self, active, poll]);

  const beginChange = () => {
    if (changing.current) return false;
    changing.current = true;
    generation.current++;
    setBusy(true);
    setError('');
    return true;
  };
  const endChange = () => {
    changing.current = false;
    if (alive.current) {
      setBusy(false);
      if (polling.current) refreshAfterPoll.current = true;
      else void poll();
    }
  };

  async function changeTeam(action: TeamAction, peer?: string) {
    if (!self || !beginChange()) return false;
    const revision = generation.current;
    const reset = action === 'teamJoin' || action === 'teamLeave';
    if (reset) {
      revokedAt.current = Date.now();
      stopNative();
      setEnabled(false);
      setNativeNotice('');
      verified.current = undefined;
      saveLocations(empty);
      setMembership(undefined);
    }
    try {
      const next = await callSocial<Membership>(action, peer ? { peer } : {});
      if (!alive.current || revision !== generation.current) return false;
      saveMembership(next);
      return true;
    } catch (failure) {
      if (alive.current && revision === generation.current) setError(failure instanceof Error ? failure.message : '队伍操作失败，请重试。');
      return false;
    } finally { endChange(); }
  }

  async function changeSharing(value: boolean) {
    const roster = verified.current;
    const consentNonce = latest.current.consentNonce;
    if (!roster?.teamId || (value && !consentNonce) || !beginChange()) return;
    const revision = generation.current;
    const current = () => alive.current && revision === generation.current;
    if (!value) {
      awaitingPreference.current = false;
      changePendingPreference(self, false);
      setEnabled(false);
      revokedAt.current = Date.now();
      stopNative();
      saveLocations({ ...latest.current, enabled: false, grantToken: null, expiresAt: 0 });
      setNativeNotice('');
    }
    try {
      if (value && !shareableFix(fix.current)) requestFix.current();
      const next = await callSocial<Snapshot>('locations', {
        teamPolicy: true, teamId: roster.teamId, enabled: value, ...(value ? { consentVersion: 1, consentNonce } : {}),
      });
      if (!current()) return;
      if (next.enabled === value) {
        awaitingPreference.current = undefined;
        changePendingPreference(self);
      }
      await acceptLocations(next, roster, current);
    } catch (failure) {
      if (current()) setError(value ? failure instanceof Error ? failure.message : '分享设置尚未同步。'
        : '本机已停止上传，联网后会同步关闭设置。');
    } finally { endChange(); }
  }

  useEffect(() => {
    if (!enabled || !snapshot.grantToken || snapshot.myFixTime || !shareableFix(position)) return;
    void poll();
  }, [enabled, snapshot.grantToken, snapshot.myFixTime, position?.timestamp, poll]);

  return { self, membership, snapshot, enabled, error, nativeNotice, busy, changeSharing, changeTeam, onReady,
    refresh: poll, hasFix: !!shareableFix(position) };
}

type Team = ReturnType<typeof useTeammates>;
type ViewTeamPoint = (point: TeamFix) => void;

export function TeamLocationControl({ peer, team, onView, showError }: {
  peer: Person; team: Team; onView: ViewTeamPoint; showError?: boolean;
}) {
  if (!team.membership?.teamId || peer.id === team.self || !team.membership.members.some(member => member.id === peer.id)) return null;
  const point = team.snapshot.locations.find(item => item.id === peer.id && item.expiresAt > Date.now());
  if (!point && !(showError && team.error)) return null;
  return <div className="team-location-control">
    {point && <button type="button" className="team-point" onClick={() => { if (point.expiresAt > Date.now()) onView(point); }}><AvatarImage person={point} />最后位置 <time dateTime={new Date(point.time).toISOString()}>{fixTime(point.time)}</time></button>}
    {showError && team.error && <small role="status">{team.error}</small>}
  </div>;
}

export function TeamPanel({ friends, team, onView, onChat, colors, onTeamChat }: {
  friends: Person[]; team: Team; onView: ViewTeamPoint; onChat: (person: Person) => void;
  colors: ReadonlyMap<string, string>; onTeamChat: (teamId: string) => void;
}) {
  const [invite, setInvite] = useState('');
  const [confirmLeave, setConfirmLeave] = useState(false);
  const status = team.membership;
  const members = status?.members ?? [];
  const candidates = friends.filter(friend => !members.some(member => member.id === friend.id) &&
    !status?.outgoing.some(person => person.id === friend.id));
  async function inviteFriend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (invite && await team.changeTeam('teamInvite', invite)) setInvite('');
  }
  return <>
    {!status && !team.error && <p className="friends-muted" role="status">正在同步队伍…</p>}
    {team.error && <div className="friends-row"><p role="alert">{team.error}</p><button type="button" disabled={team.busy} onClick={() => void team.refresh()}>刷新队伍</button></div>}
    {status && <>
      {status.teamId ? <>
        <div className="team-master-share">
          <button type="button" role="switch" aria-label="共享我的位置" aria-checked={team.enabled} disabled={team.busy || (!team.enabled && !team.snapshot.consentNonce)}
            aria-describedby="team-sharing-audience"
            onClick={() => void team.changeSharing(!team.enabled)}>
            <span>共享我的位置</span><span aria-hidden="true" className="team-switch-track" />
          </button>
          <small id="team-sharing-audience">开启后，本队成员（含后来加入者）可看到你的头像、GPS 位置和时间。后台也可每 30 秒更新，关闭或退队后停止。</small>
          {team.enabled && !team.hasFix && <small>等待设备 GPS 定位</small>}
          {team.enabled && team.hasFix && !team.snapshot.myFixTime && <small>已获得 GPS，等待服务器确认</small>}
          {team.enabled && team.snapshot.myFixTime && <small>服务器收到 {fixTime(team.snapshot.myFixTime)}
            {Date.now() - team.snapshot.myFixTime > TEAM_FIX_FRESH_MS ? ' · 最后位置' : ''}</small>}
          {team.enabled && team.nativeNotice && <small>{team.nativeNotice}</small>}
        </div>
        <div className="friends-row"><h3>队伍成员 · {members.length} 人</h3>
          <button type="button" onClick={() => onTeamChat(status.teamId!)}>队伍聊天</button>
        </div>
        {members.map(person => <div className="team-member" key={person.id}>
          <div className="friends-row social-team-person" style={{ '--team-color': colors.get(person.id) } as CSSProperties}>
            {person.id === team.self ? <AvatarImage person={person} /> : <button type="button" className="social-team-person"
              aria-label={`私聊 ${person.name}`} onClick={() => onChat(person)}><AvatarImage person={person} /></button>}
            <span className="friends-person">{person.name}{person.id === team.self ? '（我）' : ''}<small>{person.id}</small></span></div>
          <TeamLocationControl peer={person} team={team} onView={onView} />
        </div>)}
        {confirmLeave ? <div className="friends-row team-leave">
          <small>退出后会停止队内共享。</small>
          <button type="button" disabled={team.busy} onClick={() => { setConfirmLeave(false); void team.changeTeam('teamLeave'); }}>确认退出</button>
          <button type="button" onClick={() => setConfirmLeave(false)}>取消</button>
        </div> : <button type="button" className="team-leave" disabled={team.busy} onClick={() => setConfirmLeave(true)}>退出队伍</button>}
      </> : <p className="friends-muted">尚未加入队伍。邀请好友可创建队伍。</p>}
      <form className="friends-row friends-marker-picker" onSubmit={inviteFriend}>
        <select aria-label="选择邀请的好友" value={invite} onChange={event => setInvite(event.target.value)}>
          <option value="">{candidates.length ? '选择好友' : '暂无可邀请的好友'}</option>
          {candidates.map(person => <option key={person.id} value={person.id}>{person.name} · {person.id}</option>)}
        </select>
        <button type="submit" disabled={team.busy || !invite || !candidates.some(person => person.id === invite)}>邀请入队</button>
      </form>
      {!!status.incoming.length && <>
        <h3>收到的组队邀请</h3>
        {status.incoming.map(person => <div key={person.id} className="friends-row">
          <AvatarImage person={person} />
          <span className="friends-person">{person.name}<small>{person.id}</small></span>
          <button type="button" disabled={team.busy || !!status.teamId} aria-label={`接受 ${person.name} 的组队邀请`} onClick={() => void team.changeTeam('teamJoin', person.id)}>加入</button>
          <button type="button" disabled={team.busy} aria-label={`拒绝 ${person.name} 的组队邀请`} onClick={() => void team.changeTeam('teamDecline', person.id)}>拒绝</button>
        </div>)}
        {status.teamId && <small>退出当前队伍后可接受新邀请。</small>}
      </>}
      {!!status.outgoing.length && <>
        <h3>等待对方入队</h3>
        {status.outgoing.map(person => <span key={person.id} className="friends-person">{person.name}<small>{person.id}</small></span>)}
      </>}
    </>}
  </>;
}
