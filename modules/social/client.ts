// Only a build-time endpoint can receive this installation's private credential.
function endpoint(): string {
  const configured = process.env.NEXT_PUBLIC_SHANTU_SOCIAL_API_URL?.trim();
  if (!configured) throw new Error('好友云服务尚未连接');
  const url = new URL(configured);
  const localTest = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) &&
    ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  if (url.username || url.password || url.search || url.hash ||
      !(url.protocol === 'https:' || (localTest && url.protocol === 'http:'))) {
    throw new Error('好友服务地址配置无效');
  }
  return url.href;
}

function randomHex(bytes: number): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(bytes)), n => n.toString(16).padStart(2, '0')).join('');
}

export const newMessageNonce = () => randomHex(16);
export const SOCIAL_IDENTITY_CHANGED = 'shantu:social-identity-changed';
const identitySignal = 'shantu-social-identity-revision';
type Profile = { id: string; name: string; avatar?: string };

type NativeSender = { endpoint: () => string; start: (secret: string, expiresAt: number, teamId: string, grantToken: string) => string; stop: () => void; status?: () => string; active: (teamId?: string, grantToken?: string) => boolean };
export function nativeSocialSender(): NativeSender | undefined {
  return (window as Window & { ShantuSocialLocation?: NativeSender }).ShantuSocialLocation;
}

export async function startNativeSharing(expiresAt: number, teamId: string, grantToken: string, current = () => true) {
  const sender = nativeSocialSender();
  if (!sender) return '';
  const url = endpoint();
  if (sender.endpoint() !== url) return '后台位置服务地址未对齐，当前仅在前台更新';
  const secret = await accessCredential(url, 'read');
  if (!secret) return '请先恢复或创建好友身份';
  return current() ? sender.start(secret, expiresAt, teamId, grantToken) : '';
}

function accessCredential(url: string, mode: 'read' | 'create' | 'replace', replacement?: string): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('shantu-social-identity', 1);
    const fail = () => reject(new Error('无法读取本机好友身份，请允许应用使用本地存储'));
    let missing = false;
    request.onupgradeneeded = () => {
      if (mode === 'read') {
        missing = true;
        request.transaction?.abort();
      } else request.result.createObjectStore('credentials');
    };
    request.onerror = () => missing ? resolve(null) : fail();
    request.onsuccess = () => {
      const database = request.result;
      try {
        const transaction = database.transaction('credentials', mode === 'read' ? 'readonly' : 'readwrite');
        const store = transaction.objectStore('credentials');
        const read = store.get(url);
        let secret: string | null = null;
        read.onsuccess = () => {
          const existing = typeof read.result === 'string' && /^[a-f0-9]{64}$/i.test(read.result) ? read.result : null;
          secret = mode === 'replace' ? replacement ?? null : existing ?? (mode === 'create' ? randomHex(32) : null);
          if (secret && mode !== 'read' && secret !== existing) store.put(secret, url);
        };
        transaction.oncomplete = () => { database.close(); resolve(secret); };
        transaction.onabort = () => { database.close(); fail(); };
      } catch { database.close(); fail(); }
    };
  });
}

function announceIdentity() {
  try { localStorage.setItem(identitySignal, randomHex(8)); } catch { /* This document still receives the event. */ }
  window.dispatchEvent(new Event(SOCIAL_IDENTITY_CHANGED));
}

export function watchSocialIdentity(listener: (source: 'local' | 'storage') => void) {
  const local = () => listener('local');
  const storage = (event: StorageEvent) => { if (event.key === identitySignal) listener('storage'); };
  window.addEventListener(SOCIAL_IDENTITY_CHANGED, local);
  window.addEventListener('storage', storage);
  return () => {
    window.removeEventListener(SOCIAL_IDENTITY_CHANGED, local);
    window.removeEventListener('storage', storage);
  };
}

export async function localSocialIdentityKey(): Promise<string | null> {
  try {
    const secret = await accessCredential(endpoint(), 'read');
    if (!secret) return null;
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret)));
    return Array.from(digest.slice(0, 8), byte => byte.toString(16).padStart(2, '0')).join('');
  } catch { return null; }
}

export async function readSocialProfile(): Promise<Profile | null> {
  const url = endpoint();
  const secret = await accessCredential(url, 'read');
  if (!secret) return null;
  try { return await requestSocial<Profile>(url, secret, 'profile', { existingOnly: true }); }
  catch (error) {
    if (error instanceof SocialRequestError && error.code === 'IDENTITY_NOT_FOUND') return null;
    throw error;
  }
}

export async function createSocialProfile(): Promise<Profile> {
  const url = endpoint();
  const secret = await accessCredential(url, 'create');
  if (!secret) throw new Error('无法创建好友身份');
  const profile = await requestSocial<Profile>(url, secret, 'profile', {});
  announceIdentity();
  return profile;
}

export async function exportSocialRecovery(expectedId: string) {
  const url = endpoint();
  const secret = await accessCredential(url, 'read');
  if (!secret) throw new Error('本机没有可以导出的旧账号凭据');
  const profile = await requestSocial<Profile>(url, secret, 'profile', { existingOnly: true });
  if (profile.id !== expectedId || await accessCredential(url, 'read') !== secret) throw new Error('当前账号已变更，请重新确认好友码');
  return `SHANTU1-${profile.id}-${secret}`;
}

export async function importSocialRecovery(recovery: string, expectedId: string) {
  const code = expectedId.trim().toUpperCase();
  const match = /^SHANTU1-([A-F0-9]{12})-([a-f0-9]{64})$/i.exec(recovery.trim());
  if (!match || match[1].toUpperCase() !== code) throw new Error('恢复码与填写的旧好友码不一致');
  const url = endpoint();
  const secret = match[2].toLowerCase();
  const profile = await requestSocial<Profile>(url, secret, 'profile', { existingOnly: true });
  if (profile.id !== code) throw new Error('云端账号与旧好友码不一致，现有账号未替换');
  if (await accessCredential(url, 'read') !== secret) {
    try { nativeSocialSender()?.stop(); } catch { /* The verified account can still be restored. */ }
    try { (window as Window & { ShantuChatNotifications?: { resetIdentity?(): void } }).ShantuChatNotifications?.resetIdentity?.(); }
    catch { /* The next inbox enrollment refreshes the native identity. */ }
    await accessCredential(url, 'replace', secret);
    announceIdentity();
  }
  return profile;
}

export class SocialRequestError extends Error {
  constructor(message: string, readonly code?: string) { super(message); }
}

export async function callSocial<T>(action: string, params: Record<string, unknown> = {}): Promise<T> {
  const url = endpoint();
  const secret = await accessCredential(url, 'read');
  if (!secret) throw new SocialRequestError('请先恢复或创建好友身份', 'IDENTITY_REQUIRED');
  return requestSocial<T>(url, secret, action, params);
}

async function requestSocial<T>(url: string, secret: string, action: string, params: Record<string, unknown>): Promise<T> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(url, {
      // The CloudBase gateway handles OPTIONS before the function. A simple CORS
      // request carries the same JSON body without requiring that preflight.
      method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      credentials: 'omit', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer',
      body: JSON.stringify({ ...params, action, secret }), signal: controller.signal,
    });
    const result = await response.json() as { ok?: boolean; error?: string; code?: string; data?: T } | null;
    if (!response.ok || result?.ok !== true) {
      throw new SocialRequestError(typeof result?.error === 'string' ? result.error : '好友服务暂时无法响应',
        typeof result?.code === 'string' ? result.code : undefined);
    }
    return result.data as T;
  } catch (error) {
    if (controller.signal.aborted) throw new Error('好友服务连接超时，请重试');
    if (error instanceof TypeError || error instanceof SyntaxError) throw new Error('暂时连不上好友服务，请检查网络');
    throw error;
  } finally { window.clearTimeout(timeout); }
}
