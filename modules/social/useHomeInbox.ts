import { useCallback, useEffect, useState } from 'react';
import { callSocial, localSocialIdentityKey } from './client';

type Stamp = { id: string; time: number };
type Summary = Stamp & { peer: string; name: string };
type ReadState = Record<string, Stamp>;
type NotificationBridge = {
  configured(user: string): boolean;
  configure(user: string, token: string): void;
  requestPermission(): void;
  seen(peer: string, id: string, time: number): void;
  incoming(peer: string, name: string, id: string, time: number): void;
  takeOpen(): string;
};
export function chatNotifications() {
  return (window as Window & { ShantuChatNotifications?: NotificationBridge }).ShantuChatNotifications;
}

function newer(message: Stamp, seen?: Stamp) {
  return !seen || message.time > seen.time || (message.time === seen.time && message.id > seen.id);
}

function loadRead(key: string): ReadState {
  try {
    const data = JSON.parse(localStorage.getItem(key) || '{}');
    return data && typeof data === 'object' ? data : {};
  } catch { return {}; }
}

export function useHomeInbox(profileId: string) {
  const [key, setKey] = useState('');
  const [items, setItems] = useState<Summary[]>([]);
  const [read, setRead] = useState<ReadState>({});
  useEffect(() => {
    let active = true;
    void localSocialIdentityKey().then(id => {
      if (active && id) setKey('shantu-social-inbox-read-v1:' + id);
    }).catch(() => {});
    return () => { active = false; };
  }, [profileId]);

  useEffect(() => {
    if (!key) return;
    setRead(loadRead(key));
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
        const enroll = native && profileId && !native.configured(profileId);
        const result = await callSocial<{ items: Summary[]; notificationToken?: string }>('inbox', enroll ? { notificationAccess: true } : {});
        if (active) {
          if (result.notificationToken && profileId) native?.configure(profileId, result.notificationToken);
          setItems(result.items);
        }
        failures = 0;
      } catch { failures = Math.min(3, failures + 1); }
      finally {
        pending = false;
        if (active && !document.hidden) timer = window.setTimeout(refresh, 30_000 * (2 ** failures));
      }
    }
    function onStorage(event: StorageEvent) {
      if (event.key === key) setRead(loadRead(key));
    }
    void refresh();
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('online', refresh);
    window.addEventListener('storage', onStorage);
    return () => {
      active = false;
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('online', refresh);
      window.removeEventListener('storage', onStorage);
    };
  }, [key, profileId]);

  useEffect(() => {
    const native = chatNotifications();
    if (!key || !native || document.hidden) return;
    for (const item of items) {
      if (newer(item, read[item.peer])) native.incoming(item.peer, item.name, item.id, item.time);
      else native.seen(item.peer, item.id, item.time);
    }
  }, [key, items, read]);

  const markRead = useCallback((peer: string, id: string, time: number) => {
    if (!key) return;
    chatNotifications()?.seen(peer, id, time);
    setRead(current => {
      const stamp = { id, time };
      if (!newer(stamp, current[peer])) return current;
      const stored = loadRead(key);
      const next = { ...current, ...stored, [peer]: newer(stamp, stored[peer]) ? stamp : stored[peer] };
      try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* Keep this session's read state. */ }
      return next;
    });
  }, [key]);
  return { identityKey: key, unread: items.filter(item => newer(item, read[item.peer])).sort((a, b) => b.time - a.time), markRead };
}
