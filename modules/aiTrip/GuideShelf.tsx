import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, Eye, EyeOff, MapPin, Trash2, BookOpen, CircleHelp, Pencil } from 'lucide-react';
import type { Guide } from './guides';
import './guideShelf.css';

export function GuideShelf({ guides, query, initial, onLocate, onUpdate }: {
  guides: Guide[];
  query: string;
  initial?: { id: string; pinId?: string };
  onLocate: (guide: Guide, pinId?: string) => void;
  onUpdate: (id: string, change: (g: Guide) => Guide | null) => void;
}) {
  const [openId, setOpenId] = useState<string | null>(initial?.id ?? null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [expandedPinId, setExpandedPinId] = useState<string | null>(initial?.pinId ?? null);
  const [deleting,setDeleting]=useState('');
  const titleRef = useRef<HTMLInputElement>(null);
  const pinRefs = useRef<Record<string, HTMLElement | null>>({});
  const needle = query.trim().toLocaleLowerCase();
  const visibleGuides = guides.filter(g => !needle || [g.title, g.body, ...g.preview.pins.map(p => `${p.name} ${p.note}`), ...g.pending.map(p => `${p.name} ${p.city} ${p.note}`)].some(s => s.toLocaleLowerCase().includes(needle)));

  useEffect(() => {
    if (initial) {
      setOpenId(initial.id);
      setExpandedPinId(initial.pinId??null);
    }
  }, [initial]);
  useEffect(() => {
    if(!initial)return;
    const target=initial.pinId||initial.id;
    const timer = window.setTimeout(() => pinRefs.current[target]?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 80);
    return () => window.clearTimeout(timer);
  }, [initial]);
  useEffect(() => {
    if (editingId) titleRef.current?.focus();
  }, [editingId]);

  const patch = (id: string, fn: (g: Guide) => Guide) => onUpdate(id, fn);
  return <section className="gshelf" aria-label="收藏攻略">
    {visibleGuides.length === 0 ? <div className="gshelf-empty"><BookOpen size={20}/><strong>{guides.length ? '没有匹配的攻略' : '还没有收藏攻略'}</strong><span>{guides.length ? '试试攻略标题、正文或地点名称。' : '生成并收藏一份攻略后，会显示在这里。'}</span></div> : visibleGuides.map(g => {
      const expanded = openId === g.id;
      const toggle=()=>{setOpenId(expanded?null:g.id);setDeleting('');};
      const showMap=g.preview.lines.length || g.preview.areas?.length || g.preview.pins.some(p=>p.visible);
      return <article ref={el=>{pinRefs.current[g.id]=el;}} className={`gshelf-card${g.visible ? '' : ' is-hidden'}`} key={g.id}>
        <div className="gshelf-head">
          <button className="gshelf-expand" aria-label={expanded ? '收起攻略' : '展开攻略'} onClick={toggle} aria-expanded={expanded}>{expanded ? <ChevronDown/> : <ChevronRight/>}</button>
          {editingId === g.id ? <input ref={titleRef} className="gshelf-title-input" aria-label="攻略标题" defaultValue={g.title} maxLength={60} onBlur={e => { const title=e.currentTarget.value.trim(); if(title && title!==g.title) patch(g.id,x=>({...x,title})); setEditingId(null); }} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur();if(e.key==='Escape'){e.currentTarget.value=g.title;e.currentTarget.blur();}}}/> : <button className="gshelf-title" onClick={toggle} aria-expanded={expanded}>{g.title || '未命名攻略'}</button>}
          <span className="gshelf-count">{g.preview.pins.length} 站</span>
          <button className="gshelf-iconbtn" title={g.visible ? '隐藏整份攻略' : '显示整份攻略'} aria-label={g.visible ? '隐藏整份攻略' : '显示整份攻略'} onClick={()=>patch(g.id,x=>({...x,visible:!x.visible}))}>{g.visible?<Eye size={16}/>:<EyeOff size={16}/>}</button>
        </div>
        <div className="gshelf-sub">
          {new Date(g.createdAt).toLocaleDateString()}<span>·</span>
          {g.visible? '已显示':'已隐藏'}<span>·</span>
          {{pins:'标记',line:'示意线',bicycle:'骑行',auto:'驾车',pedestrian:'步行',area:'区域'}[g.mode]}
          {g.pending.length>0 && <em>待核对 {g.pending.length}</em>}
        </div>
        {expanded && <div className="gshelf-detail">
          <div className="gshelf-tools">
            <button onClick={()=>setEditingId(g.id)}><Pencil size={14}/>改名</button>
            <button className="danger" onClick={()=>setDeleting(g.id)}><Trash2 size={14}/>删除攻略</button>
          </div>
          {deleting===g.id&&<div className="gshelf-confirm" role="alert">
            <span>{g.id.startsWith('trip-')?'移除旧版攻略分组？原来的单独收藏会保留。':'删除整份攻略及其专属标记和绘图？其他收藏会保留。'}</span>
            <button onClick={()=>setDeleting('')}>取消</button>
            <button className="danger" onClick={()=>{onUpdate(g.id,()=>null);setDeleting('');}}>确认删除</button>
          </div>}
          {g.stats && <div className="gshelf-stats">{g.stats}</div>}
          {g.body && <p className="gshelf-body">{g.body}</p>}
          <div className="gshelf-section-label">攻略地点 <small>{g.preview.pins.length}</small></div>
          {g.preview.pins.length ? g.preview.pins.map(pin => <div className="gshelf-pin" data-hidden={!pin.visible} key={pin.id} ref={el=>{pinRefs.current[pin.id]=el;}}>
            <button className={`gshelf-pin-main${expandedPinId===pin.id?' note-open':''}`} onClick={()=>setExpandedPinId(expandedPinId===pin.id?null:pin.id)} aria-expanded={expandedPinId===pin.id}><MapPin size={15} color={pin.color}/><span><b>{pin.name || '未命名地点'}</b>{pin.note && expandedPinId===pin.id&&<small>{pin.note}</small>}</span></button>
            <button className="gshelf-mini" title={pin.visible === false ? '显示标记' : '隐藏标记'} aria-label={pin.visible === false ? `显示${pin.name}` : `隐藏${pin.name}`} onClick={()=>patch(g.id,x=>({...x,preview:{...x.preview,pins:x.preview.pins.map(p=>p.id===pin.id?{...p,visible:p.visible===false}:p)}}))}>{pin.visible===false?<EyeOff size={15}/>:<Eye size={15}/>}</button>
            <button className="gshelf-mini locate" title="定位到地图" aria-label={`定位到${pin.name}`} onClick={()=>onLocate(g,pin.id)}><MapPin size={15}/></button>
          </div>) : <div className="gshelf-hint"><CircleHelp size={14}/>这份攻略还没有已定位地点</div>}
          {g.pending.length > 0 && <div className="gshelf-pending"><strong>待核对地点</strong>{g.pending.map((p,i)=><div key={`${p.name}-${i}`}><b>{p.name || '未命名地点'}</b><span>{[p.city,p.note].filter(Boolean).join(' · ')}</span></div>)}</div>}
          {!!showMap && <button className="gshelf-locate-all" onClick={()=>onLocate(g)}>{g.visible?'在地图查看攻略':'显示并查看攻略'}</button>}
        </div>}
      </article>;
    })}
  </section>;
}
