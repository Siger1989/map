import type { PositionFix } from '../position/types';
import { coordinate } from '../navigation/types.ts';
import type { TripExtras } from './context';

export function needsOrigin(text: string): boolean {
  const s=text.replace(/\s+/g,'');
  if(!s || /(?:不要|不用|无需|禁止|不需要|别|不按|不从|不使用|不共享|不想|不允许|关闭|禁止获取).{0,10}(?:定位|位置|地址|我这里|坐标|我这)/.test(s))return false;
  if(/(?:我(?:的)?(?:当前|现在|目前|实时)?(?:位置|定位|地址|在哪|在什么地方|在什么位置|所在位置|所在地址|附近|周边|这里|这儿|这边)|从(?:这里|这儿|我这)|当前位置|当前地址|按定位|根据定位|以我为中心|从身边)/.test(s))return true;
  if(/(?:从|由|以).{1,30}(?:出发|开始|骑行|步行|到|为起点)|(?:词语|用法|解释|什么是|怎么写|翻译|定义|意思)/.test(s))return false;
  if(/^(?:帮我|给我|推荐|查下|查找|搜一下|找找|看看|请|想|去|今天|明天|周末|规划|安排|一下|一下子|一条|个|一个)*(?:附近|周边|本地|周围|就近)/.test(s))return true;
  // An unqualified outing starts here. A named destination by itself doesn't need GPS.
  const outing=s.replace(/(?:给我|帮我|请|我想|我打算|我准备|我要|明天|今天|周末|想去|打算|去|想|一下|安排|规划|制定|推荐|生成|做|来|一个|一条|一份|个|份|旅游|旅行|半天|一天|半日|一日|游玩|的|游|吧|路线|攻略|行程|[，。！？、,!?])/g,'');
  return /骑行|徒步|散步|自驾|步行|一日游|半日游|做.{0,4}攻略|规划.{0,4}行程/.test(s) && /^(?:骑行|徒步|散步|自驾|步行)?(?:环线)?$/.test(outing);
}

function fresh(f:PositionFix|null|undefined): f is PositionFix {
  return !!f && f.provider!=='ip' && coordinate(f.coordinates) && Date.now()-f.timestamp>=-5000 &&
    Date.now()-f.timestamp<60_000 && Number.isFinite(f.accuracy) && f.accuracy>=0 && f.accuracy<3000;
}

export async function getAutoOrigin(readFix:()=>PositionFix|null|undefined,locate:(()=>void)|undefined,signal:AbortSignal):Promise<TripExtras> {
  signal.throwIfAborted();
  let fix=readFix();
  if(!fresh(fix) && locate){
    locate();
    const end=Date.now()+8000;
    while(!signal.aborted && Date.now()<end){
      fix=readFix();
      if(fresh(fix))break;
      await new Promise(r=>setTimeout(r,150));
    }
  }
  signal.throwIfAborted();
  if(!fresh(fix))throw new Error('暂时无法获取可靠的当前位置。请检查定位权限，或关闭自动定位并输入出发地点。');
  const [lng,lat]=fix.coordinates;
  const reverse=new AbortController();
  const cancel=()=>reverse.abort();
  signal.addEventListener('abort',cancel,{once:true});
  let detail='';
  const timer=setTimeout(cancel,2000);
  try {
    const url='https://photon.komoot.io/reverse?lat='+lat.toFixed(4)+'&lon='+lng.toFixed(4)+'&limit=1';
    const response=await fetch(url,{signal:reverse.signal});
    if(response.ok){
      const data=await response.json() as {features?:{properties?:Record<string,unknown>}[]};
      const p=data.features?.[0]?.properties;
      if(p)detail=[...new Set([p.state,p.city,p.district,p.street,p.name].filter(x=>typeof x==='string'))].join(' ').slice(0,110);
    }
  } catch { /* The fix is still useful without a street label. */ }
  finally { clearTimeout(timer); signal.removeEventListener('abort',cancel); }
  signal.throwIfAborted();
  const height=Number.isFinite(fix.mslAltitudeMeters)?'，海拔约 '+Math.round(fix.mslAltitudeMeters!)+' 米':'';
  return {origin:{name:'当前位置',coordinates:[lng,lat],source:'device',detail},
    text:'当前位置 '+detail+'（经度 '+lng.toFixed(5)+'，纬度 '+lat.toFixed(5)+'，精度约 '+Math.round(fix.accuracy)+' 米'+height+'）'};
}
