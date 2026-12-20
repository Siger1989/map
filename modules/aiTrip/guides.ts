import type { Preview } from './plan.ts';

import type { TripMode } from './client.ts';
import { coordinate } from '../navigation/types.ts';
import { normalizeTrackStyle, type TrackStyle } from '../tracks/style.ts';
export type Guide = { id:string;title:string;body:string;createdAt:number;visible:boolean;mode:TripMode;preview:Preview;pending:{name:string;city:string;note:string}[];stats?:string };
export type GuideDraft=Pick<Guide,'title'|'body'|'mode'|'preview'|'pending'|'stats'>;
export const GUIDES_CHANGED='shantu-guides-changed';
export const GUIDES_KEY='shantu-guides-v1';

export type GuideLineAppearance = Pick<TrackStyle, 'color' | 'width'>;

export function guideLineAppearance(style: TrackStyle | undefined): GuideLineAppearance {
  const { color, width } = normalizeTrackStyle(style);
  return { color, width };
}

export function isGuideLineAppearance(value: unknown): value is GuideLineAppearance {
  const style = value as Partial<GuideLineAppearance> | null;
  return typeof style?.color === 'string' && /^#[a-f0-9]{6}$/i.test(style.color) &&
    typeof style.width === 'number' && style.width >= 0.5 && style.width <= 5 && Number.isInteger(style.width * 2);
}

const clone=<T>(value:T):T=>JSON.parse(JSON.stringify(value)) as T;
function freshId(){return `guide-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;}
function read(storage:Storage):{items:Guide[];valid:boolean}{
  let raw:string|null;
  try{raw=storage.getItem(GUIDES_KEY);}catch{return {items:[],valid:false};}
  if(raw===null)return {items:[],valid:true};
  try{
    const value:unknown=JSON.parse(raw);
    if(!Array.isArray(value)||!value.every(isGuide))return {items:[],valid:false};
    return {items:value,valid:true};
  }catch{return {items:[],valid:false};}
}
function isGuide(v:unknown):v is Guide {
  if(!v||typeof v!=='object')return false;
  const g=v as Guide;
  if(typeof g.id!=='string'||!g.id.startsWith('guide-')||typeof g.title!=='string'||typeof g.body!=='string'||
    !Number.isFinite(g.createdAt)||typeof g.visible!=='boolean'||(g.stats!==undefined&&typeof g.stats!=='string')||
    !['line','area','pins','bicycle','auto','pedestrian'].includes(g.mode)||!g.preview||!Array.isArray(g.pending))return false;
  const {pins,lines,areas=[]}=g.preview;
  const item=(p:{id:string;name:string})=>p && typeof p.id==='string' && p.id.startsWith('guide-') && typeof p.name==='string';
  return Array.isArray(pins) && pins.every(p=>item(p)&&coordinate(p.coordinates)&&typeof p.note==='string'&&typeof p.visible==='boolean') &&
    Array.isArray(lines) && lines.every(l=>item(l)&&Array.isArray(l.segments)&&l.segments.every((part:unknown)=>Array.isArray(part)&&part.every(coordinate))) &&
    Array.isArray(areas) && areas.every(a=>item(a)&&Array.isArray(a.boundary)&&a.boundary.every(coordinate)) &&
    g.pending.every(p=>p && typeof p.name==='string'&&typeof p.note==='string'&&typeof p.city==='string');
}
// Compare content, not local ids or display preferences. A repeated tap must
// not create a second copy after hiding a station or route.
function semantic(draft:GuideDraft):string{
  const {title,body,mode,preview,pending,stats}=draft;
  return JSON.stringify({title,body,mode,preview,pending,stats},(key,value)=>
    ['id','createdAt','updatedAt','visible','hidden','style'].includes(key)?undefined:value);
}
function withUniqueIds(draft:GuideDraft):GuideDraft {
  const copy=clone(draft);
  const {pins,lines,areas=[]}=copy.preview;
  for(const item of [...pins,...lines,...areas])item.id=freshId();
  return copy;
}
function changed(){if(typeof window!=='undefined')window.dispatchEvent(new Event(GUIDES_CHANGED));}
export function loadGuides(storage:Storage=localStorage,strict=false):Guide[]{
  const result=read(storage);
  if(strict&&!result.valid)throw new Error('攻略存档读取失败');
  return result.items;
}
export function saveGuide(draft:GuideDraft,storage:Storage=localStorage):Guide{
  return storeGuide(draft, storage, false);
}
export function saveGuideDraft(draft:GuideDraft,storage:Storage=localStorage):Guide{
  return storeGuide(draft, storage, true);
}
function storeGuide(draft: GuideDraft, storage: Storage, applyAppearance: boolean): Guide {
  const current=read(storage);if(!current.valid)throw new Error('攻略收藏数据损坏，已保护原数据');
  const key=semantic(draft);
  const old=current.items.find(g=>semantic(g)===key);
  if(old){
    let modified = !old.visible;
    old.visible = true;
    if (applyAppearance) {
      old.preview.lines = old.preview.lines.map((line, index) => {
        const draftStyle = draft.preview.lines[index]?.style;
        if (!draftStyle) return line;
        const style = guideLineAppearance(draftStyle);
        const prior = guideLineAppearance(line.style);
        if (style.color === prior.color && style.width === prior.width) return line;
        modified = true;
        return { ...line, style: { ...line.style, ...style } };
      });
    }
    if (modified) {storage.setItem(GUIDES_KEY,JSON.stringify(current.items));changed();}
    return clone(old);
  }
  const copy=withUniqueIds(draft);
  const guide:Guide={...copy,id:freshId(),createdAt:Date.now(),visible:true};
  if(!isGuide(guide))throw new Error('攻略内容无效');
  const next=[guide,...current.items];storage.setItem(GUIDES_KEY,JSON.stringify(next));changed();return clone(guide);
}
export function updateGuide(id:string,change:(g:Guide)=>Guide|null,storage:Storage=localStorage):void{
  const current=read(storage);if(!current.valid)throw new Error('攻略存档损坏');
  const index=current.items.findIndex(g=>g.id===id);if(index<0)throw new Error('该攻略已移除');
  const updated=change(clone(current.items[index]!));
  const next=updated===null?current.items.filter(g=>g.id!==id):current.items.map((g,i)=>i===index?clone(updated):g);
  if(updated && (updated.id!==id || !isGuide(updated)))throw new Error('无效的攻略修改');
  storage.setItem(GUIDES_KEY,JSON.stringify(next));changed();
}
