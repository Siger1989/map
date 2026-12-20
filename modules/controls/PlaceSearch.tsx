import { isLayoutInteraction } from '../uiLayout/events';
import { FloatingSearch } from '../input/FloatingSearch';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { ChevronDown, ChevronUp, Search, SlidersHorizontal, X } from 'lucide-react';
import type { Coordinate, RoutePlace } from '../navigation/types';
import { isDesktopShell } from '../platform/desktop';
import { useMapPlaceLabel } from './PlaceName';
import { usePlaceSearch } from '../navigation/usePlaceSearch';
import { SearchOptions } from '../navigation/SearchOptions';
import { PlaceResultList, SearchFeedback, SearchFooter, SearchHistoryList, SelectedPlaceCard } from '../navigation/SearchFeedback';
import { parseIncomingPlace } from '../incomingPlace/parser';
import { useSearchHistory } from '../navigation/useSearchHistory';

import { configuredMerchantEndpoint, configureMerchantEndpoint } from '../navigation/merchantSearch';
import { deviceBridge, queryDevice } from '../navigation/deviceSearch';
import type { Annotation } from '../annotations/data';

const PLACE_LINK = /(?:https?:\/\/|qqmap:\/\/|\bgeo:)/i;

type SavedPin = Pick<Annotation, 'kind' | 'name' | 'visible' | 'coordinates'>;
const normalizeName = (text: string) => text.normalize('NFKC').replace(/\s+/g, '').toLowerCase();

function withSavedPins(pins: readonly SavedPin[], query: string, remote: RoutePlace[]) {
  const term = normalizeName(query);
  if (term.length < 2) return remote;
  const saved = pins.filter(pin => pin.visible && pin.kind === 'pin' && normalizeName(pin.name).includes(term))
    .sort((a, b) => Number(normalizeName(b.name) === term) - Number(normalizeName(a.name) === term))
    .map<RoutePlace>(pin => ({ name: pin.name, coordinates: pin.coordinates, source: 'offline', detail: '我的收藏 · 已保存标记' }));
  if (!saved.length) return remote;
  const seen = new Set<string>();
  return [...saved, ...remote].filter(place => {
    const key = normalizeName(place.name) + ':' + place.coordinates.join(',');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function PlaceSearch({
  savedPins = [],
  onPickNamed,
  center,
  zoom,
  onOpen,
  onSelect,
  onNavigate,
  onShare,
}: {
  savedPins?: readonly SavedPin[];
  onPickNamed?: (name: string) => void;
  center: Coordinate | null;
  zoom: number;
  onOpen: () => void;
  onSelect: (place: RoutePlace) => void;
  onNavigate?: (place: RoutePlace) => void;
  onShare: (place: RoutePlace) => void;
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [listExpanded, setListExpanded] = useState(false);
  const [selectedPlace, setSelectedPlace] = useState<RoutePlace | null>(null);
  const [composing, setComposing] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const [input, setInput] = useState<HTMLInputElement | null>(null);
  const [searchDimensions, setSearchDimensions] = useState({ padding: 10, gap: 3, rowHeight: 32 });
  const desktopShell = isDesktopShell();
  // A shared link can contain coordinates and private query data. Resolve it
  // locally and never send an unrecognized URL to the address providers.
  const shared = PLACE_LINK.test(query) ? parseIncomingPlace(query) : null;
  const lookup = usePlaceSearch({ query: shared ? '' : query, enabled: open && !selectedPlace && !shared, composing, near: center });
  const native = deviceBridge();
  const [serviceUrl, setServiceUrl] = useState(configuredMerchantEndpoint);
  const [serviceInfo, setServiceInfo] = useState('');
  const shortAmap = shared?.kind === 'unsupported' && !!native?.importAmapPlace &&
    /https?:\/\/(?:surl|s)\.amap\.com\//i.test(query) && query.match(/(?:https?:\/\/|qqmap:\/\/|\bgeo:)/gi)?.length === 1;
  const keyword = !shared && !lookup.isCoordinateQuery && open && !selectedPlace && !composing ? query.trim() : '';
  const [extra, setExtra] = useState<{ term: string; places: RoutePlace[]; message: string; busy?: boolean }>();
  const request = useRef<AbortController | null>(null);
  useEffect(() => {
    setExtra(undefined);
    return () => { request.current?.abort(); };
  }, [keyword]);
  const device = extra?.term === keyword ? extra : undefined;
  const findMore = async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setExtra({ term: keyword, places: [], message: '正在查询手机系统…', busy: true });
    try {
      const places = await queryDevice(keyword, controller.signal, native);
      if (!controller.signal.aborted) setExtra({ term: keyword, places, message: places.length ? '' : '手机系统没有找到匹配地点。' });
    } catch {
      if (!controller.signal.aborted) setExtra({ term: keyword, places: [], message: '手机系统地点服务暂不可用。' });
    }
  };
  const search = shared ? {
    ...lookup, isCoordinateQuery: true, busy: false, suggestions: [], warnings: [],
    places: shared.kind === 'place' ? [shared.place] : [],
    error: shared.kind === 'unsupported' && !shortAmap ? '这个链接里没有可确认的地点。请从微信复制地点名称和地址后搜索，或粘贴带坐标的地图链接。' : '',
  } : open && !composing && !lookup.isCoordinateQuery
    ? { ...lookup, places: withSavedPins(savedPins, query, device?.places.length ? [...device.places, ...lookup.places] : lookup.places) }
    : lookup;
  useEffect(() => {
    const searchShared = (event: Event) => {
      const text = (event as CustomEvent<unknown>).detail;
      if (typeof text !== 'string' || !text.trim() || text.length > 120 || PLACE_LINK.test(text)) return;
      onOpen();
      setQuery(text);
      setOpen(true);
      setComposing(false);
      setSelectedPlace(null);
      setListExpanded(false);
      setFiltersOpen(false);
    };
    window.addEventListener('shantu-search-shared-place', searchShared);
    return () => window.removeEventListener('shantu-search-shared-place', searchShared);
  }, [onOpen]);
  const history = useSearchHistory();
  const { title } = useMapPlaceLabel(center, zoom);
  const historyView = !selectedPlace && !query.trim();
  const visibleHistoryCount = Math.min(history.entries.length, 6);
  const historyContentHeight = searchDimensions.padding * 2 + 2 + 36 + (visibleHistoryCount
    ? 28 + visibleHistoryCount * (searchDimensions.rowHeight + 1) + Math.max(0, visibleHistoryCount - 1) * searchDimensions.gap
    : 30);
  const historyHeight = Math.min(320, historyContentHeight);
  const recordSearch = (value: string) => { const normalized = shared ? '' : value.trim(); if (normalized.length > 1) history.record(normalized); };
  const closeSearch = () => { setOpen(false); setListExpanded(false); setFiltersOpen(false); setSelectedPlace(null); };

  useEffect(() => {
    const readDimensions = () => {
      const styles = window.getComputedStyle(document.documentElement);
      const read = (token: string, fallback: number) => {
        const value = Number.parseFloat(styles.getPropertyValue(token));
        return Number.isFinite(value) ? value : fallback;
      };
      setSearchDimensions({
        padding: read('--ui-search-padding', 10),
        gap: read('--ui-search-gap', 3),
        rowHeight: read('--ui-search-row-height', 32),
      });
    };
    readDimensions();
    window.addEventListener('shantu-material-change', readDimensions);
    return () => window.removeEventListener('shantu-material-change', readDimensions);
  }, []);

  const navigateResults = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault(); event.stopPropagation(); input?.focus(); closeSearch();
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const target = event.target;
    if (!(target === input || (target instanceof Element && target.matches('[data-place-result]')))) return;
    const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-search-owner="place"] [data-place-result]'));
    if (!buttons.length) return;
    event.preventDefault();
    const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const next = event.key === 'ArrowDown' ? (current + 1) % buttons.length : current <= 0 ? buttons.length - 1 : current - 1;
    buttons[next]?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      if (isLayoutInteraction(event)) return;
      if (
        event.target instanceof Node &&
        !root.current?.contains(event.target) &&
        !(event.target instanceof Element && event.target.closest('[data-search-owner="place"]'))
      ) closeSearch();
    };
    document.addEventListener('pointerdown', dismiss, true);
    return () => document.removeEventListener('pointerdown', dismiss, true);
  }, [open]);

  return (
    <div
      ref={root}
      className="place-search"
    >
      <form aria-label="地图地点搜索" onSubmit={(event) => {
        event.preventDefault();
        if (composing) return;
        recordSearch(query);
        setSelectedPlace(null);
        onOpen();
        setOpen(true);
        if (search.isCoordinateQuery && search.places.length === 1) {
          const place = search.places[0]!;
          setSelectedPlace(place);
          setListExpanded(false);
          setFiltersOpen(false);
          input?.blur();
          onSelect(place);
          return;
        }
        if (!shared) search.searchNow();
      }}>
        <input
          ref={setInput}
          className="place-search-input"
          type="search"
          aria-label="搜索地点"
          maxLength={shared ? 8192 : 120}
          onPaste={(event) => {
            const text = event.clipboardData.getData('text/plain').trim();
            if (!PLACE_LINK.test(text) && !/[\r\n]/.test(text)) return;
            event.preventDefault();
            const clean = text.replace(/[\r\n]+/g, ' ');
            setQuery(PLACE_LINK.test(text) ? clean.slice(0, 8193) : clean.slice(0, 120));
            setSelectedPlace(null);
            setListExpanded(false);
            setFiltersOpen(false);
            setOpen(true);
          }}
          placeholder="搜索地点或粘贴位置链接"
          title={title}
          value={query}
          autoComplete="off"
          enterKeyHint="search"
          aria-controls={open ? 'place-search-results' : undefined}
          onKeyDown={navigateResults}
          onFocus={() => { onOpen(); setOpen(true); }}
          onClick={() => { onOpen(); setOpen(true); }}
          onChange={(event) => { setQuery(event.target.value); setSelectedPlace(null); setListExpanded(false); setOpen(true); }}
          onCompositionStart={() => setComposing(true)}
          onCompositionEnd={() => setComposing(false)}
        />
        {query && <button type="button" className="place-search-clear" aria-label="清空地点搜索" onClick={() => {
          setQuery('');
          setSelectedPlace(null);
          setListExpanded(false);
          setFiltersOpen(false);
          search.resetOptions();
          input?.focus();
        }}><X size={14} /></button>}
        <button type="submit" className="icon-button" aria-label="搜索地点并显示结果"><Search size={17} /></button>
      </form>
      {open && <FloatingSearch
        anchor={input}
        owner="place"
        scrollable
        desktop={desktopShell}
        maxHeight={selectedPlace ? 240 : historyView ? historyHeight : listExpanded ? 450 : 340}
        expandToViewport={selectedPlace !== null || listExpanded}
      >
        <dialog open
          id="place-search-results"
          className="place-search-results glass suggestion-surface"
          aria-modal={false}
          data-app-back="50"
          aria-label="地点搜索结果"
          onKeyDown={navigateResults}
        >
          <div className="place-search-heading">
            <span className="place-search-heading-title">{selectedPlace ? '已选地点' : historyView ? '搜索记录' : <>{'\u5730\u70b9\u641c\u7d22'} · {'\u5df2\u8f7d'} {search.places.length} {'\u6761'}</>}</span>
            <div className="place-search-heading-actions">
              {!historyView && !selectedPlace && !shared && <>
                <button type="button" className="place-search-filter-toggle" aria-expanded={filtersOpen} onClick={() => setFiltersOpen((value) => !value)}>
                  <SlidersHorizontal size={14} /><span>{'\u7b5b\u9009'}</span>
                </button>
                <button type="button" className="place-search-expand-toggle" aria-label={listExpanded ? '\u6536\u8d77\u5217\u8868' : '\u5c55\u5f00\u5217\u8868'} aria-expanded={listExpanded} onClick={() => setListExpanded((value) => !value)}>
                  {listExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}<span>{listExpanded ? '\u6536\u8d77' : '\u5c55\u5f00'}</span>
                </button>
              </>}
              <button className="ui-panel-close" type="button" aria-label={'\u5173\u95ed\u5730\u70b9\u641c\u7d22'} onClick={closeSearch}><X size={18} /></button>
            </div>
          </div>
          {selectedPlace ? <SelectedPlaceCard place={selectedPlace}
            onNavigate={onNavigate ? (place) => { recordSearch(query); closeSearch(); input?.blur(); onNavigate(place); } : undefined}
            onShare={(place) => { recordSearch(query); closeSearch(); input?.blur(); onShare(place); }}
            onReturn={() => setSelectedPlace(null)}
          /> : historyView ? <SearchHistoryList
            entries={history.entries}
            onRestore={(savedQuery) => { setSelectedPlace(null); setQuery(savedQuery); setOpen(true); input?.focus(); }}
            onRemove={history.remove}
            onClear={history.clear}
          /> : <>
          {filtersOpen && <SearchOptions
            source={search.source} onSourceChange={search.setSource}
            city={search.city} onCityChange={search.setCity}
            nationwide={search.nationwide} onNationwideChange={search.setNationwide}
          />}
          {filtersOpen && <details className="merchant-service">
            <summary>高德商户检索 · {configuredMerchantEndpoint() ? '已配置' : '未配置'}</summary>
            <p>填写山兔检索服务的 HTTPS 域名。启用后，自动搜索会将关键词和城市发送至该服务。请勿在此填写高德密钥。</p>
            <input type="url" aria-label="山兔检索服务地址" placeholder="https://…" value={serviceUrl} onChange={e => setServiceUrl(e.target.value)} />
            <button type="button" onClick={() => {
              try { configureMerchantEndpoint(serviceUrl); setServiceInfo(serviceUrl.trim() ? '地址已保存，请搜索地点验证服务。' : '已关闭商户检索。'); }
              catch { setServiceInfo('请检查 HTTPS 域名或设备存储权限。'); }
            }}>保存设置</button>
            <output>{serviceInfo}</output>
          </details>}
          <div className="place-search-options">
            {shortAmap && <div className="place-search-more"><button type="button" onClick={() => {
              if (native?.importAmapPlace?.(query)) { closeSearch(); input?.blur(); }
            }}>解析高德链接并核对地点</button></div>}
            {keyword.length >= 2 && (native?.devicePlaceSearch || onPickNamed) &&
              (device || !search.places.some(place => normalizeName(place.name) === normalizeName(keyword))) &&
              <div className="place-search-more">
                {onPickNamed && keyword.length <= 60 && <button type="button" onClick={() => {
                  closeSearch(); input?.blur(); onPickNamed(keyword);
                }}>用此名称在地图上选点</button>}
                {native?.devicePlaceSearch && <button type="button" disabled={device?.busy} onClick={findMore}>用手机系统查</button>}
                {device?.message && <small role="status">{device.message}</small>}
              </div>}
            <PlaceResultList places={search.places} query={query} near={center} onExpandDetail={() => setListExpanded(true)} onNavigate={onNavigate ? (place) => {
              recordSearch(query); closeSearch(); input?.blur(); onNavigate(place);
            } : undefined} onSelect={(place) => {
              recordSearch(query); setSelectedPlace(place); setListExpanded(false); setFiltersOpen(false); onSelect(place);
            }} onShare={(place) => { recordSearch(query); closeSearch(); input?.blur(); onShare(place); }} />
            <SearchFeedback
              error={search.error && search.places.length && !lookup.places.length ? '在线搜索提示 · ' + search.error : search.error} busy={search.busy} warnings={search.warnings}
              suggestions={search.suggestions}
              onSuggestion={(suggestion) => {
                setQuery(suggestion.query);
                setSelectedPlace(null);
                setOpen(true);
                recordSearch(suggestion.query);
                search.setCity(suggestion.city ?? '');
                search.searchNow();
              }}
              hasResults={search.places.length > 0}
            />
            {query.trim().length === 1 && <p>请再输入一个字以开始搜索。</p>}
          </div>
          {!search.isCoordinateQuery && <SearchFooter loadedCount={search.places.length} hasMore={!!search.next} busy={search.busy} onLoadMore={search.loadMore} source={search.source} />}
          </>}
        </dialog>
      </FloatingSearch>}
    </div>
  );
}
