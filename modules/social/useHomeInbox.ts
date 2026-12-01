import { useCallback, useEffect, useMemo, useState } from 'react';
import { callSocial, localSocialIdentityKey, watchSocialIdentity } from './client';
import { CONVERSATION_ACTIVITY, conversationKey, type ChatScope, type ConversationSummary } from './conversation';

type Stamp = { id: string; time: number };
type ReadState = Record<string, Stamp>;
type Invite = Stamp & { peer: string; name: string };
const inviteKey = (peer: string) => `invite:${peer}`;
type Inbox = { items: ConversationSummary[]; team?: { teamId: string; id: string; time: number; name: string }; notificationToken?: string; teamInvites?: Invite[] };
type NotificationBridge = {
  configured(user: string): boolean;
  configure(user: string, token: string): void;
  resetIdentity?(): void;
  requestPermission(): void;
  allowedForApp?(): boolean;
  seen(peer: string, id: string, time: number): void;
  seenTeam?(teamId: string, id: string, time: number): void;
  seenTeamInvite?(peer: string, id: string, time: number): void;
  incoming(peer: string, name: string, id: string, time: number): void;
  incomingTeam?(teamId: string, name: string, id: string, time: number): void;
  incomingTeamInvite?(peer: string, name: string, id: string, time: number): void;
  takeOpen(): string;
};
export function chatNotifications() {
  return (window as Window & { ShantuChatNotifications?: NotificationBridge }).ShantuChatNotifications;
}

function newer(message: Stamp, seen?: Stamp) {
  return !seen || message.time > seen.time || (message.time === seen.time && message.id > seen.id);
}

function readLocal<T>(key: string, fallback: T): T {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') as T ?? fallback; }
  catch { return fallback; }
}

function setLocal(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Current session still retains the update. */ }
}

function stampFor(read: ReadState, item: ConversationSummary) {
  return read[conversationKey(item.peer, item.scope)] ?? (item.scope !== 'team' ? read[item.peer] : undefined);
}

function mergeItems(a: ConversationSummary[], b: ConversationSummary[]) {
  const merged = new Map<string, ConversationSummary>();
  for (const item of [...a, ...b]) {
    const key = conversationKey(item.peer, item.scope);
    if (newer(item, merged.get(key))) merged.set(key, item);
  }
  return [...merged.values()].sort((first, second) => second.time - first.time || second.id.localeCompare(first.id));
}

export function useHomeInbox(profileId: string, currentTeamId?: string | null, currentMembers?: readonly { id: string }[]) {
  const [key, setKey] = useState('');
  const [items, setItems] = useState<ConversationSummary[]>([]);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [activity, setActivity] = useState<ConversationSummary[]>([]);
  const [read, setRead] = useState<ReadState>({});
  useEffect(() => {
    let active = true;
    let request = 0;
    function refreshIdentity() {
      const generation = ++request;
      void localSocialIdentityKey().then(id => {
        if (active && generation === request) setKey(id ? 'shantu-social-inbox-read-v1:' + id : '');
      }).catch(() => {});
    }
    function reset() {
      setKey(''); setItems([]); setInvites([]); setRead({}); setActivity([]);
      refreshIdentity();
    }
    refreshIdentity();
    const stop = watchSocialIdentity(reset);
    return () => { active = false; stop(); };
  }, [profileId]);

  useEffect(() => {
    setItems([]);
    setInvites([]);
    if (!key) return;
    setRead(readLocal<ReadState>(key, {}));
    setActivity(readLocal<ConversationSummary[]>(`${key}:recent`, []));
    if (!profileId) return;
    let active = true;
    let pending = false;
    let failures = 0;
    let timer: number;
    async function refresh() {
      if (!active || pending || document.hidden || !navigator.onLine) return;
      window.clearTimeout(timer);
      pending = true;
      try {
        const native = chatNotifications();
        const enroll = native && !native.configured(profileId);
        const result = await callSocial<Inbox>('inbox', enroll ? { notificationAccess: true } : {});
        if (active) {
          if (result.notificationToken) native?.configure(profileId, result.notificationToken);
          const privateItems = result.items.map(item => ({ ...item, scope: 'private' as const }));
          setItems(result.team ? [...privateItems, { ...result.team, peer: result.team.teamId, scope: 'team' }] : privateItems);
          setInvites(result.teamInvites ?? []);
        }
        failures = 0;
      } catch { failures = Math.min(3, failures + 1); }
      finally {
        pending = false;
        if (active && !document.hidden) timer = window.setTimeout(refresh, 30_000 * (2 ** failures));
      }
    }
    function onStorage(event: StorageEvent) {
      if (event.key === key) setRead(readLocal<ReadState>(key, {}));
      if (event.key === `${key}:recent`) setActivity(readLocal<ConversationSummary[]>(`${key}:recent`, []));
    }
    function onActivity(event: Event) {
      const summary = (event as CustomEvent<ConversationSummary>).detail;
      const recentKey = `${key}:recent`;
      setActivity(previous => {
        const next = mergeItems(mergeItems(previous, readLocal<ConversationSummary[]>(recentKey, [])), [summary]).slice(0, 30);
        setLocal(recentKey, next);
        return next;
      });
    }
    void refresh();
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('online', refresh);
    window.addEventListener('storage', onStorage);
    window.addEventListener(CONVERSATION_ACTIVITY, onActivity);
    return () => {
      active = false;
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('online', refresh);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(CONVERSATION_ACTIVITY, onActivity);
    };
  }, [key, profileId]);

  const allowed = useCallback((item: ConversationSummary) => item.scope === 'team' ? item.peer === currentTeamId
    : !item.teamId || (item.teamId === currentTeamId && (!currentMembers || currentMembers.some(member => member.id === item.peer))),
  [currentTeamId, currentMembers]);
  const scoped = useMemo(() => key && profileId ? items.filter(allowed) : [], [key, profileId, items, allowed]);
  const unread = useMemo(() => scoped.filter(item => newer(item, stampFor(read, item))).sort((a, b) => b.time - a.time), [scoped, read]);
  const recents = useMemo(() => key && profileId ? mergeItems(scoped, activity.filter(allowed))
    .map(item => ({ ...item, unread: unread.some(message => conversationKey(message.peer, message.scope) === conversationKey(item.peer, item.scope)) })) : [],
  [key, profileId, scoped, activity, allowed, unread]);

  const unreadInvites = useMemo(() => key && profileId ? invites.filter(invite => newer(invite, read[inviteKey(invite.peer)])) : [], [key, profileId, invites, read]);

  useEffect(() => {
    const native = chatNotifications();
    if (!key || !native || document.hidden) return;
    if (currentTeamId !== undefined) {
      for (const item of items) {
        if (allowed(item)) continue;
        if (item.scope === 'team') native.seenTeam?.(item.peer, item.id, item.time);
        else native.seen(item.peer, item.id, item.time);
      }
    }
    for (const item of scoped) {
      if (item.scope === 'team') {
        if (newer(item, stampFor(read, item))) native.incomingTeam?.(item.peer, item.name, item.id, item.time);
        else native.seenTeam?.(item.peer, item.id, item.time);
      } else if (newer(item, stampFor(read, item))) native.incoming(item.peer, item.name, item.id, item.time);
      else native.seen(item.peer, item.id, item.time);
    }
    for (const invite of invites) {
      if (newer(invite, read[inviteKey(invite.peer)])) native.incomingTeamInvite?.(invite.peer, invite.name, invite.id, invite.time);
      else native.seenTeamInvite?.(invite.peer, invite.id, invite.time);
    }
  }, [key, scoped, invites, read, currentTeamId, items, allowed]);

  const markRead = useCallback((peer: string, id: string, time: number, scope: ChatScope = 'private') => {
    if (!key || (scope === 'team' && peer !== currentTeamId)) return;
    const native = chatNotifications();
    if (scope === 'team') native?.seenTeam?.(peer, id, time);
    else native?.seen(peer, id, time);
    setRead(current => {
      const stamp = { id, time };
      const conversation = conversationKey(peer, scope);
      if (!newer(stamp, current[conversation] ?? (scope === 'private' ? current[peer] : undefined))) return current;
      const stored = readLocal<ReadState>(key, {});
      const next = { ...current, ...stored, [conversation]: newer(stamp, stored[conversation]) ? stamp : stored[conversation] };
      setLocal(key, next);
      return next;
    });
  }, [key, currentTeamId]);
  const markInviteRead = useCallback((peer: string, id: string, time: number) => {
    if (!key) return;
    chatNotifications()?.seenTeamInvite?.(peer, id, time);
    setRead(current => {
      const name = inviteKey(peer);
      const stamp = { id, time };
      if (!newer(stamp, current[name])) return current;
      const stored = readLocal<ReadState>(key, {});
      const next = { ...current, ...stored, [name]: newer(stamp, stored[name]) ? stamp : stored[name] };
      setLocal(key, next);
      return next;
    });
  }, [key]);
  return { identityKey: key, unread, unreadInvites, recents, markRead, markInviteRead };
}
