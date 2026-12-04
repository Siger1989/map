import { useEffect, useRef, useState } from 'react';
import {
  SAVED_MEASUREMENTS_KEY,
  parseSavedMeasurements,
  saveMeasurement,
  writeSavedMeasurements,
  type SavedMeasurement,
} from './saved';
import type { MeasurePoint } from './data';

export function useSavedMeasurements() {
  const [items, setItems] = useState<SavedMeasurement[]>([]),
    [error, setError] = useState('');
  const current = useRef(items),
    ready = useRef(false);
  const [removed, setRemoved] = useState<SavedMeasurement | null>(null);
  useEffect(() => {
    const read = () => {
      try {
        current.current = parseSavedMeasurements(
          localStorage.getItem(SAVED_MEASUREMENTS_KEY),
        );
        setItems(current.current);
        ready.current = true;
      } catch (e) {
        ready.current = false;
        setError(e instanceof Error ? e.message : '无法读取已保存测量');
      }
    };
    const changed = (e: StorageEvent) => {
      if (e.key === SAVED_MEASUREMENTS_KEY || e.key === null) read();
    };
    read();
    window.addEventListener('guanyun-data-changed', read);
    window.addEventListener('storage', changed);
    return () => {
      window.removeEventListener('guanyun-data-changed', read);
      window.removeEventListener('storage', changed);
    };
  }, []);
  const commit = (next: SavedMeasurement[]) => {
    if (!ready.current) return false;
    try {
      writeSavedMeasurements(localStorage, next);
      current.current = next;
      setItems(next);
      setError('');
      window.dispatchEvent(new Event('guanyun-data-changed'));
      return true;
    } catch {
      setError('保存到地图失败，请检查本机存储后重试；原记录已保留');
      return false;
    }
  };
  return {
    items,
    error,
    ready: ready.current,
    canRestore: !!removed,
    save: (points: MeasurePoint[], id: string, customName?: string) => {
      try {
        return commit(
          saveMeasurement(current.current, points, id, Date.now(), customName),
        );
      } catch (e) {
        setError(e instanceof Error ? e.message : '无法保存测量');
        return false;
      }
    },
    remove: (id: string) => {
      const item = current.current.find((p) => p.id === id);
      if (item && commit(current.current.filter((p) => p.id !== id))) {
        setRemoved(item);
        return true;
      }
      return false;
    },
    restoreItem: (item: SavedMeasurement) => {
      const existing = current.current.find((p) => p.id === item.id);
      if (existing) return JSON.stringify(existing) === JSON.stringify(item);
      const restored = commit([...current.current, { ...item, points: item.points.map((p) => ({ ...p, coordinates: [...p.coordinates] })) }]);
      if (restored) setRemoved(null);
      return restored;
    },
    restore: () => {
      if (
        removed &&
        !current.current.some((p) => p.id === removed.id) &&
        commit([...current.current, removed])
      )
        setRemoved(null);
    },
  };
}
