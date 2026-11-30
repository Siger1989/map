import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import type { PositionFix } from '../position/types';
import { callSocial, nativeSocialSender, SocialRequestError, startNativeSharing } from './client';

type Person = { id: string; name: string };
type Membership = { teamId: string | null; members: Person[]; incoming: Person[]; outgoing: Person[] };
type TeamFix = { id: string; name: string; lng: number; lat: number; time: number; expiresAt: number };
type Snapshot = { teamId: string | null; locations: TeamFix[]; shareWith: string[]; expiresAt: number };
type TeamAction = 'teamInvite' | 'teamJoin' | 'teamDecline' | 'teamLeave';
const solo: Membership = { teamId: null, members: [], incoming: [], outgoing: [] };
const empty: Snapshot = { teamId: null, locations: [], shareWith: [], expiresAt: 0 };
const interval = 30_000;

export function fixTime(time: number) {
  return new Date(time).toLocaleString('zh-CN', {
    month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  });
}

function shareableFix(value: PositionFix | null) {
  if (!value || value.provider === 'ip' || value.source === 'network' ||
      !Number.isFinite(value.accuracy) || value.accuracy < 0 || value.accuracy > 80 ||
      value.timestamp > Date.now() + 5000 || Date.now() - value.timestamp > 90_000) return undefined;
  return { lng: value.coordinates[0], lat: value.coordinates[1], time: value.timestamp };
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
    shareWith: data.expiresAt > now ? data.shareWith.filter(id => peers.has(id)) : [],
  };
}

export function useTeammates(open: boolean, position: PositionFix | null, locate: () => void) {
  const [self, setSelf] = useState('');
  const [membership, setMembership] = useState<Membership>();
  const [watchMembership, setWatchMembership] = useState(false);
  const verified = useRef<Membership | undefined>(undefined);
  const lastTeamId = useRef<string | null>(null);
  const [snapshot, setSnapshot] = useState<Snapshot>(empty);
  const latest = useRef(snapshot);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [nativeNotice, setNativeNotice] = useState('');
  const fix = useRef(position);
  fix.current = position;
  const requestFix = useRef(locate);
  requestFix.current = locate;
  const polling = useRef(false);
  const changing = useRef(false);
  const generation = useRef(0);
  const paused = useRef(false);
  const revokedAt = useRef(0);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const saveLocations = useCallback((next: Snapshot) => {
    if (!alive.current) return;
    latest.current = next;
    setSnapshot(next);
  }, []);

  const saveMembership = useCallback((response: Membership) => {
    // Peers are authorized only by a roster that also contains this device.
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

  const onReady = useCallback((profile: Person) => setSelf(profile.id), []);
  const active = open || watchMembership;
  useEffect(() => {
    const expiries = snapshot.locations.map(point => point.expiresAt);
    if (snapshot.shareWith.length) expiries.push(snapshot.expiresAt);
    if (!expiries.length || !membership) return;
    const timer = window.setTimeout(() => {
      if (latest.current.shareWith.length && latest.current.expiresAt <= Date.now()) {
        stopNative();
        setNativeNotice('');
      }
      saveLocations(scopedLocations(latest.current, membership, self));
    }, Math.min(...expiries) - Date.now() + 5);
    return () => window.clearTimeout(timer);
  }, [snapshot, membership, self, saveLocations]);
  const poll = useCallback(async () => {
    if (!self || polling.current || changing.current || document.hidden) return;
    const previous = verified.current;
    if (previous) {
      const pruned = scopedLocations(latest.current, previous, self);
      if (pruned.shareWith.length !== latest.current.shareWith.length && !pruned.shareWith.length) {
        stopNative();
        setNativeNotice('');
      }
      if (pruned.locations.length !== latest.current.locations.length || pruned.shareWith.length !== latest.current.shareWith.length) {
        saveLocations(pruned);
      }
    }
    const revision = generation.current;
    const current = () => alive.current && revision === generation.current;
    polling.current = true;
    let confirmedRoster = false;
    try {
      const status = await callSocial<Membership>('team');
      if (!current()) return;
      const next = saveMembership(status);
      confirmedRoster = true;
      if (next.teamId && next.members.length > 1) {
        const myFix = !paused.current && latest.current.shareWith.length && !nativeSocialSender()?.active()
          ? shareableFix(fix.current) : undefined;
        const update = myFix && myFix.time > revokedAt.current ? { fix: myFix, teamId: next.teamId } : {};
        let locations: Snapshot;
        try {
          locations = await callSocial<Snapshot>('locations', update);
        } catch (failure) {
          if (!current()) return;
          if (!(failure instanceof SocialRequestError) || failure.code !== 'LOCATION_GRANT_INACTIVE') throw failure;
          stopNative();
          saveLocations({ ...latest.current, shareWith: [], expiresAt: 0 });
          setNativeNotice('');
          locations = await callSocial<Snapshot>('locations');
        }
        if (!current()) return;
        if (locations.teamId !== next.teamId) {
          // The roster and location reads crossed a leave or join on another client.
          stopNative();
          saveLocations(empty);
          setNativeNotice('');
          verified.current = undefined;
          setMembership(undefined);
          return;
        }
        saveLocations(scopedLocations(locations, next, self));
      }
      if (!paused.current) setError('');
    } catch (failure) {
      if (current()) {
        if (!confirmedRoster) {
          const hadTeam = !!lastTeamId.current;
          verified.current = undefined;
          saveLocations(empty);
          setMembership(undefined);
          setError(hadTeam ? '队伍身份暂未确认，位置已隐藏。' : failure instanceof Error ? failure.message : '队伍连接失败，请重试。');
        } else {
          setError('队友位置暂未同步，保留仍有效的最后定位时间。');
        }
      }
    } finally { polling.current = false; }
  }, [self, saveLocations, saveMembership]);

  useEffect(() => {
    if (!self || !active) return;
    void poll();
    const timer = window.setInterval(poll, interval);
    const refresh = () => void poll();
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
    if (alive.current) setBusy(false);
  };

  async function changeTeam(action: TeamAction, peer?: string) {
    if (!self || !beginChange()) return false;
    const reset = action === 'teamJoin' || action === 'teamLeave';
    if (reset) {
      revokedAt.current = Date.now();
      stopNative();
      paused.current = true;
      setNativeNotice('');
      verified.current = undefined;
      saveLocations(empty);
      setMembership(solo);
    }
    try {
      const next = await callSocial<Membership>(action, peer ? { peer } : {});
      if (!alive.current) return false;
      saveMembership(next);
      if (reset) {
        revokedAt.current = Date.now();
        paused.current = false;
      }
      return true;
    } catch (failure) {
      if (alive.current) setError(failure instanceof Error ? failure.message : '队伍操作失败，请重试。');
      return false;
    } finally { endChange(); }
  }

  async function toggle(peer: string) {
    const roster = verified.current;
    if (!roster?.teamId || peer === self || !roster.members.some(person => person.id === peer) || !beginChange()) return;
    const recipients = scopedLocations(latest.current, roster, self).shareWith;
    const removing = recipients.includes(peer);
    const nextPeers = removing ? recipients.filter(id => id !== peer) : [...recipients, peer];
    paused.current = true;
    if (removing) stopNative();
    try {
      if (!removing) requestFix.current();
      const myFix = removing ? undefined : shareableFix(fix.current);
      const initialFix = myFix && myFix.time > revokedAt.current ? { fix: myFix } : {};
      const teamId = roster.teamId;
      const response = await callSocial<Snapshot>('locations', nextPeers.length
        ? { teamId, shareWith: nextPeers, ...initialFix } : { teamId, stop: true });
      if (removing && !nextPeers.length) revokedAt.current = Date.now();
      if (!alive.current) return;
      if (response.teamId !== teamId) {
        saveLocations(empty);
        stopNative();
        verified.current = undefined;
        setMembership(undefined);
        setError('队伍已变更，请重新打开队伍。');
        setNativeNotice('');
        return;
      }
      const next = scopedLocations(response, roster, self);
      paused.current = false;
      saveLocations(next);
      if (next.shareWith.length) {
        try { setNativeNotice(await startNativeSharing(next.expiresAt)); }
        catch { setNativeNotice('后台定位尚未启动，当前仅在前台更新'); }
      } else setNativeNotice('');
    } catch (failure) {
      if (alive.current) setError(removing ? '停止共享尚未同步，已暂停上传。联网后请重试。'
        : failure instanceof Error ? failure.message : '开启共享失败，请重试');
      if (!removing) paused.current = false;
    } finally { endChange(); }
  }

  return { self, membership, snapshot, error, nativeNotice, busy, toggle, changeTeam, onReady,
    refresh: poll, hasFix: !!shareableFix(position) };
}

type Team = ReturnType<typeof useTeammates>;
type ViewTeamPoint = (point: TeamFix) => void;

export function TeamLocationControl({ peer, team, onView, showError }: {
  peer: Person; team: Team; onView: ViewTeamPoint; showError?: boolean;
}) {
  if (!team.membership?.teamId || peer.id === team.self || !team.membership.members.some(member => member.id === peer.id)) return null;
  const point = team.snapshot.locations.find(item => item.id === peer.id && item.expiresAt > Date.now());
  const sharing = team.snapshot.expiresAt > Date.now() && team.snapshot.shareWith.includes(peer.id);
  return <div className="team-location-control">
    <button type="button" disabled={team.busy} aria-pressed={sharing} onClick={() => void team.toggle(peer.id)}>
      {sharing ? '停止共享位置' : '共享位置 4 小时'}
    </button>
    {point && <button type="button" onClick={() => { if (point.expiresAt > Date.now()) onView(point); }}>最后位置 <time dateTime={new Date(point.time).toISOString()}>{fixTime(point.time)}</time></button>}
    {sharing && !team.hasFix && <small>等待设备 GPS 定位</small>}
    {sharing && team.nativeNotice && <small>{team.nativeNotice}</small>}
    {showError && team.error && <small role="status">{team.error}</small>}
  </div>;
}

export function TeamPanel({ friends, team, onView }: { friends: Person[]; team: Team; onView: ViewTeamPoint }) {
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
        <h3>队伍成员 · {members.length} 人</h3>
        {members.map(person => <div className="team-member" key={person.id}>
          <span className="friends-person">{person.name}{person.id === team.self ? '（我）' : ''}<small>{person.id}</small></span>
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
