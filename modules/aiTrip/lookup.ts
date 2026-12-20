import { openPlaces } from '../navigation/openPlaces';
import { configuredMerchantEndpoint, findMerchants } from '../navigation/merchantSearch';
import { searchPlacesDetailed } from '../navigation/provider';
import { matchStop, type Match, type Stop } from './plan';
import type { TripExtras } from './context';

export async function locateTrip(stops: Stop[], signal: AbortSignal, sample = false, extras:TripExtras = {}) {
  const results: Match[] = [];
  // Keep requests bounded. The provider gets names and city, never chat history or GPS.
  for (let i = 0; i < stops.length; i += 2) {
    signal.throwIfAborted();
    const pair = await Promise.all(stops.slice(i,i+2).map(async stop => {
      const here = /^(当前位置|我的位置|当前定位|出发位置)$/.test(stop.name);
      const refs = here ? (extras.origin ? [extras.origin] : []) :
        (extras.references || []).filter(p => p.name === stop.name);
      if (here || refs.length) return {...stop,options:refs,selected:refs.length===1?0:-1};
      const local = await openPlaces(stop.name, '', null, signal).catch(() => []);
      signal.throwIfAborted();
      if (sample) {
        const row = matchStop(stop, local);
        if (row.options.filter(p => p.name === stop.name).length === 1) row.selected = 0;
        return row;
      }
      const timeout = new AbortController();
      const cancel = () => timeout.abort();
      signal.addEventListener('abort', cancel, {once:true});
      const handle = setTimeout(cancel, 8500);
      try {
        const [online, merchants] = await Promise.all([
          searchPlacesDetailed(stop.name,null,timeout.signal,'auto',{city:stop.city}).then(x=>x.places).catch(()=>[]),
          findMerchants(configuredMerchantEndpoint(),stop.name,stop.city,timeout.signal).catch(()=>[]),
        ]);
        signal.throwIfAborted();
        return matchStop(stop, [...merchants, ...online, ...local]);
      } finally {
        clearTimeout(handle);
        signal.removeEventListener('abort',cancel);
      }
    }));
    results.push(...pair);
  }
  return results;
}
