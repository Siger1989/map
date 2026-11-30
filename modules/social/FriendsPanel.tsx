import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { callSocial, newMessageNonce } from './client';
import { ArrowLeft, ChevronDown, ChevronUp, X } from 'lucide-react';
import { routeEditKeyboardOcclusion } from '../tracks/useRouteEditKeyboardFocus';
import './friends.css';

type Person = { id: string; name: string };
type Directory = { friends: Person[]; incoming: Person[]; outgoing: Person[] };
type Point = { name: string; lng: number; lat: number };
type Marker = Point & { id: string };
type Message = { id: string; from: string; text: string; time: number; marker?: Point };
type MessagePage = { messages: Message[]; more: boolean };
type Pending = { text: string; marker?: Point; nonce: string; sending: boolean };
const isFriendCode = (code: string) => /^[a-f0-9]{12}$/i.test(code);
const limitText = (value: string, maximum: number) => Array.from(value).slice(0, maximum).join('');

const unavailable = (error: unknown) => error instanceof Error &&
  /not.configured|unconfigured|service.disabled|未配置|未启用|尚未连接/.test(error.message.toLowerCase());

function errorText(error: unknown, fallback: string) {
  const detail = error instanceof Error ? error.message : '';
  if (unavailable(error)) {
    return '好友云服务尚未配置，请配置后重试。';
  }
  return /[\u3400-\u9fff]/.test(detail) ? detail : fallback;
}

function mergeMessages(...groups: Message[][]) {
  return Array.from(new Map(groups.flat().map(message => [message.id, message])).values())
    .sort((a, b) => a.time - b.time || a.id.localeCompare(b.id));
}

const messageTime = new Intl.DateTimeFormat('zh-CN', {
  month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit',
});

function Chat({ self, peer, compact, markers, pending, onSend, onViewPoint }: {
  self: string;
  peer: Person;
  pending?: Pending;
  compact: boolean;
  markers: Marker[];
  onSend: (text: string, marker?: Point) => Promise<Message | undefined>;
  onViewPoint?: (point: Point) => void;
}) {
  const [text, setText] = useState('');
  const [choosingMarker, setChoosingMarker] = useState(false);
  const [markerId, setMarkerId] = useState('');
  const marker = markers.find(item => item.id === markerId);
  const [messages, setMessages] = useState<Message[]>([]);
  const [more, setMore] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [syncError, setSyncError] = useState('');
  const list = useRef<HTMLDivElement>(null);
  const atEnd = useRef(true);
  const restoreScroll = useRef<{ height: number; top: number } | null>(null);
  const refresh = useRef<(manual?: boolean) => Promise<void>>(async () => {});

  useEffect(() => {
    let active = true;
    let running = false;
    let cursor: string | undefined;
    let disabled = false;
    const load = async (manual = false) => {
      if (!active || running || document.hidden || (disabled && !manual)) return;
      running = true;
      try {
        const data = await callSocial<MessagePage>('messages', { peer: peer.id });
        const recent = [...data.messages];
        let page = data;
        // A conversation may have accumulated more than one page while offline.
        while (active && cursor && page.more && page.messages.length && !recent.some(message => message.id === cursor)) {
          page = await callSocial<MessagePage>('messages', { peer: peer.id, before: page.messages[0].id });
          recent.unshift(...page.messages);
        }
        if (!active) return;
        if (recent.length) {
          setMessages(current => {
            const merged = mergeMessages(current, recent);
            return merged.length === current.length ? current : merged;
          });
        }
        if (!cursor) setMore(data.more);
        cursor = data.messages.at(-1)?.id ?? cursor;
        disabled = false;
        setLoaded(true);
        setSyncError('');
      } catch (error) {
        disabled = unavailable(error);
        if (active) setSyncError(errorText(error, '消息加载失败，请重试。'));
      } finally {
        running = false;
      }
    };
    refresh.current = load;
    return () => { active = false; };
  }, [peer.id]);

  useEffect(() => {
    const load = () => void refresh.current();
    if (!compact) load();
    const timer = window.setInterval(load, compact ? 30000 : 8000);
    document.addEventListener('visibilitychange', load);
    window.addEventListener('focus', load);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', load);
      window.removeEventListener('focus', load);
    };
  }, [compact]);

  useEffect(() => {
    const scroller = list.current;
    if (!scroller || compact) return;
    if (restoreScroll.current) {
      const { height, top } = restoreScroll.current;
      scroller.scrollTop = top + scroller.scrollHeight - height;
      restoreScroll.current = null;
    } else if (atEnd.current) {
      scroller.scrollTop = scroller.scrollHeight;
    }
  }, [messages, compact]);

  async function loadOlder() {
    if (!messages.length || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const data = await callSocial<MessagePage>('messages', { peer: peer.id, before: messages[0].id });
      const scroller = list.current;
      if (scroller) restoreScroll.current = { height: scroller.scrollHeight, top: scroller.scrollTop };
      setMessages(current => mergeMessages(data.messages, current));
      setMore(data.more);
      setSyncError('');
    } catch (error) {
      setSyncError(errorText(error, '较早消息加载失败，请重试。'));
    } finally {
      setLoadingOlder(false);
    }
  }

  async function publish(messageText: string, point?: Point) {
    if ((!messageText && !point) || pending?.sending) return;
    const message = await onSend(messageText, point);
    if (message) {
      atEnd.current = true;
      setMessages(current => mergeMessages(current, [message]));
      void refresh.current();
    }
  }

  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!loaded) return;
    if (!pending) setText('');
    void publish(pending?.text ?? text.trim(), pending?.marker);
  }

  function sendMarker(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!marker || pending) return;
    setChoosingMarker(false);
    setMarkerId('');
    void publish('', { name: limitText(marker.name.trim(), 80) || '标记点', lng: marker.lng, lat: marker.lat });
  }

  function pointButton(point: Point) {
    return onViewPoint ? <button type="button" className="friends-point" onClick={() => onViewPoint(point)}>
      标记 · {point.name}
    </button> : <span>标记 · {point.name}</span>;
  }

  if (compact) return (
    <div className="friends-compact-lines" aria-label="最近消息">
      {messages.slice(-3).map(message => <p key={message.id}>
        <strong>{message.from === self ? '我' : peer.name}</strong> {message.marker ? `· 标记 ${message.marker.name}` : `· ${message.text}`}
      </p>)}
    </div>
  );

  return (
    <>
      <div className="friends-messages" data-native-map-ui ref={list} aria-label="聊天记录" onScroll={event => {
        const node = event.currentTarget;
        atEnd.current = node.scrollHeight - node.clientHeight - node.scrollTop < 32;
      }}>
        {more && <button type="button" onClick={loadOlder} disabled={loadingOlder}>
          {loadingOlder ? '正在加载…' : '加载较早消息'}
        </button>}
        {syncError && <div className="friends-row"><p role="alert">{syncError}</p><button type="button" onClick={() => void refresh.current(true)}>重试加载</button></div>}
        <div className="friends-message-log" role="log" aria-label="消息列表">
          {messages.map(message => (
            <div className="friends-message" data-own={message.from === self} key={message.id}>
              <span className="friends-message-meta">{message.from === self ? '我' : peer.name} · {messageTime.format(message.time)}</span>
              {message.text && <p>{message.text}</p>}
              {message.marker && pointButton(message.marker)}
            </div>
          ))}
          {!messages.length && !syncError && <p className="friends-muted" role="status">{loaded ? '还没有消息' : '正在加载消息…'}</p>}
        </div>
      </div>
      {choosingMarker && <form className="friends-row friends-marker-picker" onSubmit={sendMarker}>
        <select aria-label="选择标记点" value={markerId} onChange={event => setMarkerId(event.target.value)}>
          <option value="">选择标记点</option>
          {markers.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <button type="submit" disabled={!marker || !!pending}>发送标记</button>
      </form>}
      <form className="friends-composer friends-row" onSubmit={send}>
        <input aria-label="消息" placeholder="输入消息" value={pending?.marker ? `标记 · ${pending.marker.name}` : pending?.text ?? text} readOnly={!!pending} onChange={event => setText(limitText(event.target.value, 1000))} />
        <button type="submit" className="friends-primary" data-ui-action="primary" disabled={!loaded || pending?.sending || !(pending?.marker || pending?.text || text.trim())}>
          {pending?.sending ? '发送中…' : pending ? '重试发送' : '发送'}
        </button>
        <button type="button" disabled={!loaded || !!pending || !markers.length} aria-label="发送标记点" aria-expanded={choosingMarker} onClick={() => setChoosingMarker(value => !value)}>标记</button>
      </form>
    </>
  );
}

export function FriendsPanel({ onClose, onReady, onCompactChange, markers = [], onViewPoint, locationControl, teamPanel }: {
  onClose: () => void;
  onReady?: (profile: Person) => void;
  onCompactChange?: (compact: boolean) => void;
  markers?: Marker[];
  onViewPoint?: (point: Point) => void;
  locationControl?: (friend: Person) => ReactNode;
  teamPanel?: (friends: Person[]) => ReactNode;
}) {
  const [compact, setCompact] = useState(false);
  const [view, setView] = useState<'friends' | 'team'>('friends');
  const panelRef = useRef<HTMLElement>(null);
  const [profile, setProfile] = useState<Person>();
  const [directory, setDirectory] = useState<Directory>();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [peer, setPeer] = useState<Person>();
  const [initialError, setInitialError] = useState('');
  const [actionError, setActionError] = useState('');
  const [sendErrors, setSendErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<Record<string, Pending>>({});
  const live = useRef(false);
  const profileRequest = useRef(0);
  const directoryRequest = useRef(0);
  const directoryLoading = useRef(false);
  const directoryUnavailable = useRef(false);
  const readyId = useRef<string | undefined>(undefined);
  const operation = useRef(false);
  const pendingByPeer = useRef<Record<string, Pending>>({});

  const loadDirectory = useCallback(async () => {
    const request = ++directoryRequest.current;
    directoryLoading.current = true;
    try {
      const result = await callSocial<Directory>('friends');
      if (live.current && directoryRequest.current === request) {
        directoryUnavailable.current = false;
        setDirectory(result);
        setInitialError('');
      }
    } catch (error) {
      if (live.current && directoryRequest.current === request) {
        directoryUnavailable.current = unavailable(error);
        setInitialError(errorText(error, '好友列表加载失败，请重试。'));
      }
    } finally {
      if (directoryRequest.current === request) directoryLoading.current = false;
    }
  }, []);

  const loadProfile = useCallback(async () => {
    const request = ++profileRequest.current;
    setInitialError('');
    try {
      const result = await callSocial<Person>('profile');
      if (!live.current || profileRequest.current !== request) return;
      setProfile(result);
      setName(result.name);
    } catch (error) {
      if (live.current && profileRequest.current === request) {
        setInitialError(errorText(error, '好友服务连接失败，请重试。'));
      }
    }
  }, []);

  useEffect(() => {
    live.current = true;
    void loadProfile();
    return () => {
      live.current = false;
      ++profileRequest.current;
      ++directoryRequest.current;
      directoryLoading.current = false;
    };
  }, [loadProfile]);

  useEffect(() => {
    panelRef.current?.focus({ preventScroll: true });
  }, [peer]);

  useEffect(() => {
    const panel = panelRef.current;
    const visual = window.visualViewport;
    if (!peer || compact || !panel || !visual) return;
    const syncViewport = () => {
      const inset = routeEditKeyboardOcclusion(window.innerHeight, visual.height, visual.offsetTop);
      panel.style.setProperty('--friends-ime-inset', `${visual.scale === 1 ? inset : 0}px`);
      if (visual.scale === 1) panel.style.setProperty('--friends-visual-height', `${visual.height}px`);
    };
    syncViewport();
    visual.addEventListener('resize', syncViewport);
    visual.addEventListener('scroll', syncViewport);
    return () => {
      visual.removeEventListener('resize', syncViewport);
      visual.removeEventListener('scroll', syncViewport);
      panel.style.removeProperty('--friends-ime-inset');
      panel.style.removeProperty('--friends-visual-height');
    };
  }, [peer, compact]);

  function changeCompact(next: boolean) {
    setCompact(next);
    onCompactChange?.(next);
  }

  function close() {
    if (compact) changeCompact(false);
    onClose();
  }

  const profileId = profile?.id;
  useEffect(() => {
    if (profile && readyId.current !== profile.id && onReady) {
      readyId.current = profile.id;
      onReady(profile);
    }
  }, [profile, onReady]);

  useEffect(() => {
    if (!profileId || peer) return;
    const refresh = () => {
      if (!document.hidden && !operation.current && !directoryLoading.current && !directoryUnavailable.current) void loadDirectory();
    };
    refresh();
    const timer = window.setInterval(refresh, 30000);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [profileId, peer, loadDirectory]);

  async function run(action: 'profile' | 'request' | 'accept' | 'decline', value: string) {
    if (!value || operation.current) return;
    if (action === 'request' && !isFriendCode(value)) {
      setActionError('请输入 12 位好友码。');
      return;
    }
    operation.current = true;
    setBusy(true);
    setStatus('');
    setActionError('');
    try {
      if (action === 'profile') {
        const result = await callSocial<Person>('profile', { name: value });
        setProfile(result);
        setName(result.name);
        setStatus('昵称已保存');
      } else {
        await callSocial(action, { peer: value });
        if (action === 'request') setCode('');
        setStatus({ request: '请求已提交', accept: '已接受好友请求', decline: '已拒绝好友请求' }[action]);
        await loadDirectory();
      }
    } catch (error) {
      setActionError(errorText(error, '操作失败，请重试。'));
    } finally {
      operation.current = false;
      setBusy(false);
    }
  }

  async function send(peerId: string, text: string, marker?: Point) {
    const syncing = pendingByPeer.current[peerId];
    if (syncing?.sending) return;
    const outgoing = { text, marker, nonce: syncing?.nonce ?? newMessageNonce(), sending: true };
    pendingByPeer.current[peerId] = outgoing;
    setPending(current => ({ ...current, [peerId]: outgoing }));
    setSendErrors(current => ({ ...current, [peerId]: '' }));
    try {
      const message = await callSocial<Message>('send', { peer: peerId, text, nonce: outgoing.nonce, marker });
      delete pendingByPeer.current[peerId];
      setPending(current => {
        const next = { ...current };
        delete next[peerId];
        return next;
      });
      return message;
    } catch (error) {
      const retry = { ...outgoing, sending: false };
      pendingByPeer.current[peerId] = retry;
      setPending(current => ({ ...current, [peerId]: retry }));
      setSendErrors(current => ({ ...current, [peerId]: errorText(error, '消息发送失败，请重试。') }));
    }
  }

  async function copyCode(id: string) {
    setActionError('');
    setStatus('');
    try {
      await navigator.clipboard.writeText(id);
      setStatus('已复制好友码');
    } catch {
      setActionError('复制失败，可长按好友码手动复制。');
    }
  }

  return (
    <section className="friends-panel" ref={panelRef} tabIndex={-1} data-app-back={compact ? 5 : 42}
      aria-label={peer ? '私聊' : view === 'team' ? '队伍' : '好友'} data-view={peer ? (compact ? 'compact' : 'chat') : 'list'} onKeyDown={event => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        if (peer && !compact) changeCompact(true);
        else close();
      }}>
      <header className="friends-header">
        {peer && !compact && <button type="button" onClick={() => setPeer(undefined)} aria-label="返回好友列表"><ArrowLeft size={17} /></button>}
        {!compact && <h2>{peer?.name || (view === 'team' ? '队伍' : '好友')}</h2>}
        {peer && <button type="button" onClick={() => changeCompact(!compact)} aria-label={compact ? '展开聊天' : '收起聊天'} aria-expanded={!compact}>
          {compact ? <><ChevronUp size={15} /> 聊天</> : <ChevronDown size={17} />}
        </button>}
        {!compact && <button type="button" onClick={close} aria-label="关闭好友" className="friends-close"><X size={17} /></button>}
      </header>
      {peer && profile ? <>
        {!compact && locationControl?.(peer)}
        {!compact && sendErrors[peer.id] && <p className="friends-chat-error" role="alert">{sendErrors[peer.id]}</p>}
        <Chat key={peer.id} self={profile.id} peer={peer} compact={compact} markers={markers} pending={pending[peer.id]}
          onSend={(text, marker) => send(peer.id, text, marker)} onViewPoint={onViewPoint} />
      </> : <>
        {profile && teamPanel && <nav className="friends-tabs" aria-label="好友与队伍">
          <button type="button" aria-pressed={view === 'friends'} onClick={() => setView('friends')}>好友</button>
          <button type="button" aria-pressed={view === 'team'} onClick={() => setView('team')}>队伍</button>
        </nav>}
        <div className="friends-content" data-native-map-ui>
        {view === 'team' && teamPanel ? teamPanel(directory?.friends ?? []) : <>
        {initialError && <div className="friends-row"><p role="alert">{initialError}</p><button type="button" onClick={() => void (profile ? loadDirectory() : loadProfile())}>重试</button></div>}
        {!profile && !initialError && <p className="friends-muted" role="status">正在连接好友服务…</p>}
        {profile && <>
          <div className="friends-row friends-code"><span>我的好友码 <code>{profile.id}</code></span><button type="button" onClick={() => void copyCode(profile.id)}>复制</button></div>
          <form className="friends-row" onSubmit={event => { event.preventDefault(); void run('profile', name.trim()); }}>
            <input aria-label="昵称" placeholder="昵称" autoComplete="nickname" value={name} onChange={event => setName(limitText(event.target.value, 24))} />
            <button type="submit" disabled={busy || !name.trim() || name.trim() === profile.name}>保存昵称</button>
          </form>
          <form className="friends-row" onSubmit={event => { event.preventDefault(); void run('request', code.trim()); }}>
            <input aria-label="好友码" placeholder="输入对方好友码" value={code} autoCapitalize="none" autoComplete="off" spellCheck={false} maxLength={12} onChange={event => setCode(event.target.value)} />
            <button type="submit" className="friends-primary" data-ui-action="primary" disabled={busy || !code.trim()}>添加好友</button>
          </form>
          {actionError && <p role="alert">{actionError}</p>}
          {status && <p role="status" className="friends-muted">{status}</p>}
          {!!directory?.incoming.length && <>
            <h3>收到的请求</h3>
            {directory.incoming.map(person => <div key={person.id} className="friends-row">
              <span className="friends-person">{person.name}<small>{person.id}</small></span>
              <button type="button" disabled={busy} aria-label={`接受 ${person.name}`} onClick={() => void run('accept', person.id)}>接受</button>
              <button type="button" disabled={busy} aria-label={`拒绝 ${person.name}`} onClick={() => void run('decline', person.id)}>拒绝</button>
            </div>)}
          </>}
          {!!directory?.outgoing.length && <>
            <h3>等待对方确认</h3>
            {directory.outgoing.map(person => <p key={person.id} className="friends-person">{person.name}<small>{person.id}</small></p>)}
          </>}
          <h3>我的好友</h3>
          {directory?.friends.map(person => <button className="friends-contact" key={person.id} type="button" onClick={() => setPeer(person)}>
            <span className="friends-person">{person.name}<small>{person.id}</small></span><span aria-hidden="true">›</span>
          </button>)}
          {directory && !directory.friends.length && <p className="friends-muted">还没有好友</p>}
          {!directory && !initialError && <p className="friends-muted" role="status">正在加载好友…</p>}
        </>}
      </>}
      </div>
      </>}
    </section>
  );
}
