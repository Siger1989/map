import { useEffect, useMemo, useState } from 'react';
import { GUIDES_CHANGED, GUIDES_KEY, isGuideLineAppearance, loadGuides, updateGuide, type Guide } from './guides';
import { guideLayers, legacyGuidePref, oldGuides, type LegacyPrefs } from './guideLayers';
import type { Preview } from './plan';

const OLD='shantu-guide-legacy-view-v1';
function readOld():LegacyPrefs{
  const x:unknown=JSON.parse(localStorage.getItem(OLD)||'{}');
  if(!x || typeof x!=='object'||Array.isArray(x))throw new Error('旧版攻略状态读取失败');
  for(const p of Object.values(x)){
    if(!p || typeof p!=='object' || (p.hidden && !Array.isArray(p.hidden)) || (p.title && typeof p.title!=='string'))throw new Error('旧版攻略状态读取失败');
    if (p.lineHidden !== undefined && (!p.lineHidden || typeof p.lineHidden !== 'object' ||
      Array.isArray(p.lineHidden) || Object.values(p.lineHidden).some(value => typeof value !== 'boolean'))) {
      throw new Error('旧版攻略状态读取失败');
    }
    if (p.lineStyles !== undefined && (!p.lineStyles || typeof p.lineStyles !== 'object' ||
      Array.isArray(p.lineStyles) || !Object.values(p.lineStyles).every(isGuideLineAppearance))) {
      throw new Error('旧版攻略状态读取失败');
    }
  }
  return x as LegacyPrefs;
}
export function useGuideLibrary(pins:Preview['pins'],lines:Preview['lines'],areas:Preview['areas']){
  const [saved,setSaved]=useState<Guide[]>([]);
  const [prefs,setPrefs]=useState<LegacyPrefs>({});
  const [error,setError]=useState('');
  const [initial,setInitial]=useState<{id:string;pinId?:string}>();
  useEffect(()=>{
    function reload(){
      try {setSaved(loadGuides(localStorage,true));setPrefs(readOld());setError('');}
      catch {setError('攻略读取失败，原文件已保留。');}
    }
    function external(e:StorageEvent){if(!e.key||e.key===GUIDES_KEY||e.key===OLD)reload();}
    reload();
    window.addEventListener(GUIDES_CHANGED,reload);
    window.addEventListener('storage',external);
    return ()=>{window.removeEventListener(GUIDES_CHANGED,reload);window.removeEventListener('storage',external);};
  },[]);
  const legacy=useMemo(()=>oldGuides({pins,lines,areas},prefs),[pins,lines,areas,prefs]);
  const guides=useMemo(()=>[...saved,...legacy],[saved,legacy]);
  const layers=useMemo(()=>guideLayers(guides,prefs),[guides,prefs]);
  function onUpdate(id:string,change:(g:Guide)=>Guide|null){
    try {
      if(id.startsWith('trip-')){
        const all=readOld();
        const current=oldGuides({pins,lines,areas},all).find(g=>g.id===id);
        if(!current)return false;
        const next=change(current);
        all[id]=next?legacyGuidePref(next,lines):{removed:true};
        localStorage.setItem(OLD,JSON.stringify(all));
        setPrefs(all);
      } else updateGuide(id,change);
      setError('');
      return true;
    } catch {setError('未能更改攻略，请检查可用空间。');return false;}
  }
  return {guides,layers,onUpdate,initial,setInitial,error};
}
