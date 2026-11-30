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
let credential: Promise<string> | undefined;

type NativeSender = { endpoint: () => string; start: (secret: string, expiresAt: number, teamId: string, grantToken: string) => string; stop: () => void; active: (teamId?: string, grantToken?: string) => boolean };
export function nativeSocialSender(): NativeSender | undefined {
  return (window as Window & { ShantuSocialLocation?: NativeSender }).ShantuSocialLocation;
}

export async function startNativeSharing(expiresAt: number, teamId: string, grantToken: string, current = () => true) {
  const sender = nativeSocialSender();
  if (!sender) return '';
  const url = endpoint();
  if (sender.endpoint() !== url) return '后台位置服务地址未对齐，当前仅在前台更新';
  const secret = await deviceSecret(url);
  return current() ? sender.start(secret, expiresAt, teamId, grantToken) : '';
}

function deviceSecret(url: string): Promise<string> {
  // A read/write transaction also serializes first launch in two browser tabs.
  return credential ??= new Promise<string>((resolve, reject) => {
    const request = indexedDB.open('shantu-social-identity', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('credentials');
    const fail = () => reject(new Error('无法保存本机好友身份，请允许应用使用本地存储'));
    request.onerror = fail;
    request.onsuccess = () => {
      const database = request.result;
      const transaction = database.transaction('credentials', 'readwrite');
      const store = transaction.objectStore('credentials');
      const read = store.get(url);
      let secret: string;
      read.onsuccess = () => {
        secret = read.result ?? randomHex(32);
        if (read.result === undefined) store.put(secret, url);
      };
      transaction.oncomplete = () => { database.close(); resolve(secret); };
      transaction.onabort = () => { database.close(); fail(); };
    };
  }).catch(error => { credential = undefined; throw error; });
}

/** A local inbox namespace for an existing identity, without registering a device. */
export async function localSocialIdentityKey(): Promise<string | null> {
  try {
    const url = endpoint();
    const secret = await new Promise<string | undefined>((resolve, reject) => {
      const open = indexedDB.open('shantu-social-identity', 1);
      // The inbox must not initialize an identity before the user opens Friends.
      open.onupgradeneeded = () => open.transaction?.abort();
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const database = open.result;
        try {
          const transaction = database.transaction('credentials', 'readonly');
          const read = transaction.objectStore('credentials').get(url);
          transaction.oncomplete = () => { database.close(); resolve(read.result); };
          transaction.onabort = () => { database.close(); reject(transaction.error); };
        } catch (failure) { database.close(); reject(failure); }
      };
    });
    if (!secret || !/^[a-f0-9]{64}$/i.test(secret)) return null;
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret)));
    return Array.from(digest.slice(0, 8), byte => byte.toString(16).padStart(2, '0')).join('');
  } catch { return null; }
}

export class SocialRequestError extends Error {
  constructor(message: string, readonly code?: string) { super(message); }
}

export async function callSocial<T>(action: string, params: Record<string, unknown> = {}): Promise<T> {
  const url = endpoint();
  const secret = await deviceSecret(url);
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
