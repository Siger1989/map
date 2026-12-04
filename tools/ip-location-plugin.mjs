function validCoordinates(longitude, latitude) {
  return (
    typeof longitude === 'number' &&
    typeof latitude === 'number' &&
    Number.isFinite(longitude) &&
    Number.isFinite(latitude) &&
    Math.abs(longitude) <= 180 &&
    Math.abs(latitude) <= 90
  );
}

async function fetchIpCoordinates(signal) {
  try {
    const response = await fetch('https://ipwho.is/', { signal, cache: 'no-store' });
    if (response.ok) {
      const data = await response.json();
      if (data?.success === true && validCoordinates(data.longitude, data.latitude)) {
        return [data.longitude, data.latitude];
      }
    }
  } catch {
    // Try secondary upstream below.
  }
  const fallback = await fetch('http://ip-api.com/json/?fields=status,lat,lon', { signal, cache: 'no-store' });
  if (!fallback.ok) throw new Error('IP location unavailable');
  const data = await fallback.json();
  if (data?.status === 'success' && validCoordinates(data.lon, data.lat)) {
    return [data.lon, data.lat];
  }
  throw new Error('Invalid IP location');
}

export function ipLocationVitePlugin() {
  return {
    name: 'shantu-ip-location',
    enforce: 'pre',
    configureServer(server) {
      server.middlewares.use('/api/location/ip', async (req, res) => {
        if (req.method !== 'GET') {
          res.statusCode = 405;
          res.end('Method not allowed');
          return;
        }
        const abort = new AbortController();
        const timer = setTimeout(() => abort.abort(), 8000);
        const cancel = () => abort.abort();
        res.once('close', cancel);
        try {
          const coordinates = await fetchIpCoordinates(abort.signal);
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          res.end(
            JSON.stringify({
              coordinates,
              accuracy: 50000,
              timestamp: Date.now(),
              source: 'network',
              provider: 'ip',
            }),
          );
        } catch {
          res.statusCode = 502;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          res.end(JSON.stringify({ error: 'IP定位暂不可用，请检查网络或切换自动定位。' }));
        } finally {
          clearTimeout(timer);
          res.removeListener('close', cancel);
        }
      });
    },
  };
}
