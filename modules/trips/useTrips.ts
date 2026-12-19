'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  TRIP_CALENDAR_PERMISSION_EVENT,
  TRIP_INCOMING_EVENT,
  hasNativeCalendarPermission,
  hasNativeTripBridge,
  readNativeUpcomingCalendarEvents,
  requestNativeCalendarPermission,
  takePendingNativeTripText,
} from './nativeBridge';
import { createDemoTrips, parseCalendarEventsToTrips, parseTripText } from './parser';
import type { TripFilter, TripRecord } from './types';

const STORAGE_KEY = 'shantu-trips-v1';
const VISIBLE_KEY = 'shantu-trips-visible-v1';

function loadStoredTrips(): TripRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (t): t is TripRecord =>
        Boolean(t && typeof t.id === 'string' && t.from?.coordinates?.length === 2 && t.to?.coordinates?.length === 2),
    );
  } catch {
    return [];
  }
}

function loadStoredVisible(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = window.localStorage.getItem(VISIBLE_KEY);
    return raw === '1';
  } catch {
    return false;
  }
}

export function useTrips(onIncomingImported?: (trip: TripRecord) => void) {
  const [trips, setTrips] = useState<TripRecord[]>(() => loadStoredTrips());
  const [layerVisible, setLayerVisible] = useState<boolean>(() => loadStoredVisible());
  const [filter, setFilter] = useState<TripFilter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const onIncomingRef = useRef(onIncomingImported);
  onIncomingRef.current = onIncomingImported;

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trips));
    } catch {
      // ignore quota errors
    }
  }, [trips]);

  useEffect(() => {
    try {
      window.localStorage.setItem(VISIBLE_KEY, layerVisible ? '1' : '0');
    } catch {
      // ignore
    }
  }, [layerVisible]);

  const sortedTrips = useMemo(
    () => [...trips].sort((a, b) => a.departAt - b.departAt),
    [trips],
  );

  const visibleFilteredTrips = useMemo(() => {
    const list = sortedTrips.filter((t) => t.visible);
    if (filter === 'all') return list;
    if (filter === 'flight') return list.filter((t) => t.category === 'flight');
    return list.filter((t) => t.category !== 'flight');
  }, [sortedTrips, filter]);

  // Keep selectedId pointing to a valid visible trip (defaulting to nearest upcoming)
  useEffect(() => {
    if (!visibleFilteredTrips.length) {
      if (selectedId !== null) setSelectedId(null);
      return;
    }
    if (selectedId && visibleFilteredTrips.some((t) => t.id === selectedId)) return;
    const now = Date.now();
    const nearest = visibleFilteredTrips.find((t) => t.departAt >= now - 3 * 3600_000) ?? visibleFilteredTrips[0];
    setSelectedId(nearest.id);
  }, [visibleFilteredTrips, selectedId]);

  const upsertTrips = useCallback((incoming: TripRecord[]) => {
    if (!incoming.length) return;
    setTrips((prev) => {
      const map = new Map(prev.map((item) => [item.id, item]));
      for (const item of incoming) map.set(item.id, item);
      return [...map.values()].sort((a, b) => a.departAt - b.departAt);
    });
  }, []);

  const importFromText = useCallback(
    (rawText: string, source: 'paste' | 'share' = 'paste'): TripRecord | null => {
      const parsed = parseTripText(rawText, { source });
      if (!parsed) {
        setStatusMessage('未识别出航班号/车次与起降站，请包含如「CA4101 成都天府→北京首都 08:30」或12306短信内容。');
        return null;
      }
      upsertTrips([parsed]);
      setLayerVisible(true);
      setFilter('all');
      setSelectedId(parsed.id);
      setStatusMessage(`已导入 ${parsed.code}（${parsed.from.name} → ${parsed.to.name}）`);
      return parsed;
    },
    [upsertTrips],
  );

  const runCalendarRead = useCallback(() => {
    const events = readNativeUpcomingCalendarEvents(60);
    const parsed = parseCalendarEventsToTrips(events);
    if (!parsed.length) {
      setStatusMessage(`已扫描未来 60 天手机日历（${events.length} 条日程），暂未发现航班或火车行程。`);
      return 0;
    }
    upsertTrips(parsed);
    setLayerVisible(true);
    setFilter('all');
    setSelectedId(parsed[0].id);
    setStatusMessage(`已从手机日历同步 ${parsed.length} 条行程`);
    return parsed.length;
  }, [upsertTrips]);

  const syncFromCalendar = useCallback(() => {
    if (!hasNativeTripBridge()) {
      setStatusMessage('当前为网页预览，手机日历同步请在安卓端山兔中使用；可先粘贴行程文本或点「加载示例」。');
      return;
    }
    if (!hasNativeCalendarPermission()) {
      setStatusMessage('正在请求读取手机日历权限（仅本机解析，不上传云端）…');
      requestNativeCalendarPermission();
      return;
    }
    runCalendarRead();
  }, [runCalendarRead]);

  // Listen for Android calendar permission grant & incoming share/deep-link texts
  useEffect(() => {
    const consumePending = () => {
      const text = takePendingNativeTripText();
      if (!text) return;
      const imported = importFromText(text, 'share');
      if (imported) onIncomingRef.current?.(imported);
    };
    const onPermission = (event: Event) => {
      const granted = Boolean((event as CustomEvent<{ granted?: boolean }>).detail?.granted);
      if (granted) runCalendarRead();
      else setStatusMessage('未授予日历权限，可随时在系统设置中开启，或直接通过系统分享/粘贴导入。');
    };
    consumePending();
    window.addEventListener(TRIP_INCOMING_EVENT, consumePending);
    window.addEventListener(TRIP_CALENDAR_PERMISSION_EVENT, onPermission);
    return () => {
      window.removeEventListener(TRIP_INCOMING_EVENT, consumePending);
      window.removeEventListener(TRIP_CALENDAR_PERMISSION_EVENT, onPermission);
    };
  }, [importFromText, runCalendarRead]);

  const loadDemoTrips = useCallback(() => {
    const demos = createDemoTrips();
    setTrips((prev) => {
      const nonDemo = prev.filter((item) => item.source !== 'demo');
      return [...nonDemo, ...demos].sort((a, b) => a.departAt - b.departAt);
    });
    setLayerVisible(true);
    setFilter('all');
    setSelectedId(demos[0].id);
    setStatusMessage('已加载 4 条演示行程（2 航班 + 1 高铁 + 1 普速火车），可直接点击地图或列表切换。');
  }, []);

  const toggleTripVisible = useCallback((id: string) => {
    setTrips((prev) => prev.map((t) => (t.id === id ? { ...t, visible: !t.visible } : t)));
  }, []);

  const removeTrip = useCallback((id: string) => {
    setTrips((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const clearDemoTrips = useCallback(() => {
    setTrips((prev) => prev.filter((t) => t.source !== 'demo'));
    setStatusMessage('已清除演示示例');
  }, []);

  const adjustTripDelay = useCallback((id: string, deltaMinutes: number) => {
    setTrips((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        const next = Math.max(-360, Math.min(720, Math.round((t.delayMinutes ?? 0) + deltaMinutes)));
        return { ...t, delayMinutes: next === 0 ? undefined : next };
      }),
    );
  }, []);

  const markTripDepartedNow = useCallback((id: string) => {
    const now = Date.now();
    setTrips((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        const next = Math.max(-360, Math.min(720, Math.round((now - t.departAt) / 60_000)));
        return { ...t, delayMinutes: next === 0 ? undefined : next };
      }),
    );
    setStatusMessage('已按当前时刻校准出发时间，将按时间曲线估算实时进度');
  }, []);

  const resetTripDelay = useCallback((id: string) => {
    setTrips((prev) =>
      prev.map((t) => (t.id === id ? { ...t, delayMinutes: undefined } : t)),
    );
  }, []);

  return {
    trips: sortedTrips,
    visibleTrips: visibleFilteredTrips,
    layerVisible,
    setLayerVisible,
    filter,
    setFilter,
    selectedId,
    setSelectedId,
    statusMessage,
    setStatusMessage,
    nativeSupported: hasNativeTripBridge(),
    importFromText,
    syncFromCalendar,
    loadDemoTrips,
    clearDemoTrips,
    toggleTripVisible,
    removeTrip,
    adjustTripDelay,
    markTripDepartedNow,
    resetTripDelay,
  };
}
