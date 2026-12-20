import { coordinate, type RoutePlace } from './types.ts';

type Device = {
  devicePlaceSearch?(text: string): string;
  devicePlaceResult?(token: string): string;
  importAmapPlace?(text: string): boolean;
};
export function deviceBridge(): Device | undefined {
  if (typeof window !== 'undefined') return (window as unknown as { GuanyunNative?: Device }).GuanyunNative;
}

export async function queryDevice(text: string, signal: AbortSignal, bridge = deviceBridge()): Promise<RoutePlace[]> {
  if (!bridge?.devicePlaceResult || !bridge.devicePlaceSearch || text.trim().length < 2 || text.length > 120 || /:\/\/|geo:|www\./i.test(text)) return [];
  signal.throwIfAborted();
  const token = bridge.devicePlaceSearch(text);
  if (!token) throw new Error('unavailable');
  for (let i = 0; i < 55; i++) {
    await new Promise(resolve => setTimeout(resolve, 150));
    signal.throwIfAborted();
    const data = JSON.parse(bridge.devicePlaceResult(token));
    if (data.state === 'pending') continue;
    if (data.state !== 'ok' || !Array.isArray(data.places)) throw new Error('unavailable');
    const result: RoutePlace[] = [];
    for (const item of data.places.slice(0, 5)) {
      if (!coordinate(item?.coordinates) || typeof item.name !== 'string' || !item.name.trim()) continue;
      result.push({ name: item.name, coordinates: item.coordinates, source: 'device', precision: 'unknown',
        detail: [item.detail, '手机系统 · 请核对位置'].filter(Boolean).join(' · ') });
    }
    return result;
  }
  throw new Error('timeout');
}
