import { guideLineAppearance, type Guide, type GuideLineAppearance } from './guides.ts';
import type { Preview } from './plan';

// VK272–276 used a transaction id for new pins and their line/area. Do not
// guess associations for pre-existing points reused by a later transaction.
type LegacyGuidePref = {
  title?: string;
  visible?: boolean;
  hidden?: string[];
  // Overrides the track store only for lines explicitly changed in the guide.
  lineHidden?: Record<string, boolean>;
  lineStyles?: Record<string, GuideLineAppearance>;
  removed?: boolean;
};
export type LegacyPrefs = Record<string, LegacyGuidePref>;
const roadModes={骑行:'bicycle',步行:'pedestrian',驾车:'auto'} as const;
export function oldGuides(objects:Preview,prefs:LegacyPrefs):Guide[]{
  const groups=new Map<string,Guide>();
  function group(key:string){
    const match=/^(trip-(\d{13})-[a-z0-9]+)(?:-(?:area-)?\d+)?$/.exec(key);
    if(!match)return;
    const id=match[1]!;
    const saved=prefs[id];
    if(saved?.removed)return;
    let g=groups.get(id);
    if(!g){
      g={id,title:saved?.title||'',body:'旧版攻略 · 仅保留当时收藏的地图内容和备注。',createdAt:Number(match[2]),
        visible:saved?.visible!==false,mode:'pins',preview:{pins:[],lines:[],areas:[]},pending:[]};
      groups.set(id,g);
    }
    return g;
  }
  for(const p of objects.pins){
    if(!p.id.startsWith('trip-'))continue;
    const g=group(p.id);
    if(g)g.preview.pins.push({...p,visible:!prefs[g.id]?.hidden?.includes(p.id)});
  }
  for(const line of objects.lines){
    if(!line.id.startsWith('trip-'))continue;
    const g=group(line.id);
    if(g){
      const overrides = prefs[g.id];
      const hidden = overrides?.lineHidden?.[line.id];
      const style = overrides?.lineStyles?.[line.id];
      g.preview.lines.push(hidden === undefined && !style ? line : {
        ...line,
        ...(hidden === undefined ? {} : { hidden }),
        ...(style ? { style: { ...line.style, ...style } } : {}),
      });
      const mode=/^攻略(骑行|步行|驾车)(?:\s|$)/.exec(line.name)?.[1] as keyof typeof roadModes | undefined;
      g.mode=mode?roadModes[mode]:'line';
    }
  }
  for(const area of objects.areas||[]){
    if(!area.id.startsWith('trip-'))continue;
    const g=group(area.id);
    if(g){g.preview.areas!.push(area);g.mode='area';}
  }
  for(const g of groups.values()){
    g.preview.pins.sort((a,b)=>Number(a.id.split('-').at(-1))-Number(b.id.split('-').at(-1)));
    g.title ||= g.preview.lines[0]?.name || g.preview.areas?.[0]?.name || g.preview.pins.map(p=>p.name).join(' → ').slice(0,80);
  }
  return [...groups.values()].sort((a,b)=>b.createdAt-a.createdAt);
}

export function legacyGuidePref(guide: Guide, originalLines: Preview['lines']): LegacyGuidePref {
  const originals = new Map(originalLines.map(line => [line.id, line]));
  const lineHidden = Object.fromEntries(guide.preview.lines
    .filter(line => !!line.hidden !== !!originals.get(line.id)?.hidden)
    .map(line => [line.id, !!line.hidden]));
  const lineStyles: Record<string, GuideLineAppearance> = {};
  for (const line of guide.preview.lines) {
    const style = guideLineAppearance(line.style);
    const original = guideLineAppearance(originals.get(line.id)?.style);
    if (style.color !== original.color || style.width !== original.width) lineStyles[line.id] = style;
  }
  return {
    visible: guide.visible,
    title: guide.title,
    hidden: guide.preview.pins.filter(pin => !pin.visible).map(pin => pin.id),
    lineHidden,
    ...(Object.keys(lineStyles).length ? { lineStyles } : {}),
  };
}

export function guideLayers(guides: Guide[], prefs: LegacyPrefs = {}) {
  const preview:Preview={pins:[],lines:[],areas:[]};
  const hidden=new Set<string>();
  // The track overlay already excludes tracks hidden in the original store.
  const shownLegacyLines: Preview['lines'] = [];
  const legacyLineStyles = new Map<string, GuideLineAppearance>();
  const owners=new Map<string,{id:string;pinId?:string}>();
  for(const guide of guides){
    const legacy=guide.id.startsWith('trip-');
    for(const p of guide.preview.pins){
      if(!guide.visible || !p.visible){if(legacy)hidden.add(p.id);continue;}
      owners.set(p.id,{id:guide.id,pinId:p.id});
      if(!legacy)preview.pins.push(p);
    }
    for(const l of guide.preview.lines){
      if(!guide.visible || l.hidden){if(legacy)hidden.add(l.id);continue;}
      owners.set(l.id,{id:guide.id});
      if(!legacy)preview.lines.push(l);
      else {
        const legacyPref = prefs[guide.id];
        const style = legacyPref?.lineStyles?.[l.id];
        if (style) legacyLineStyles.set(l.id, style);
        if (legacyPref?.lineHidden?.[l.id] === false) shownLegacyLines.push(l);
      }
    }
    for(const a of guide.preview.areas||[]){
      if(!guide.visible){if(legacy)hidden.add(a.id);continue;}
      owners.set(a.id,{id:guide.id});
      if(!legacy)preview.areas!.push(a);
    }
  }
  return {preview,hidden,owners,shownLegacyLines,legacyLineStyles};
}
