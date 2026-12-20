import { useEffect, useRef, useState } from 'react';
import {
  searchPlacesDetailed,
  type PlaceSearchSource,
  type SearchPageToken,
} from './provider';
import type { Coordinate, RoutePlace } from './types';
import { configuredMerchantEndpoint, findMerchants, merchantConfigChanged } from './merchantSearch';
import { openPlaces, mergeOpenPlaces } from './openPlaces';
import { gazetteerPlaces, supplementPlaces } from './localGazetteer';
import { formatCoordinateQuery, parseCoordinateQuery } from '../coordinates/coordinateQuery.ts';

export type DetailedPlaceSearch = Awaited<ReturnType<typeof searchPlacesDetailed>>;

type SearchResponse = {
  key: string;
  places: RoutePlace[];
  suggestions: DetailedPlaceSearch['suggestions'];
  warnings: string[];
  error: string;
  next?: SearchPageToken;
};

function appendUnique<T>(current: T[], incoming: T[], keyOf: (item: T) => string): T[] {
  const seen = new Set(current.map(keyOf));
  const result = [...current];
  for (const item of incoming) {
    const key = keyOf(item);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(item);
  }
  return result;
}

function placeKey(place: RoutePlace) {
  return [place.source ?? '', place.name.trim().toLocaleLowerCase(), place.detail?.trim().toLocaleLowerCase() ?? '', place.coordinates[0], place.coordinates[1]].join('|');
}
function suggestionKey(suggestion: DetailedPlaceSearch['suggestions'][number]) {
  return [suggestion.query.trim().toLocaleLowerCase(), suggestion.city?.trim().toLocaleLowerCase() ?? '', suggestion.label.trim().toLocaleLowerCase()].join('|');
}

/** Shared search policy for the map search and each route stop. */
export function usePlaceSearch({
  query,
  enabled,
  composing = false,
  near,
}: {
  query: string;
  enabled: boolean;
  composing?: boolean;
  near: Coordinate | null;
}) {
  const [source, setSource] = useState<PlaceSearchSource>('auto');
  const [city, setCity] = useState('');
  const [nationwide, setNationwide] = useState(false);
  const [response, setResponse] = useState<SearchResponse | null>(null);
  const [busyKey, setBusyKey] = useState('');
  const [revision, setRevision] = useState(0);
  const coordinateInput = composing ? { status: 'not-coordinate' as const } : parseCoordinateQuery(query);
  const nearRef = useRef(near);
  const requestRef = useRef<AbortController | null>(null);
  const pageRequestRef = useRef<AbortController | null>(null);
  const pageLoadingRef = useRef(false);
  const [merchantUrl, setMerchantUrl] = useState(configuredMerchantEndpoint);
  const [merchants, setMerchants] = useState<{key: string; places: RoutePlace[]; warning?: string; busy?: boolean} | null>(null);
  const searchKey = JSON.stringify([query, enabled, composing, source, city, nationwide, revision, merchantUrl]);
  useEffect(() => {
    const update = () => setMerchantUrl(configuredMerchantEndpoint());
    window.addEventListener(merchantConfigChanged, update);
    return () => window.removeEventListener(merchantConfigChanged, update);
  }, []);
  // Keep this independent from slower global fallback queries. No device location,
  // saved marker data, share links or API keys travel in this request.
  useEffect(() => {
    if (!merchantUrl || !enabled || composing || source !== 'auto' || query.trim().length < 2 ||
        coordinateInput.status !== 'not-coordinate') return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setMerchants({ key: searchKey, places: [], busy: true });
      try {
        const results = await findMerchants(merchantUrl, query, nationwide ? '' : city, controller.signal);
        if (!controller.signal.aborted) setMerchants({ key: searchKey, places: results });
      } catch {
        if (!controller.signal.aborted) setMerchants({ key: searchKey, places: [], warning: '高德商户检索暂不可用，其他来源仍可使用。' });
      }
    }, 500);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [merchantUrl, enabled, composing, source, query, nationwide, city, coordinateInput.status, searchKey]);
  const merchant = merchants?.key === searchKey ? merchants : null;
  const currentResponse = response?.key === searchKey ? response : null;
  const coordinatePlace: RoutePlace | null = enabled && coordinateInput.status === 'valid'
    ? {
        name: '坐标位置',
        detail: `WGS84 · ${formatCoordinateQuery(coordinateInput.coordinate)}`,
        coordinates: coordinateInput.coordinate,
        precision: 'unknown',
        coordinateSystem: 'WGS84',
      }
    : null;
  const [openResults, setOpenResults] = useState<{ key: string; places: RoutePlace[] } | null>(null);
  useEffect(() => {
    if (!enabled || composing || source !== 'auto' || coordinateInput.status !== 'not-coordinate') return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void openPlaces(query, nationwide ? '' : city, nearRef.current, controller.signal).then(results => {
        if (!controller.signal.aborted) setOpenResults({ key: searchKey, places: results });
      }).catch(() => { /* Missing optional region pack must not block other providers. */ });
    }, 150);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [enabled, composing, source, coordinateInput.status, query, nationwide, city, searchKey]);
  const [gazetteer, setGazetteer] = useState<{ key: string; places: RoutePlace[] } | null>(null);
  useEffect(() => {
    if (!enabled || composing || source !== 'auto' || (city.trim() && !nationwide) || coordinateInput.status !== 'not-coordinate') return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void gazetteerPlaces(query, nearRef.current, controller.signal).then(results => {
        if (!controller.signal.aborted) setGazetteer({ key: searchKey, places: results });
      }).catch(() => { /* Older installations may not bundle the optional offline index. */ });
    }, 240);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [enabled, composing, source, city, nationwide, coordinateInput.status, query, searchKey]);
  const online = merchant?.places.length ? appendUnique(merchant.places, currentResponse?.places ?? [],
    place => place.name + '|' + place.coordinates.map(n => n.toFixed(5)).join(',')) : currentResponse?.places ?? [];
  const candidates = mergeOpenPlaces(online, openResults?.key === searchKey ? openResults.places : []);
  const places = coordinatePlace ? [coordinatePlace] : supplementPlaces(candidates,
    gazetteer?.key === searchKey ? gazetteer.places : [], query);
  const suggestions = currentResponse?.suggestions ?? [];
  const warnings = merchant?.warning ? [merchant.warning, ...currentResponse?.warnings ?? []] : currentResponse?.warnings ?? [];
  const error = enabled && coordinateInput.status === 'invalid'
    ? coordinateInput.error
    : currentResponse?.error ?? '';
  const next = currentResponse?.next;
  const busy = coordinateInput.status !== 'not-coordinate' ? false : busyKey === searchKey || !!merchant?.busy;

  useEffect(() => {
    nearRef.current = near;
  }, [near]);

  useEffect(() => {
    if (!enabled || composing || query.trim().length < 2 || coordinateInput.status !== 'not-coordinate') return;

    const controller = new AbortController();
    requestRef.current = controller;
    const timer = window.setTimeout(async () => {
      setBusyKey(searchKey);
      try {
        const result = await searchPlacesDetailed(
          query,
          nearRef.current,
          controller.signal,
          source,
          { city: city.trim() || undefined, nationwide },
        );
        if (controller.signal.aborted || requestRef.current !== controller) return;
        setResponse({
          key: searchKey,
          places: result.places,
          suggestions: result.suggestions,
          warnings: result.warnings,
          error: !result.places.length && !result.suggestions.length && !result.warnings.length
            ? '\u672a\u627e\u5230\u5730\u70b9\u3002\u53ef\u5c1d\u8bd5\u8865\u5145\u57ce\u5e02\u3001\u5207\u6362\u6570\u636e\u6e90\u6216\u6269\u5c55\u81f3\u5168\u56fd\u3002'
            : '',
          next: result.next,
        });
      } catch (reason) {
        if (!controller.signal.aborted && requestRef.current === controller) {
          setResponse({
            key: searchKey,
            places: [],
            suggestions: [],
            warnings: [],
            error: reason instanceof Error ? reason.message : '\u641c\u7d22\u670d\u52a1\u6682\u65f6\u4e0d\u53ef\u7528\uff0c\u8bf7\u7a0d\u540e\u518d\u8bd5\u3002',
          });
        }
      } finally {
        if (requestRef.current === controller) {
          requestRef.current = null;
          setBusyKey((current) => current === searchKey ? '' : current);
        }
      }
    }, 500);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
      requestRef.current?.abort();
      requestRef.current = null;
      pageRequestRef.current?.abort();
      pageRequestRef.current = null;
      pageLoadingRef.current = false;
    };
  }, [query, enabled, composing, source, city, nationwide, revision, searchKey, coordinateInput.status]);

  const searchNow = () => setRevision((value) => value + 1);
  const loadMore = async () => {
    const page = next;
    if (!page || busy || pageLoadingRef.current || !enabled || query.trim().length < 2) return;
    pageLoadingRef.current = true;
    requestRef.current?.abort();
    pageRequestRef.current?.abort();
    setBusyKey(searchKey);
    const controller = new AbortController();
    requestRef.current = controller;
    pageRequestRef.current = controller;
    try {
      const result = await searchPlacesDetailed(
        query,
        nearRef.current,
        controller.signal,
        source,
        { city: city.trim() || undefined, nationwide, page },
      );
      if (controller.signal.aborted || requestRef.current !== controller) return;
      setResponse((current) => {
        if (current?.key !== searchKey) return current;
        return {
          ...current,
          places: appendUnique(current.places, result.places, placeKey),
          suggestions: appendUnique(current.suggestions, result.suggestions, suggestionKey),
          warnings: appendUnique(current.warnings, result.warnings, (warning) => warning.trim().toLocaleLowerCase()),
          next: result.next,
        };
      });
    } catch (reason) {
      if (!controller.signal.aborted && requestRef.current === controller) {
        setResponse((current) => current?.key === searchKey
          ? { ...current, error: reason instanceof Error ? reason.message : '\u52a0\u8f7d\u66f4\u591a\u7ed3\u679c\u5931\u8d25\u3002' }
          : current);
      }
    } finally {
      if (pageRequestRef.current === controller) {
        pageRequestRef.current = null;
        pageLoadingRef.current = false;
      }
      if (requestRef.current === controller) {
        requestRef.current = null;
        if (!controller.signal.aborted) setBusyKey((current) => current === searchKey ? '' : current);
      }
    }
  };

  const resetOptions = () => {
    setSource('auto');
    setCity('');
    setNationwide(false);
  };

  return {
    source,
    setSource,
    city,
    setCity,
    nationwide,
    setNationwide,
    places,
    isCoordinateQuery: enabled && !composing && coordinateInput.status !== 'not-coordinate',
    suggestions,
    warnings,
    error,
    busy,
    next,
    loadMore,
    searchNow,
    resetOptions,
  };
}
