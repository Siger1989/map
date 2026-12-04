import { coordinate } from '../../../../modules/navigation/types';

/** Fixed upstreams only; disclose a coarse estimate without returning the user's IP. */
async function resolveIpCoordinates() {
  try {
    const response = await fetch('https://ipwho.is/', { signal: AbortSignal.timeout(8000), cache: 'no-store' });
    if (response.ok) {
      const data = await response.json() as { success?: unknown; latitude?: unknown; longitude?: unknown };
      const coordinates = [data.longitude, data.latitude];
      if (data.success === true && coordinate(coordinates)) return coordinates;
    }
  } catch { /* Fall through to secondary IP provider. */ }
  const fallback = await fetch('http://ip-api.com/json/?fields=status,lat,lon', { signal: AbortSignal.timeout(8000), cache: 'no-store' });
  if (!fallback.ok) throw new Error('IP location unavailable');
  const data = await fallback.json() as { status?: unknown; lat?: unknown; lon?: unknown };
  const coordinates = [data.lon, data.lat];
  if (data.status !== 'success' || !coordinate(coordinates)) throw new Error('Invalid IP location');
  return coordinates;
}

export async function GET() {
  try {
    const coordinates = await resolveIpCoordinates();
    return Response.json({ coordinates, accuracy: 50000, timestamp: Date.now(), source: 'network', provider: 'ip' }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return Response.json({ error: 'IP定位暂不可用，请检查网络或切换自动定位。' }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
  }
}
