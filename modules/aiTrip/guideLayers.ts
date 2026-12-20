import type { Guide } from './guides';
import type { Preview } from './plan';

// VK272–276 used a transaction id for new pins and their line/area. Do not
// guess associations for pre-existing points reused by a later transaction.
export type LegacyPrefs=Record<string,{title?:string;visible?:boolean;hidden?:string[];removed?:boolean}>;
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
      g.preview.lines.push(line);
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

export function guideLayers(guides:Guide[]){
  const preview:Preview={pins:[],lines:[],areas:[]};
  const hidden=new Set<string>();
  const owners=new Map<string,{id:string;pinId?:string}>();
  for(const guide of guides){
    const legacy=guide.id.startsWith('trip-');
    for(const p of guide.preview.pins){
      if(!guide.visible || !p.visible){if(legacy)hidden.add(p.id);continue;}
      owners.set(p.id,{id:guide.id,pinId:p.id});
      if(!legacy)preview.pins.push(p);
    }
    for(const l of guide.preview.lines){
      if(!guide.visible){if(legacy)hidden.add(l.id);continue;}
      owners.set(l.id,{id:guide.id});
      if(!legacy)preview.lines.push(l);
    }
    for(const a of guide.preview.areas||[]){
      if(!guide.visible){if(legacy)hidden.add(a.id);continue;}
      owners.set(a.id,{id:guide.id});
      if(!legacy)preview.areas!.push(a);
    }
  }
  return {preview,hidden,owners};
}
