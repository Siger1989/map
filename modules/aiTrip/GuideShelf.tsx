import { Fragment, useEffect, useRef, useState } from 'react';
import { BookOpen, ChevronDown, ChevronRight, CircleHelp, Crosshair, Eye, EyeOff, MapPin, Pencil, Route, Share2, Trash2 } from 'lucide-react';
import { guideLineAppearance, type Guide } from './guides';
import { guideLineLegs, guideMileage, legsMatchStations } from './guideDistances';
import { GuideLineStyle } from './GuideLineStyle';
import './guideShelf.css';

const modeLabels = { pins: '标记', line: '示意线', bicycle: '骑行', auto: '驾车', pedestrian: '步行', area: '区域' };

export function GuideShelf({ guides, query, initial, onLocate, onOpenPin, onUpdate, onShare }: {
  guides: Guide[];
  query: string;
  initial?: { id: string; pinId?: string };
  onShare?: (guide: Guide) => void;
  onLocate: (guide: Guide, pinId?: string) => void;
  onOpenPin: (guide: Guide, pinId: string) => void;
  onUpdate: (id: string, change: (g: Guide) => Guide | null) => void;
}) {
  const [openId, setOpenId] = useState<string | null>(initial?.id ?? null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedPinId, setSelectedPinId] = useState<string | null>(initial?.pinId ?? null);
  const [deleting, setDeleting] = useState('');
  const titleRef = useRef<HTMLInputElement>(null);
  const cardRefs = useRef<Record<string, HTMLElement | null>>({});
  const pinRefs = useRef<Record<string, HTMLElement | null>>({});
  const needle = query.trim().toLocaleLowerCase();
  const visibleGuides = guides.filter(guide => !needle || [
    guide.title,
    guide.body,
    ...guide.preview.pins.map(pin => [pin.name, pin.note].join(' ')),
    ...guide.pending.map(pin => [pin.name, pin.city, pin.note].join(' ')),
  ].some(value => value.toLocaleLowerCase().includes(needle)));
  const initialVisible = visibleGuides.some(guide => guide.id === initial?.id);

  useEffect(() => {
    if (!initial) return;
    setOpenId(initial.id);
    setSelectedPinId(initial.pinId ?? null);
    setDeleting('');
  }, [initial]);

  useEffect(() => {
    if (!initial || !initialVisible) return;
    const timer = window.setTimeout(() => {
      const pin = initial.pinId && pinRefs.current[initial.pinId];
      const target = pin || cardRefs.current[initial.id];
      target?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }, 80);
    return () => window.clearTimeout(timer);
  }, [initial, initialVisible]);

  useEffect(() => {
    if (editingId) titleRef.current?.focus();
  }, [editingId]);

  const patch = (id: string, fn: (guide: Guide) => Guide) => onUpdate(id, fn);

  return <section className="gshelf" aria-label="收藏攻略">
    {visibleGuides.length === 0 ? <div className="gshelf-empty">
      <BookOpen size={20}/>
      <strong>{guides.length ? '没有匹配的攻略' : '还没有收藏攻略'}</strong>
      <span>{guides.length ? '试试攻略标题、正文或地点名称。' : '生成并收藏一份攻略后，会显示在这里。'}</span>
    </div> : visibleGuides.map(guide => {
      const expanded = openId === guide.id;
      const { pins, lines, areas } = guide.preview;
      const hasMapItems = lines.length > 0 || !!areas?.length || pins.some(pin => pin.visible !== false);
      const title = guide.title || '未命名攻略';
      const metadata = <span className="gshelf-sub">
        <span>{modeLabels[guide.mode]} · {pins.length} 站</span>
        <span>{new Date(guide.createdAt).toLocaleDateString()}</span>
        {!guide.visible && <span>已隐藏</span>}
        {guide.pending.length > 0 && <em>待核对 {guide.pending.length}</em>}
      </span>;
      return <article ref={el => { cardRefs.current[guide.id] = el; }} className="gshelf-card" key={guide.id}>
        <div className="gshelf-head">
          <button className="gshelf-expand" aria-label={expanded ? '收起攻略' : '展开攻略'} aria-expanded={expanded} onClick={() => {
            setOpenId(expanded ? null : guide.id);
            setDeleting('');
          }}>{expanded ? <ChevronDown/> : <ChevronRight/>}</button>
          <div className="gshelf-summary">
            {editingId === guide.id ? <><input ref={titleRef} className="gshelf-title-input" aria-label="攻略标题" defaultValue={guide.title} maxLength={60} onBlur={event => {
              const title = event.currentTarget.value.trim();
              if (title && title !== guide.title) patch(guide.id, current => ({ ...current, title }));
              setEditingId(null);
            }} onKeyDown={event => {
              if (event.key === 'Escape') event.currentTarget.value = guide.title;
              if (event.key === 'Enter' || event.key === 'Escape') event.currentTarget.blur();
            }}/>{metadata}</> : <button className="gshelf-title" aria-label={title} title="展开并在地图查看攻略" onClick={() => {
              setOpenId(guide.id);
              setDeleting('');
              onLocate(guide);
            }}><span>{title}</span>{metadata}</button>}
          </div>
          <button className="gshelf-iconbtn" title={guide.visible ? '隐藏整份攻略' : '显示整份攻略'} aria-label={guide.visible ? '隐藏整份攻略' : '显示整份攻略'} onClick={() => patch(guide.id, current => ({ ...current, visible: !current.visible }))}>
            {guide.visible ? <Eye size={16}/> : <EyeOff size={16}/>}
          </button>
        </div>
        {expanded && <div className="gshelf-detail">
          <div className="gshelf-share-row">
            <div className="gshelf-section-label">{lines.length ? '攻略路线' : '攻略详情'}</div>
            {onShare && <button type="button" onClick={()=>onShare(guide)}><Share2 size={15}/>分享攻略</button>}
          </div>
          {lines.length > 0 && <>
            {lines.map((line, index) => {
              const name = line.name || `路线 ${index + 1}`;
              const status = line.hidden ? '已隐藏' : guide.visible ? '已显示' : '随攻略隐藏';
              const action = line.hidden ? '显示路线' : '隐藏路线';
              const legs = guideLineLegs(guide, line);
              const namedLegs = legsMatchStations(guide.preview, legs.length);
              return <Fragment key={line.id}>
                <div className="gshelf-route">
                  <Route size={15} aria-hidden="true"/>
                  <b className="gshelf-route-name" title={name}>{name}</b>
                  <span className="gshelf-route-status">{status}</span>
                  <button className="gshelf-mini" title={action} aria-label={action + ' ' + name} onClick={() => patch(guide.id, current => ({
                    ...current,
                    preview: {
                      ...current.preview,
                      lines: current.preview.lines.map(item => item.id === line.id ? { ...item, hidden: !item.hidden } : item),
                    },
                  }))}>{line.hidden ? <EyeOff size={15}/> : <Eye size={15}/>}</button>
                  <div className="gshelf-route-style">
                    <GuideLineStyle value={guideLineAppearance(line.style)} onChange={style => patch(guide.id, current => ({
                      ...current,
                      preview: {
                        ...current.preview,
                        lines: current.preview.lines.map(item => item.id === line.id ? { ...item, style: { ...item.style, ...style } } : item),
                      },
                    }))}/>
                  </div>
                </div>
                {legs.length > 0 && <ol className="gshelf-legs" aria-label={name + ' 分段距离'}>
                  {legs.map((leg, legIndex) => {
                    const from = namedLegs && pins[legIndex].name;
                    const to = namedLegs && pins[legIndex + 1].name;
                    return <li key={legIndex}>
                      <span className="gshelf-leg-name">{from && to ? `${from} → ${to}` : `第 ${legIndex + 1} 段`}</span>
                      <span className="gshelf-leg-distance">{leg.straight ? '直线 ' : ''}{guideMileage(leg.metres)}</span>
                    </li>;
                  })}
                </ol>}
              </Fragment>;
            })}
          </>}
          <div className="gshelf-section-label">攻略地点</div>
          {pins.length ? pins.map(pin => {
            const name = pin.name || '未命名地点';
            const hidden = pin.visible === false;
            const selected = selectedPinId === pin.id;
            return <div className="gshelf-pin" data-hidden={hidden} data-selected={selected} key={pin.id} ref={el => { pinRefs.current[pin.id] = el; }}>
              <button className="gshelf-pin-main" aria-label={'查看标记 ' + name} onClick={() => onOpenPin(guide, pin.id)}>
                <MapPin size={15} color={pin.color}/><b>{name}</b><ChevronRight className="gshelf-pin-chevron" size={14}/>
              </button>
              <button className="gshelf-mini" title={hidden ? '显示标记' : '隐藏标记'} aria-label={(hidden ? '显示' : '隐藏') + name} onClick={() => patch(guide.id, current => ({
                ...current,
                preview: { ...current.preview, pins: current.preview.pins.map(item => item.id === pin.id ? { ...item, visible: item.visible === false } : item) },
              }))}>{hidden ? <EyeOff size={15}/> : <Eye size={15}/>}</button>
              <button className="gshelf-mini locate" title="定位到地图" aria-label={'定位到' + name} onClick={() => onLocate(guide, pin.id)}><Crosshair size={16}/></button>
              {selected && pin.note && <p className="gshelf-pin-note">{pin.note}</p>}
            </div>;
          }) : <div className="gshelf-hint"><CircleHelp size={14}/>这份攻略还没有已定位地点</div>}
          {guide.pending.length > 0 && <div className="gshelf-pending">
            <strong>待核对地点</strong>
            {guide.pending.map((pin, index) => <div key={pin.name + '-' + index}>
              <b>{pin.name || '未命名地点'}</b>
              <span>{[pin.city, pin.note].filter(Boolean).join(' · ')}</span>
            </div>)}
          </div>}
          {hasMapItems && <button className="gshelf-locate-all" onClick={() => onLocate(guide)}><Crosshair size={15}/>{guide.visible ? '在地图查看攻略' : '显示并查看攻略'}</button>}
          {(guide.stats || guide.body) && <div className="gshelf-reading">
            {guide.stats && <div className="gshelf-stats">{guide.stats}</div>}
            {guide.body && <p className="gshelf-body">{guide.body}</p>}
          </div>}
          <div className="gshelf-tools">
            <button onClick={() => {
              setEditingId(guide.id);
              cardRefs.current[guide.id]?.scrollIntoView({ block: 'nearest' });
            }}><Pencil size={14}/>改名</button>
            <button className="danger" onClick={() => setDeleting(guide.id)}><Trash2 size={14}/>删除攻略</button>
          </div>
          {deleting === guide.id && <div className="gshelf-confirm" role="alert">
            <span>{guide.id.startsWith('trip-') ? '移除旧版攻略分组？原来的单独收藏会保留。' : '删除整份攻略及其专属标记和绘图？其他收藏会保留。'}</span>
            <button onClick={() => setDeleting('')}>取消</button>
            <button className="danger" onClick={() => { onUpdate(guide.id, () => null); setDeleting(''); }}>确认删除</button>
          </div>}
        </div>}
      </article>;
    })}
  </section>;
}
