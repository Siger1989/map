'use client';
import { useEffect, useRef, useState } from 'react';
import { collectData } from '../dataTransfer/storage';
import type { RoutePlace } from '../navigation/types';
import { selectedContext, type TripExtras } from './context';
import './context.css';

type Fix = { coordinates: [number, number]; timestamp: number; accuracy?: number | null; altitude?: number | null };
type Props = { fix?: Fix | null; locate?: () => void; value: TripExtras; onChange: (next: TripExtras) => void };
type Choice = { id: string; kind: '收藏地点' | '轨迹'; title: string; detail: string; place?: RoutePlace; end?:RoutePlace; summary?: string };

export function TripContext({ fix, locate, value, onChange }: Props) {
  const [busy, setBusy] = useState(''); const [message, setMessage] = useState('');
  const [choices, setChoices] = useState<Choice[]>([]); const [picked, setPicked] = useState<string[]>([]);
  const pending = useRef(false); const abort = useRef<AbortController | null>(null);
  useEffect(() => () => { abort.current?.abort(); abort.current=null; pending.current = false; }, []);
  const currentFix = fix && Date.now() - fix.timestamp < 60_000 && fix.timestamp <= Date.now() + 5000 ? fix : null;
  const waiting = useRef<ReturnType<typeof setTimeout>|null>(null);
  useEffect(()=>()=>{ if (waiting.current) clearTimeout(waiting.current); },[]);
  async function addLocation(f: Fix) {
    if (waiting.current) clearTimeout(waiting.current);
    abort.current?.abort();
    const ctl = new AbortController(); abort.current = ctl;
    const [lng,lat] = f.coordinates;
    const attach = (label:string, alt?:number) => {
      const accuracy = Number.isFinite(f.accuracy) ? '，精度约 '+Math.round(f.accuracy!)+' 米' : '';
      const height = Number.isFinite(alt) ? '，海拔约 '+Math.round(alt!)+' 米' : '';
      onChange({...value,origin:{name:'当前位置',coordinates:[lng,lat],source:'device',detail:label},
        weather:undefined,text:'当前位置 '+label+'（经度 '+lng.toFixed(5)+'，纬度 '+lat.toFixed(5)+accuracy+height+'）'});
    };
    attach('',f.altitude ?? undefined);
    setBusy('已获取位置，正在查询地名和海拔…');
    const timer=setTimeout(()=>ctl.abort(),5200);
    try {
      const [geo,elev] = await Promise.all([
        fetch('https://photon.komoot.io/reverse?lat='+lat.toFixed(4)+'&lon='+lng.toFixed(4)+'&limit=1',{signal:ctl.signal}).then(r=>r.ok?r.json():null).catch(()=>null),
        fetch('https://api.open-meteo.com/v1/elevation?latitude='+lat.toFixed(4)+'&longitude='+lng.toFixed(4),{signal:ctl.signal}).then(r=>r.ok?r.json():null).catch(()=>null),
      ]);
      if (abort.current!==ctl) return;
      const p=(geo as {features?:{properties?:Record<string,string>}[]}|null)?.features?.[0]?.properties;
      const label=[p?.state,p?.city,p?.district,p?.name].filter((a,i,l)=>typeof a==='string'&&l.indexOf(a)===i).join(' ').slice(0,110);
      const height=(elev as {elevation?:number[]}|null)?.elevation?.[0];
      attach(label,Number.isFinite(height)?height:f.altitude??undefined);
      setMessage(label||'已添加坐标，地名未查到时可以在消息里补充城市。');
    } finally { clearTimeout(timer);if(abort.current===ctl)setBusy(''); }
  }
  function useCurrent() {
    if (currentFix) { void addLocation(currentFix); return; }
    pending.current=true;setBusy('正在定位…');setMessage('');locate?.();
    waiting.current=setTimeout(()=>{
      if(pending.current){pending.current=false;setBusy('');setMessage('暂时没有新定位，请核对定位权限，或输入出发地点。');}
    },15000);
  }
  useEffect(()=>{if(pending.current && currentFix){pending.current=false;void addLocation(currentFix);}},[fix]);
  async function weather() {
    const point=value.origin;
    if(!point){setMessage('请先添加当前位置。');return;}
    const ctl=new AbortController();abort.current=ctl;setBusy('正在查询天气…');
    const timer=setTimeout(()=>ctl.abort(),8000);
    try {
      const q=new URLSearchParams({latitude:point.coordinates[1].toFixed(3),longitude:point.coordinates[0].toFixed(3),
        daily:'temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max',forecast_days:'2',timezone:'auto'});
      const r=await fetch('https://api.open-meteo.com/v1/forecast?'+q,{signal:ctl.signal});
      if(!r.ok)throw Error();
      const d=(await r.json() as {daily:{time:string[];temperature_2m_min:number[];temperature_2m_max:number[];precipitation_probability_max:number[];wind_speed_10m_max:number[]}}).daily;
      const rows=d.time.map((day:string,i:number)=>{
        const vals=[d.temperature_2m_min[i],d.temperature_2m_max[i],d.precipitation_probability_max[i],d.wind_speed_10m_max[i]];
        if(!vals.every(Number.isFinite))throw Error();
        return day+' '+vals[0]+'–'+vals[1]+'°C，降水概率 '+vals[2]+'%，最大风速 '+vals[3]+' km/h';
      });
      if(!rows.length||ctl.signal.aborted)throw Error();
      onChange({...value,weather:'出发地预报（Open-Meteo）\n'+rows.join('\n')});
      setMessage('已加入今天和明天的预报。');
    } catch { setMessage('天气查询失败，未添加预报。'); }
    finally { clearTimeout(timer); setBusy(''); }
  }
  function loadChoices(kind: Choice['kind']) {
    try {
      const data = collectData(localStorage); const list: Choice[] = kind === '收藏地点'
        ? data.annotations.filter(a => a.kind === 'pin').map(a => ({ id: `a:${a.id}`, kind, title: a.name || '未命名地点', detail: a.note || '', place: { name: a.name || '收藏地点', coordinates: a.coordinates, detail: a.note || '' } }))
        : data.tracks.filter(t=>t.segments.some(segment=>segment.length)).map(t=>{
          const parts=t.segments.filter(s=>s.length);
          const name=t.name||'未命名轨迹';
          const count=parts.reduce((sum,p)=>sum+p.length,0);
          return {id:'t:'+t.id,kind,title:name,detail:count+' 个点，仅分享起点和终点',
            place:{name:name+'起点',coordinates:parts[0]![0]!,detail:'轨迹共 '+count+' 个点'},
            end:{name:name+'终点',coordinates:parts.at(-1)!.at(-1)!}};
        });
      setChoices(list); setPicked([]); setMessage(list.length ? `选择要分享给 AI 的${kind}。` : `没有可用的${kind}。`);
    } catch { setMessage('读取本机收藏失败。'); }
  }
  function applyChoices(ids: string[]) {
    const refs=[...(value.references||[])];
    for(const c of choices.filter(c=>ids.includes(c.id))) {
      for(const p of [c.place,c.end]) if(p&&!refs.some(r=>r.name===p.name&&r.coordinates.join()===p.coordinates.join()))refs.push(p);
    }
    if(refs.length>8){setMessage('一次最多8个参考点，请减少所选项。');return;}
    onChange({...value,references:refs}); setChoices([]);setPicked([]);setMessage('已加入参考点。');
  }
  return <section className="trip-context" aria-label="位置与收藏">
    <strong>位置与收藏</strong>
    <small>点选位置后向 Photon 和 Open-Meteo 查询地名、海拔。发送时把已选资料交给当前 AI，查路会用到途经点。</small>
    <div className="trip-context-actions">
      <button disabled={!!busy} onClick={useCurrent}>使用当前位置</button>
      <button disabled={!!busy} onClick={()=>void weather()}>添加天气</button>
      <button disabled={!!busy} onClick={()=>loadChoices('收藏地点')}>收藏地点</button>
      <button disabled={!!busy} onClick={()=>loadChoices('轨迹')}>轨迹起终点</button>
    </div>
    {choices.length>0 && <><div className="trip-context-list">{choices.map(c=>
      <label key={c.id}><input type="checkbox" checked={picked.includes(c.id)}
        onChange={e=>setPicked(e.target.checked?[...picked,c.id]:picked.filter(id=>id!==c.id))}/>
        <span><b>{c.title}</b><small>{c.detail || c.summary}</small></span>
      </label>)}</div><button disabled={!picked.length||!!busy} onClick={()=>applyChoices(picked)}>加入所选</button></>}
    {(value.origin||value.references?.length) ? <div>
      <small style={{whiteSpace:'pre-wrap'}}>{selectedContext(value)}</small>
      <button disabled={!!busy} onClick={()=>{onChange({});setChoices([]);setMessage('已清除所选资料。');}}>清除位置和参考点</button>
    </div>:null}
    {busy&&<small>{busy}</small>}{message&&<small role="status">{message}</small>}
  </section>;
}
