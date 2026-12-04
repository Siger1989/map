import { forwardRef, useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { callSocial, createSocialProfile, newMessageNonce, readSocialProfile, watchSocialIdentity } from './client';
import { conversationKey, reportConversationActivity, type ChatScope, type ConversationRead, type ConversationSummary } from './conversation';
import { RecoveryOptions } from './recovery';
import { ArrowLeft, ChevronDown, ChevronUp, X } from 'lucide-react';
import { routeEditKeyboardOcclusion } from '../tracks/useRouteEditKeyboardFocus';
import { AvatarControl, AvatarImage, type SocialPerson } from './avatar';
import { prepareRoute, type SavedRoute, type SharedRoute } from './routeAttachment';
import './friends.css';

type Person = SocialPerson;
type Conversation = Person & { scope: ChatScope; teamId?: string };
type Directory = { friends: Person[]; incoming: Person[]; outgoing: Person[] };
type Coordinates = { lng: number; lat: number };
type Point = Coordinates & { name: string };
type Attachment = { marker?: Point; route?: SharedRoute };
type PickMapPoint = (accept: (point: Coordinates) => void) => void;
type Marker = Point & { id: string };
type Message = Attachment & { id: string; from: string; text: string; time: number; fromName?: string; kind?: 'route' };
type MessagePage = { messages: Message[]; more: boolean };
type Pending = Attachment & { text: string; nonce: string; sending: boolean };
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

function Chat({ self, peer, compact, inert = false, markers, routes, pending, onSend, onViewPoint, onViewRoute, onPickMapPoint, onConversationRead }: {
  self: string;
  peer: Conversation;
  pending?: Pending;
  compact: boolean;
  inert?: boolean;
  markers: Marker[];
  routes: SavedRoute[];
  onSend: (text: string, attachment?: Attachment) => Promise<Message | undefined>;
  onViewPoint?: (point: Point) => void;
  onViewRoute?: (route: SharedRoute) => void;
  onPickMapPoint?: PickMapPoint;
  onConversationRead?: ConversationRead;
}) {
  const scope = peer.scope;
  const action = scope === 'team' ? 'teamMessages' : 'messages';
  const request = useCallback((before?: string) => callSocial<MessagePage>(action, {
    ...(scope === 'team' ? { teamId: peer.id } : { peer: peer.id }), before,
  }), [action, scope, peer.id]);
  const [text, setText] = useState('');
  const [picker, setPicker] = useState<'marker' | 'route'>();
  const [pickedPoint, setPickedPoint] = useState<Coordinates>();
  const [routeId, setRouteId] = useState('');
  const [attachmentError, setAttachmentError] = useState('');
  const [markerId, setMarkerId] = useState('');
  const marker = markers.find(item => item.id === markerId);
  const route = routes.find(item => item.id === routeId);
  const mounted = useRef(false);
  const lastRead = useRef<{ id: string; time: number } | undefined>(undefined);
  const [messages, setMessages] = useState<Message[]>([]);
  const [more, setMore] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [syncError, setSyncError] = useState('');
  const list = useRef<HTMLDivElement>(null);
  const atEnd = useRef(true);
  const restoreScroll = useRef<{ height: number; top: number } | null>(null);
  const refresh = useRef<(manual?: boolean) => Promise<void>>(async () => {});

  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  useEffect(() => {
    let active = true;
    let running = false;
    let cursor: string | undefined;
    let disabled = false;
    const load = async (manual = false) => {
      if (!active || running || document.hidden || (disabled && !manual)) return;
      running = true;
      try {
        const data = await request();
        const recent = [...data.messages];
        let page = data;
        // A conversation may have accumulated more than one page while offline.
        while (active && cursor && page.more && page.messages.length && !recent.some(message => message.id === cursor)) {
          page = await request(page.messages[0].id);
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
  }, [request]);

  useEffect(() => {
    if (inert) return;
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
  }, [compact, inert]);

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

  const acknowledge = useCallback(() => {
    const scroller = list.current;
    if (compact || document.hidden || !onConversationRead || !scroller?.getClientRects().length ||
        scroller.closest('[hidden],[aria-hidden="true"]') || getComputedStyle(scroller).visibility !== 'visible') return;
    const history = scroller.getBoundingClientRect();
    const panels = scroller.querySelectorAll<HTMLElement>('[data-message-id]');
    for (let index = panels.length - 1; index >= 0; index--) {
      const message = messages[index];
      if (!message || message.from === self) continue;
      const previous = lastRead.current;
      if (previous && (message.time < previous.time || (message.time === previous.time && message.id.localeCompare(previous.id) <= 0))) break;
      const row = panels[index].getBoundingClientRect();
      if (row.bottom <= history.top || row.top >= history.bottom) continue;
      lastRead.current = message;
      onConversationRead(peer.id, message.id, message.time, scope);
      break;
    }
  }, [compact, messages, self, peer.id, scope, onConversationRead]);

  useEffect(() => {
    acknowledge();
    document.addEventListener('visibilitychange', acknowledge);
    return () => document.removeEventListener('visibilitychange', acknowledge);
  }, [acknowledge]);

  async function loadOlder() {
    if (!messages.length || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const data = await request(messages[0].id);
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

  async function publish(messageText: string, attachment?: Attachment) {
    if ((!messageText && !attachment?.marker && !attachment?.route) || pending?.sending) return;
    const message = await onSend(messageText, attachment);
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
    void publish(pending?.text ?? text.trim(), pending);
  }

  function sendMarker(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const point = pickedPoint ?? marker;
    if (!point || pending) return;
    setPicker(undefined);
    setPickedPoint(undefined);
    setMarkerId('');
    const name = pickedPoint ? '地图选点' : limitText(marker?.name.trim() ?? '', 80) || '标记点';
    void publish('', { marker: { name, lng: point.lng, lat: point.lat } });
  }

  function sendRoute(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!route || pending) return;
    try {
      const shared = prepareRoute(route);
      setRouteId('');
      setPicker(undefined);
      setAttachmentError('');
      void publish('', { route: shared });
    } catch (error) {
      setAttachmentError(errorText(error, '无法分享这条路线。'));
    }
  }

  function pickMapPoint() {
    onPickMapPoint?.(point => {
      if (!mounted.current) return;
      setMarkerId('');
      setPickedPoint(point);
      setPicker('marker');
    });
  }

  function pointButton(point: Point) {
    return onViewPoint ? <button type="button" className="friends-point" onClick={() => onViewPoint(point)}>
      标记 · {point.name}
    </button> : <span>标记 · {point.name}</span>;
  }

  const author = (message: Message) => message.from === self ? '我' : message.fromName || peer.name;

  if (compact) return (
    <div className="friends-compact-lines" aria-label="最近消息">
      {messages.slice(-3).map(message => <p key={message.id}>
        <strong>{author(message)}</strong>{' · '}
        {message.marker && onViewPoint ? <button type="button" aria-label={`查看标记 ${message.marker.name}`} onClick={() => onViewPoint(message.marker!)}>标记 {message.marker.name}</button>
          : message.route && onViewRoute ? <button type="button" aria-label={`查看路线 ${message.route.name}`} onClick={() => onViewRoute(message.route!)}>路线 {message.route.name}</button>
          : message.route ? `路线 ${message.route.name}` : message.marker ? `标记 ${message.marker.name}` : message.text}
      </p>)}
    </div>
  );

  return (
    <>
      <div className="friends-messages" data-native-map-ui ref={list} aria-label="聊天记录" onScroll={event => {
        const node = event.currentTarget;
        atEnd.current = node.scrollHeight - node.clientHeight - node.scrollTop < 32;
        acknowledge();
      }}>
        {more && <button type="button" onClick={loadOlder} disabled={loadingOlder}>
          {loadingOlder ? '正在加载…' : '加载较早消息'}
        </button>}
        {syncError && <div className="friends-row"><p role="alert">{syncError}</p><button type="button" onClick={() => void refresh.current(true)}>重试加载</button></div>}
        <div className="friends-message-log" role="log" aria-label="消息列表">
          {messages.map(message => (
            <div className="friends-message" data-own={message.from === self} data-message-id={message.id} key={message.id}>
              <span className="friends-message-meta">{author(message)} · {messageTime.format(message.time)}</span>
              {message.text && <p>{message.text}</p>}
              {message.marker && pointButton(message.marker)}
              {message.route && (onViewRoute ? <button type="button" className="friends-point" onClick={() => onViewRoute(message.route!)}>
                路线 · {message.route.name}
              </button> : <span>路线 · {message.route.name}</span>)}
            </div>
          ))}
          {!messages.length && !syncError && <p className="friends-muted" role="status">{loaded ? '还没有消息' : '正在加载消息…'}</p>}
        </div>
      </div>
      {attachmentError && <p className="friends-chat-error" role="alert">{attachmentError}</p>}
      {picker === 'marker' && <form className="friends-attachment" onSubmit={sendMarker}>
        <div className="friends-row friends-attachment-tools">
          {onPickMapPoint && <button type="button" onClick={pickMapPoint}>在地图上选点</button>}
          <button type="submit" disabled={!(marker || pickedPoint) || !!pending}>发送标记</button>
        </div>
        {pickedPoint && <p role="status">选中 {pickedPoint.lng.toFixed(5)}, {pickedPoint.lat.toFixed(5)}</p>}
        {markers.length ? <div className="friends-attachment-list" role="group" aria-label="收藏标记" data-native-map-ui>
          {markers.map(item => <button type="button" key={item.id} aria-pressed={!pickedPoint && markerId === item.id} onClick={() => {
            setPickedPoint(undefined);
            setMarkerId(item.id);
          }}>{item.name}</button>)}
        </div> : <p className="friends-muted">暂无收藏标记</p>}
      </form>}
      {picker === 'route' && <form className="friends-attachment" onSubmit={sendRoute}>
        <div className="friends-row friends-attachment-tools">
          <span>已保存路线与轨迹</span><button type="submit" disabled={!route || !!pending}>发送路线</button>
        </div>
        {routes.length ? <div className="friends-attachment-list" role="group" aria-label="已保存路线与轨迹" data-native-map-ui>
          {routes.map(item => <button type="button" key={item.id} aria-pressed={routeId === item.id} onClick={() => setRouteId(item.id)}>{item.name}</button>)}
        </div> : <p className="friends-muted">暂无已保存路线或轨迹</p>}
      </form>}
      <form className="friends-composer friends-row" onSubmit={send}>
        <input aria-label="消息" placeholder="输入消息" value={pending?.route ? `路线 · ${pending.route.name}` : pending?.marker ? `标记 · ${pending.marker.name}` : pending?.text ?? text} readOnly={!!pending} onChange={event => setText(limitText(event.target.value, 1000))} />
        <button type="submit" className="friends-primary" data-ui-action="primary" disabled={!loaded || pending?.sending || !(pending?.route || pending?.marker || pending?.text || text.trim())}>
          {pending?.sending ? '发送中…' : pending ? '重试发送' : '发送'}
        </button>
        <button type="button" disabled={!loaded || !!pending} aria-label="发送标记点" aria-expanded={picker === 'marker'} onClick={() => { setAttachmentError(''); setPicker(picker === 'marker' ? undefined : 'marker'); }}>标记</button>
        <button type="button" disabled={!loaded || !!pending} aria-label="选择路线附件" aria-expanded={picker === 'route'} onClick={() => { setAttachmentError(''); setPicker(picker === 'route' ? undefined : 'route'); }}>路线</button>
      </form>
    </>
  );
}

export type FriendsPanelProps = {
  onClose: () => void;
  onReady?: (profile: Person) => void;
  onCompactChange?: (compact: boolean) => void;
  markers?: Marker[];
  routes?: SavedRoute[];
  onViewPoint?: (point: Point) => void;
  onViewRoute?: (route: SharedRoute) => void;
  onPickMapPoint?: PickMapPoint;
  requestedChat?: { peer: string; name: string; nonce: number; scope?: ChatScope; teamId?: string };
  requestedView?: { view: 'friends' | 'team'; nonce: number };
  activeTeam?: {teamId: string; name?: string; members?: readonly {id: string}[]} | null;
  recents?: readonly ConversationSummary[];
  onConversationRead?: ConversationRead;
  locationControl?: (friend: Person) => ReactNode;
  teamPanel?: (friends: Person[]) => ReactNode;
  inert?: boolean;
  'aria-hidden'?: boolean;
};

export const FriendsPanel = forwardRef<HTMLElement, FriendsPanelProps>(function FriendsPanel({
  onClose, onReady, onCompactChange, markers = [], routes = [], onViewPoint, onViewRoute,
  onPickMapPoint, requestedChat, requestedView, activeTeam, recents = [], onConversationRead,
  locationControl, teamPanel, inert, 'aria-hidden': ariaHidden,
}, forwardedRef) {
  const [compact, setCompact] = useState(false);
  const [view, setView] = useState<'friends' | 'team'>('friends');
  const panelRef = useRef<HTMLElement>(null);
  const setSectionRef = useCallback((node: HTMLElement | null) => {
    panelRef.current = node;
    if (typeof forwardedRef === 'function') forwardedRef(node);
    else if (forwardedRef) forwardedRef.current = node;
  }, [forwardedRef]);
  const [profile, setProfile] = useState<Person>();
  const [identityChecked, setIdentityChecked] = useState(false);
  const [directory, setDirectory] = useState<Directory>();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [selectedPeer, setPeer] = useState<Conversation>();
  const teamId = activeTeam?.teamId;
  const friend = selectedPeer?.scope === 'private' ? directory?.friends.find(person => person.id === selectedPeer.id) : undefined;
  const validPrivate = !selectedPeer?.teamId || !!friend || (selectedPeer.teamId === teamId &&
    (!activeTeam?.members || activeTeam.members.some(member => member.id === selectedPeer.id)));
  const peer = useMemo(() => selectedPeer && (selectedPeer.scope === 'team'
    ? selectedPeer.id === teamId ? selectedPeer : undefined
    : validPrivate ? friend ? { ...selectedPeer, ...friend } : selectedPeer : undefined),
  [selectedPeer, friend, teamId, validPrivate]);
  const lastPrivate = useRef<Conversation | undefined>(undefined);
  const peerKey = peer ? conversationKey(peer.id, peer.scope) : '';
  const handledView = useRef<number | undefined>(undefined);
  const handledChat = useRef<number | undefined>(undefined);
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
  const identityRevision = useRef(0);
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
      const result = await readSocialProfile();
      if (!live.current || profileRequest.current !== request) return;
      setProfile(result ?? undefined);
      setName(result?.name ?? '');
    } catch (error) {
      if (live.current && profileRequest.current === request) {
        setInitialError(errorText(error, '好友服务连接失败，请重试。'));
      }
    } finally { if (live.current && profileRequest.current === request) setIdentityChecked(true); }
  }, []);

  useEffect(() => {
    live.current = true;
    void loadProfile();
    const unwatch = watchSocialIdentity(source => {
      if (source === 'local' && operation.current) return;
      ++identityRevision.current;
      ++directoryRequest.current;
      directoryLoading.current = false;
      setProfile(undefined);
      setName('');
      setCode('');
      setStatus('');
      setActionError('');
      setDirectory(undefined);
      setPeer(undefined);
      lastPrivate.current = undefined;
      readyId.current = undefined;
      pendingByPeer.current = {};
      setPending({});
      setSendErrors({});
      setIdentityChecked(false);
      void loadProfile();
    });
    return () => {
      unwatch();
      live.current = false;
      ++profileRequest.current;
      ++directoryRequest.current;
      directoryLoading.current = false;
    };
  }, [loadProfile]);

  useEffect(() => {
    if (inert) return;
    panelRef.current?.focus({ preventScroll: true });
  }, [peer, inert]);

  useEffect(() => {
    const panel = panelRef.current;
    if (inert || !peer || compact || !panel) return;
    const visual = window.visualViewport;
    const root = document.documentElement;
    const cssPixels = (name: string) => {
      const value = Number.parseFloat(getComputedStyle(root).getPropertyValue(name));
      return Number.isFinite(value) && value > 0 ? value : 0;
    };
    const syncViewport = () => {
      const host = panel.offsetParent instanceof HTMLElement ? panel.offsetParent : null;
      const visibleCandidates = [
        window.innerHeight,
        visual && visual.scale === 1 ? visual.height : 0,
        cssPixels('--shantu-visual-height'),
      ].filter(v => Number.isFinite(v) && v > 0);
      const visibleHeight = visibleCandidates.length ? Math.min(...visibleCandidates) : window.innerHeight;
      const offsetTop = visual && visual.scale === 1 ? visual.offsetTop : 0;
      const hostBottom = host
        ? host.getBoundingClientRect().bottom
        : Math.max(cssPixels('--shantu-layout-height'), window.innerHeight);
      const inset = routeEditKeyboardOcclusion(hostBottom, visibleHeight, offsetTop);
      const layoutHeight = Math.max(
        host?.clientHeight ?? 0,
        cssPixels('--shantu-layout-height'),
        window.innerHeight,
      );
      const keyboardOpen = (layoutHeight - visibleHeight) > 60 || inset > 60 || root.dataset.shantuKeyboard === 'open';
      panel.dataset.imeOpen = keyboardOpen ? 'true' : 'false';
      panel.style.setProperty('--friends-ime-inset', `${Math.ceil(inset)}px`);
      panel.style.setProperty('--friends-visual-height', `${Math.floor(visibleHeight)}px`);
    };
    let frame = 0;
    const schedule = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => { frame = 0; syncViewport(); });
    };
    syncViewport();
    window.addEventListener('resize', schedule);
    window.addEventListener('scroll', schedule, { passive: true });
    visual?.addEventListener('resize', schedule);
    visual?.addEventListener('scroll', schedule);
    panel.addEventListener('focusin', schedule);
    panel.addEventListener('focusout', schedule);
    const hostObserver = panel.offsetParent instanceof HTMLElement && typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(schedule) : null;
    if (hostObserver && panel.offsetParent instanceof HTMLElement) hostObserver.observe(panel.offsetParent);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('scroll', schedule);
      visual?.removeEventListener('resize', schedule);
      visual?.removeEventListener('scroll', schedule);
      panel.removeEventListener('focusin', schedule);
      panel.removeEventListener('focusout', schedule);
      hostObserver?.disconnect();
      delete panel.dataset.imeOpen;
      panel.style.removeProperty('--friends-ime-inset');
      panel.style.removeProperty('--friends-visual-height');
    };
  }, [peer, compact, inert]);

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
    if (!requestedView || requestedView.nonce === handledView.current) return;
    handledView.current = requestedView.nonce;
    setPeer(undefined);
    setView(requestedView.view);
    if (compact) {
      setCompact(false);
      onCompactChange?.(false);
    }
  }, [requestedView, compact, onCompactChange]);

  useEffect(() => {
    if (!selectedPeer || peer) return;
    const invalid = conversationKey(selectedPeer.id, selectedPeer.scope);
    delete pendingByPeer.current[invalid];
    setPending(current => { const next = { ...current }; delete next[invalid]; return next; });
    setPeer(undefined);
    if (lastPrivate.current?.id === selectedPeer.id) lastPrivate.current = undefined;
    setView(selectedPeer.scope === 'team' ? 'team' : 'friends');
    if (compact) {
      setCompact(false);
      onCompactChange?.(false);
    }
  }, [peer, selectedPeer, compact, onCompactChange]);

  useEffect(() => {
    if (!profileId || !requestedChat || requestedChat.nonce === handledChat.current ||
        (requestedChat.scope === 'team' && requestedChat.peer !== teamId)) return;
    handledChat.current = requestedChat.nonce;
    const scope = requestedChat.scope ?? 'private';
    const next = { id: requestedChat.peer, name: scope === 'team' ? activeTeam?.name || '队伍聊天' : requestedChat.name, scope, teamId: requestedChat.teamId };
    setView(scope === 'team' ? 'team' : 'friends');
    setPeer(next);
    if (scope === 'private') lastPrivate.current = next;
    if (compact) {
      setCompact(false);
      onCompactChange?.(false);
    }
    if (!directory) void loadDirectory();
  }, [profileId, requestedChat, compact, onCompactChange, directory, loadDirectory, teamId, activeTeam?.name]);

  useEffect(() => {
    if (inert || !profileId || peer) return;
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
  }, [inert, profileId, peer, loadDirectory]);

  async function run(action: 'profile' | 'avatar' | 'request' | 'accept' | 'decline', value: string) {
    if ((!value && action !== 'avatar') || operation.current) return false;
    if (action === 'request' && !isFriendCode(value)) {
      setActionError('请输入 12 位好友码。');
      return false;
    }
    operation.current = true;
    const revision = identityRevision.current;
    setBusy(true);
    setStatus('');
    setActionError('');
    try {
      if (action === 'profile' || action === 'avatar') {
        const result = await callSocial<Person>('profile', action === 'avatar' ? { avatar: value } : { name: value });
        if (!live.current || revision !== identityRevision.current) return false;
        setProfile(result);
        onReady?.(result);
        if (action === 'profile') setName(result.name);
        setStatus(action === 'avatar' ? '头像已保存' : '昵称已保存');
      } else {
        await callSocial(action, { peer: value });
        if (!live.current || revision !== identityRevision.current) return false;
        if (action === 'request') setCode('');
        setStatus({ request: '请求已提交', accept: '已接受好友请求', decline: '已拒绝好友请求' }[action]);
        await loadDirectory();
      }
      return true;
    } catch (error) {
      if (live.current && revision === identityRevision.current) setActionError(errorText(error, '操作失败，请重试。'));
      return false;
    } finally {
      operation.current = false;
      setBusy(false);
    }
  }

  async function setIdentity(authenticate: () => Promise<Person>, restored: boolean) {
    if (operation.current) return false;
    operation.current = true;
    setBusy(true);
    setActionError('');
    setInitialError('');
    try {
      const result = await authenticate();
      if (!live.current) return true;
      ++profileRequest.current;
      ++directoryRequest.current;
      directoryLoading.current = false;
      directoryUnavailable.current = false;
      pendingByPeer.current = {};
      lastPrivate.current = undefined;
      setPending({});
      setSendErrors({});
      setDirectory(undefined);
      setPeer(undefined);
      setView('friends');
      setProfile(result);
      setName(result.name);
      setStatus(restored ? '旧账号已恢复' : '好友身份已创建');
      readyId.current = result.id;
      onReady?.(result);
      void loadDirectory();
      return true;
    } catch (failure) {
      setActionError(errorText(failure, restored ? '恢复失败，现有账号未替换。' : '创建好友身份失败，请重试。'));
      return false;
    } finally {
      operation.current = false;
      if (live.current) { setBusy(false); setIdentityChecked(true); }
    }
  }

  function openChat(person: Person, scope: ChatScope = 'private', privateTeamId?: string) {
    const next = { ...person, scope, teamId: privateTeamId };
    if (scope === 'private') lastPrivate.current = next;
    setPeer(next);
  }

  function openTeamChat() {
    if (teamId) openChat({ id: teamId, name: activeTeam?.name || '队伍聊天' }, 'team');
  }

  function openPreferredPrivateChat() {
    if (lastPrivate.current) {
      setPeer(lastPrivate.current);
      return;
    }
    const recentPrivate = recents.find(item => item.scope === 'private' && (!item.teamId || (item.teamId === teamId &&
      (!activeTeam?.members || activeTeam.members.some(member => member.id === item.peer)))));
    if (recentPrivate) {
      const person = directory?.friends.find(friend => friend.id === recentPrivate.peer)
        ?? { id: recentPrivate.peer, name: recentPrivate.name, avatar: recentPrivate.avatar };
      openChat(person, 'private', recentPrivate.teamId);
      return;
    }
    const teammate = activeTeam?.members?.find(member => member.id !== profile?.id);
    if (teammate) {
      const person = directory?.friends.find(friend => friend.id === teammate.id)
        ?? { id: teammate.id, name: teammate.id };
      openChat(person, 'private', teamId ?? undefined);
      return;
    }
    const firstFriend = directory?.friends[0];
    if (firstFriend) {
      openChat(firstFriend, 'private');
      return;
    }
    setView('friends');
    setPeer(undefined);
  }

  const visibleRecents = recents.filter(item => item.scope === 'team' ? item.peer === teamId : !item.teamId || (item.teamId === teamId &&
    (!activeTeam?.members || activeTeam.members.some(member => member.id === item.peer))));
  const showTeamRecentShortcut = Boolean(teamId && !visibleRecents.some(item => item.scope === 'team' && item.peer === teamId));

  async function send(conversation: Conversation, text: string, attachment?: Attachment) {
    const key = conversationKey(conversation.id, conversation.scope);
    const syncing = pendingByPeer.current[key];
    if (syncing?.sending) return;
    const outgoing = { ...attachment, text, nonce: syncing?.nonce ?? newMessageNonce(), sending: true };
    pendingByPeer.current[key] = outgoing;
    setPending(current => ({ ...current, [key]: outgoing }));
    setSendErrors(current => ({ ...current, [key]: '' }));
    try {
      const team = conversation.scope === 'team';
      const message = await callSocial<Message>(team ? 'teamSend' : 'send', {
        ...(team ? { teamId: conversation.id } : { peer: conversation.id }), text, nonce: outgoing.nonce,
        ...(outgoing.route ? { kind: 'route', route: outgoing.route } : { marker: outgoing.marker }),
      });
      if (pendingByPeer.current[key] !== outgoing) return;
      delete pendingByPeer.current[key];
      setPending(current => { const next = { ...current }; delete next[key]; return next; });
      reportConversationActivity({ peer: conversation.id, scope: conversation.scope, name: conversation.name,
        avatar: conversation.avatar, id: message.id, time: message.time,
        ...(conversation.scope === 'private' && !directory?.friends.some(friend => friend.id === conversation.id) && teamId ? { teamId: conversation.teamId ?? teamId } : {}) });
      return message;
    } catch (error) {
      if (pendingByPeer.current[key] !== outgoing) return;
      const retry = { ...outgoing, sending: false };
      pendingByPeer.current[key] = retry;
      setPending(current => ({ ...current, [key]: retry }));
      setSendErrors(current => ({ ...current, [key]: errorText(error, '消息发送失败，请重试。') }));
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
    <section className="friends-panel" ref={setSectionRef} tabIndex={-1} data-spring-presence data-spring-side={compact ? 'bottom' : 'top'}
      data-app-back={compact ? 5 : 42} inert={inert} aria-hidden={ariaHidden}
      aria-label={peer?.scope === 'team' ? '队伍聊天' : peer ? '私聊' : view === 'team' ? '队伍' : '好友'} data-view={peer ? (compact ? 'compact' : 'chat') : 'list'} onKeyDown={event => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        if (peer && !compact) changeCompact(true);
        else close();
      }}>
      <header className="friends-header">
        {peer && !compact && <button type="button" onClick={() => setPeer(undefined)} aria-label={view === 'team' ? '返回队伍' : '返回好友列表'}><ArrowLeft size={17} /></button>}
        {!compact && peer?.scope === 'private' && <AvatarImage person={peer} />}
        {!compact && <h2>{peer?.name || (view === 'team' ? '队伍' : '好友')}</h2>}
        {peer && <button type="button" onClick={() => changeCompact(!compact)} aria-label={compact ? '展开聊天' : '收起聊天'} aria-expanded={!compact}>
          {compact ? <><ChevronUp size={15} /> 聊天</> : <ChevronDown size={17} />}
        </button>}
        {!compact && <button type="button" onClick={close} aria-label={view === 'team' && !peer ? '关闭队伍' : '关闭好友'} className="friends-close"><X size={17} /></button>}
      </header>
      {peer && profile ? <>
        {!compact && teamId && <nav className="friends-chat-scopes friends-row" aria-label="聊天范围">
          <button type="button" aria-pressed={peer.scope === 'team'} onClick={openTeamChat}>队伍聊天</button>
          <button type="button" aria-pressed={peer.scope === 'private'} onClick={() => {
            if (peer.scope === 'team') openPreferredPrivateChat();
          }}>私聊</button>
        </nav>}
        {!compact && peer.scope === 'private' && locationControl?.(peer)}
        {!compact && sendErrors[peerKey] && <p className="friends-chat-error" role="alert">{sendErrors[peerKey]}</p>}
        <Chat key={peerKey} self={profile.id} peer={peer} compact={compact} inert={inert} markers={markers} routes={routes} pending={pending[peerKey]}
          onSend={(text, attachment) => send(peer, text, attachment)} onViewPoint={onViewPoint} onViewRoute={onViewRoute}
          onPickMapPoint={onPickMapPoint} onConversationRead={onConversationRead} />
      </> : <>
        {teamPanel && <nav className="friends-tabs" aria-label="好友与队伍">
          <button type="button" aria-pressed={view === 'friends'} onClick={() => setView('friends')}>好友</button>
          <button type="button" aria-pressed={view === 'team'} onClick={() => setView('team')}>队伍</button>
        </nav>}
        <div className="friends-content" data-native-map-ui>
        {profile && (showTeamRecentShortcut || visibleRecents.length > 0) && <>
          <h3>最近会话</h3>
          <div className="friends-recent-list" data-native-map-ui>
            {showTeamRecentShortcut &&
              <button className="friends-contact" type="button" onClick={openTeamChat}>队伍聊天 <span aria-hidden="true">›</span></button>}
            {visibleRecents.map(item => {
              const person = directory?.friends.find(friend => friend.id === item.peer) ?? { id: item.peer, name: item.name, avatar: item.avatar };
              return <button key={conversationKey(item.peer, item.scope)} className="friends-contact" type="button"
                onClick={() => item.scope === 'team' ? openTeamChat() : openChat(person, 'private', item.teamId)}>
                {item.scope !== 'team' && <AvatarImage person={person} />}
                <span className="friends-person">{item.scope === 'team' ? '队伍聊天' : person.name}</span>
                {item.unread ? <small className="friends-unread">未读</small> : <span aria-hidden="true">›</span>}
              </button>;
            })}
          </div>
        </>}
        {view === 'team' && teamPanel ? (
          profile ? teamPanel(directory?.friends ?? []) : <>
            {initialError && <div className="friends-row"><p role="alert">{initialError}</p><button type="button" onClick={() => void loadProfile()}>重试</button></div>}
            {!identityChecked && !initialError && <p className="friends-muted" role="status">正在查找本机好友身份…</p>}
            {identityChecked && <>
              <p className="friends-muted">创建或恢复好友身份后即可组队与共享队内位置。</p>
              <button type="button" className="friends-primary" data-ui-action="primary" disabled={busy} onClick={() => void setIdentity(createSocialProfile, false)}>创建好友身份</button>
              {actionError && <p role="alert">{actionError}</p>}
              <RecoveryOptions disabled={busy} onImport={verify => setIdentity(verify, true)} />
            </>}
          </>
        ) : <>
        {initialError && <div className="friends-row"><p role="alert">{initialError}</p><button type="button" onClick={() => void (profile ? loadDirectory() : loadProfile())}>重试</button></div>}
        {!profile && !identityChecked && !initialError && <p className="friends-muted" role="status">正在查找本机好友身份…</p>}
        {!profile && identityChecked && <>
          <button type="button" className="friends-primary" data-ui-action="primary" disabled={busy} onClick={() => void setIdentity(createSocialProfile, false)}>创建好友身份</button>
          {actionError && <p role="alert">{actionError}</p>}
          <RecoveryOptions disabled={busy} onImport={verify => setIdentity(verify, true)} />
        </>}
        {profile && <>
          <AvatarControl profile={profile} disabled={busy} onSave={avatar => run('avatar', avatar)} />
          <RecoveryOptions profile={profile} disabled={busy} onImport={verify => setIdentity(verify, true)} />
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
              <AvatarImage person={person} />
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
          {directory?.friends.map(person => <button className="friends-contact" key={person.id} type="button" onClick={() => openChat(person)}>
            <AvatarImage person={person} /><span className="friends-person">{person.name}<small>{person.id}</small></span><span aria-hidden="true">›</span>
          </button>)}
          {directory && !directory.friends.length && <p className="friends-muted">还没有好友</p>}
          {!directory && !initialError && <p className="friends-muted" role="status">正在加载好友…</p>}
        </>}
      </>}
      </div>
      </>}
    </section>
  );
});
