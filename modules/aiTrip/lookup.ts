import { openPlaces, nearbyOpenCity } from '../navigation/openPlaces';
import { configuredMerchantEndpoint, findMerchants } from '../navigation/merchantSearch';
import { searchPlacesDetailed } from '../navigation/provider';
import { matchStop, type Match, type Stop } from './plan';
import type { TripExtras } from './context';

export async function locateTrip(stops: Stop[], signal: AbortSignal, sample = false, extras:TripExtras = {}, onProgress?:(rows:Match[])=>void) {
  const results:Match[]=stops.map(stop=>({...stop,options:[],selected:-1}));
  const resolve=async (stop:Stop):Promise<Match>=>{
    const here=/^(当前位置|我的位置|当前定位|出发位置|我的当前位置|我现在的位置)$/.test(stop.name);
    const refs=here ? (extras.origin ? [extras.origin] : []) :
      (extras.references || []).filter(p=>p.name===stop.name);
    if(here || refs.length)return {...stop,options:refs,selected:refs.length===1?0:-1};

    const city=stop.city.trim().replace(/市$/,'');
    const name=city && stop.name.startsWith(city) ? stop.name.slice(city.length).replace(/^市/,'').trim() : '';
    const query=name.length>=2 ? name : stop.name;
    const local=await openPlaces(query,'',null,signal).catch(()=>[]);
    signal.throwIfAborted();
    const initial=matchStop(stop,local);
    if(initial.selected>=0)return initial;
    const candidate=initial.options[0];
    if(candidate?.source==='osm' && candidate.detail?.startsWith('云南 · ') &&
        initial.options.filter(x=>x.name===candidate.name).length===1 &&
        await nearbyOpenCity(candidate.coordinates,city,signal)){
      const supported=matchStop(stop,local.map(p=>p===candidate ?
        {...p,detail:city+'市附近 · '+p.detail} : p));
      if(supported.selected>=0)return supported;
    }
    if(sample)return initial;
    const timeout=new AbortController();
    const cancel=()=>timeout.abort();
    signal.addEventListener('abort',cancel,{once:true});
    const handle=setTimeout(cancel,6500);
    try {
      // Send only the requested place and city. Never send the rest of the chat.
      const [online,merchants]=await Promise.all([
        searchPlacesDetailed(query,null,timeout.signal,'auto',{city:stop.city}).then(x=>x.places).catch(()=>[]),
        findMerchants(configuredMerchantEndpoint(),query,stop.city,timeout.signal).catch(()=>[]),
      ]);
      signal.throwIfAborted();
      return matchStop(stop,[...merchants,...online,...local]);
    } finally {
      clearTimeout(handle);
      signal.removeEventListener('abort',cancel);
    }
  };
  // Resolve independently, keeping holes so unfinished stops never get bridged.
  let cursor=0;
  async function worker(){
    while(cursor<stops.length){
      signal.throwIfAborted();
      const i=cursor++;
      results[i]=await resolve(stops[i]!);
      signal.throwIfAborted();
      onProgress?.(results.slice());
    }
  }
  await Promise.all(Array.from({length:Math.min(stops.length,3)},worker));
  return results;
}
