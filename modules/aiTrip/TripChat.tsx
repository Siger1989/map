import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { ArrowUp, ChevronDown, MapPinned, Settings2, Sparkles, X } from 'lucide-react';
import { GEMINI_CHAT, tripBridge, requestTrip, listTripModels, type TripAnswer, type TripChatMessage, type TripConfig, type TripMode } from './client';
import { saveGuideDraft, type Guide } from './guides';
import { defaultGuideRouteStyle, emptyPreview, previewOf, type GuideRouteStyle, type Match, type Preview } from './plan';
import { locateTrip } from './lookup';
import { getAutoOrigin, needsOrigin } from './autoOrigin';
import type { PositionFix } from '../position/types';
import { formatDistance, formatDuration, type PlannedRoute } from '../navigation/types';
import { MARKER_ICONS, type MarkerIconId } from '../annotations/icons';
import { buildRoad,climbMetres,isRoad,roadKey } from './road';
import { explicitTripMode } from './routeIntent';
import { GuideLineStyle } from './GuideLineStyle';
import { extractUrl } from './article';
import { selectedContext } from './context';
import { TripMaterials, blankMaterials } from './TripMaterials';
import './chat.css';

const modes:Record<TripMode,string>={pins:'只标点',line:'示意线',area:'画区域',bicycle:'骑行',pedestrian:'步行',auto:'驾车'};

const providers = [
  {label:'OpenAI',baseUrl:'https://api.openai.com/v1',model:'gpt-4.1-mini'},
  {label:'DeepSeek',baseUrl:'https://api.deepseek.com/chat/completions',model:'deepseek-flash'},
  {label:'千问',baseUrl:'',model:'qwen-plus'},
  {label:'自定义',baseUrl:'',model:''},
  {label:'Gemini',baseUrl:GEMINI_CHAT,model:'gemini-3.1-flash-lite'},
];
const example: TripAnswer = {reply:'昆明半日散步示例，先看讲武堂，再逛翠湖，最后到景星街喝咖啡。',stops:[
  {name:'云南陆军讲武堂历史博物馆',city:'昆明',note:'出发前核对开放时间'},
  {name:'翠湖公园',city:'昆明',note:'沿湖散步'},
  {name:'南来盛咖啡',city:'昆明',note:'景星街休息'},
]};
type Bubble = TripChatMessage & { answer?: TripAnswer };

type AiNetwork = {mode:'auto'|'proxy'|'direct', address:string, detected:string};
const defaultNetwork: AiNetwork = {mode:'auto',address:'',detected:''};
function readNetwork(): AiNetwork {
  try {
    const raw = JSON.parse(tripBridge()?.tripAiProxyInfo?.() || '{}');
    if (['auto','proxy','direct'].includes(raw.mode) && typeof raw.address === 'string' &&
        typeof raw.detected === 'string') return raw;
  } catch { /* Native network information may be unavailable. */ }
  return defaultNetwork;
}
const geminiPresets = [
  'gemini-pro-latest','gemini-flash-latest','gemini-flash-lite-latest',
  'gemini-4-argon','gemini-4-carbon','gemini-4-helium','gemini-4-hydrogen','gemini-4-neon',
  'gemini-3.8-flash','gemini-3.7-flash','gemini-3.6-flash','gemini-3.5-flash',
  'gemini-3.5-flash-lite','gemini-3.1-pro-preview','gemini-3.1-flash-lite',
];
const otherUses = /image|tts|transcribe|robotic|live|audio|banana|embed|lyria|computer-use|video|antigravity|genie-|decision-|^aqa$|deep-research/i;
function modelStorageKey(endpoint:string) {
  try {
    const u = new URL(endpoint);
    if (u.protocol!=='https:' || u.username || u.password || u.search || u.hash ||
        /(?:sk-|AQ\.|AIza)[\w-]{10,}/i.test(u.pathname)) return '';
    return 'trip-model:' + u.host + u.pathname.replace(/\/chat\/completions\/?$/,'').replace(/\/+$/,'');
  } catch { return ''; }
}
function modelFor(endpoint:string,fallback:string) {
  const key = modelStorageKey(endpoint);
  try { return key ? localStorage.getItem(key) || fallback : fallback; }
  catch { return fallback; }
}

export function TripChat({onPreview,onOpenGuide,onViewGuide,savedGuides,onClose,fix,locate,pinRequest}:{
  pinRequest?: {id:string};
  fix?:PositionFix|null;locate?:()=>void;
  onPreview:(preview:Preview,focus:boolean,persisted?:boolean)=>void;
  onOpenGuide?:(id:string)=>void;
  onViewGuide?:(guide:Guide)=>void;
  savedGuides?:Guide[];
  onClose:()=>void;
}) {
  const [messages,setMessages] = useState<Bubble[]>([]);
  const bridge = tripBridge();
  const [vault,setVault] = useState(() => bridge?.tripGeminiState?.() || '');
  const proxyAvailable = !!bridge?.tripAiProxyInfo && !!bridge?.tripAiProxySave;
  const [proxyInfo,setProxyInfo] = useState(readNetwork);
  const [proxyAddress,setProxyAddress] = useState(proxyInfo.address);
  function saveNetwork(mode: AiNetwork['mode'], address: string) {
    if (!bridge?.tripAiProxySave?.(mode,address)) {
      setStatus('保存失败，请填写本机 HTTP 代理地址，如 127.0.0.1:7890。');
      return;
    }
    const saved = readNetwork();
    setProxyInfo(saved);
    setProxyAddress(saved.address);
    setStatus(saved.mode==='proxy' && !saved.address && !saved.detected
      ? '已保存。请启动代理或填写本机代理地址后再发送。' : '已保存，所有 AI 服务共用此设置。');
  }
  function openSettings() {
    setEditing(false);
    const current = readNetwork();
    setProxyInfo(current); setProxyAddress(current.address);
    setStatus(''); setSettings(true);
  }
  const [provider,setProvider] = useState(() => vault ? 4 : 0);
  const [config,setConfig] = useState<TripConfig>(() => ({...providers[provider]!,model:modelFor(providers[provider]!.baseUrl,providers[provider]!.model),key:''}));
  const [models,setModels] = useState<string[]>([]);
  const [modelBusy,setModelBusy] = useState(false);
  const modelRequest=useRef<AbortController|null>(null);
  const [secret,setSecret] = useState('');
  const [manual,setManual] = useState(false);
  const [confirmClear,setConfirmClear] = useState(false);
  const gemini = config.baseUrl === GEMINI_CHAT && !!vault && provider === 4;
  const deviceGemini = gemini && vault === 'ready';
  const locked = gemini && vault === 'locked' && !manual;
  function provision() {
    modelRequest.current?.abort(); setModels([]);
    const ok = locked ? bridge?.tripGeminiUnlock?.(secret.trim()) : bridge?.tripGeminiSave?.(secret.trim());
    setSecret('');
    const state = bridge?.tripGeminiState?.() || '';
    setVault(state);
    if (!ok || state !== 'ready') {
      setStatus(locked ? '未能解锁，请核对本版的解锁码和设备密钥库。' : '保存失败，请核对 Gemini 密钥格式和设备密钥库。');
      return;
    }
    setManual(false); setSettings(false);
    setStatus('已在本机启用 Gemini，可发送攻略消息。');
  }
  const [materials,setMaterials]=useState(blankMaterials);
  const latestFix=useRef(fix);
  latestFix.current=fix;
  const [automatic,setAutomatic]=useState(()=>{
    try {return localStorage.getItem('trip-auto-origin')!=='off';} catch {return true;}
  });
  const [activeStop,setActiveStop]=useState<string|null>(null);
  const [editing,setEditing]=useState(false);
  const [mode,setMode]=useState<TripMode>('line');
  const [draftStyle,setLineStyle]=useState(defaultGuideRouteStyle);
  const [autoRoad,setAutoRoad]=useState(()=>{
    try {return localStorage.getItem('trip-auto-road')!=='off';} catch {return true;}
  });
  const attemptedRoad=useRef<string|null>(null);
  const [road,setRoad]=useState<PlannedRoute|null>(null);
  const [ascent,setAscent]=useState<number|null>(null);

  const context=selectedContext(materials.extras);
  const hasMaterials=!!(context||materials.article||materials.image);
  const [settings,setSettings] = useState(false);
  const [folded,setFolded] = useState(false);
  const [text,setText] = useState('');
  const [rows,setRows] = useState<Match[]>([]);
  const [busy,setBusy] = useState('');
  const [status,setStatus] = useState('');
  const [savedId,setSavedId]=useState('');
  const stored=savedGuides?.find(g=>g.id===savedId);
  const saved=!!savedId && (!savedGuides || !!stored);
  const [guideBody,setGuideBody]=useState('');
  const request = useRef<AbortController|null>(null);
  const scroll = useRef<HTMLDivElement>(null);
  // The shelf can edit the saved line while the chat is folded.
  const lineStyle = stored?.preview.lines[0]?.style ?? draftStyle;
  function resumeDraft(style: GuideRouteStyle = lineStyle) {
    setLineStyle(style);
    setSavedId('');
  }
  const preview = previewOf(rows,mode,road,lineStyle);
  const routeKey=roadKey(rows,mode);
  const count = preview.pins.length;

  useEffect(() => () => {request.current?.abort();modelRequest.current?.abort();},[]);
  useEffect(() => {
    if (scroll.current) scroll.current.scrollTop = editing||settings ? 0 : scroll.current.scrollHeight;
  },[messages,busy,settings,folded,editing]);

  useEffect(()=>{
    if(pinRequest){setActiveStop(pinRequest.id);setFolded(false);setEditing(false);setSettings(false);}
  },[pinRequest]);
  useEffect(()=>{
    if(!activeStop || folded)return;
    const el=scroll.current?.querySelector<HTMLElement>('[data-trip-id="'+activeStop+'"]');
    if(el && scroll.current)scroll.current.scrollTop+=el.getBoundingClientRect().top-scroll.current.getBoundingClientRect().top-8;
    setActiveStop(null);
  },[activeStop,folded]);

  function cancel() {
    request.current?.abort();
    request.current = null;
    setBusy('');
  }
  function reset() {
    cancel(); attemptedRoad.current=null;setLineStyle(defaultGuideRouteStyle);setMaterials(blankMaterials);setEditing(false);setMode('line');setRoad(null);setAscent(null);setRows([]); setMessages([]);setGuideBody(''); setText(''); setSavedId(''); setStatus('');
    onPreview(emptyPreview,false);
  }
  const defaults = provider===4 ? geminiPresets : [providers[provider]!.model];
  const choices = [...new Set((models.length ? models : defaults).filter(Boolean))];
  const mainModels = choices.filter(m=>!otherUses.test(m));
  const otherModels = choices.filter(m=>otherUses.test(m));
  const [customModel,setCustomModel] = useState(false);
  function setModel(value:string) {
    if (/(?:sk-|AQ\.|AIza)[\w-]{10,}/i.test(value) || (config.key.length>=8 && value.includes(config.key))) {
      setStatus('请在密钥栏填写密钥。'); return;
    }
    setConfig(c=>({...c,model:value}));
    const key = modelStorageKey(config.baseUrl);
    try { if (key) localStorage.setItem(key,value.trim()); }
    catch { setStatus('本机无法保存模型，本次对话仍可使用。'); }
  }
  async function refreshModels() {
    if (!modelStorageKey(config.baseUrl)) { setStatus('请先填写有效的 HTTPS 服务地址。'); return; }
    if (!deviceGemini && !config.key.trim()) { setStatus(locked?'请先解锁 Gemini。':'请先设置密钥。'); return; }
    modelRequest.current?.abort();
    const controller = new AbortController();
    modelRequest.current = controller;
    setModelBusy(true); setStatus('');
    try {
      const list = await listTripModels({...config,deviceGemini},controller.signal);
      if (controller.signal.aborted) return;
      setModels(list);
      setStatus('已获取 '+list.length+' 个模型。列表含其他用途的模型，请核对对话权限。');
    } catch(error) {
      if (!controller.signal.aborted) setStatus(error instanceof Error?error.message:'模型获取失败。');
    } finally {
      if (modelRequest.current===controller) {modelRequest.current=null;setModelBusy(false);}
    }
  }
  function update(next:Match[],focus=true,nextMode:TripMode=mode,keepRoad=false) {
    setRows(next); resumeDraft();setStatus('');setMode(nextMode);
    if(!keepRoad){attemptedRoad.current=null;setRoad(null);setAscent(null);}
    onPreview(previewOf(next,nextMode,keepRoad?road:null,lineStyle),focus);
  }
  function changeLineStyle(style:GuideRouteStyle) {
    resumeDraft(style);
    onPreview(previewOf(rows,mode,road,style),false);
  }
  function toggleAutomaticRoad() {
    const enabled=!autoRoad;
    if(enabled)attemptedRoad.current=null;
    setAutoRoad(enabled);
    try {localStorage.setItem('trip-auto-road',enabled?'on':'off');} catch { /* session only */ }
  }
  function changeStop(index:number,patch:Partial<Match>) {
    update(rows.map((r,i)=>index===i?{...r,...patch}:r),false,mode,true);
  }
  function moveStop(index:number,delta:number) {
    const next=rows.slice();const [removed]=next.splice(index,1);
    if(removed&&delta)next.splice(index+delta,0,removed);
    update(next);
  }
  async function calculateRoad() {
    if(!isRoad(mode)||!routeKey||request.current)return;
    attemptedRoad.current=routeKey;
    const c=new AbortController(); request.current=c;
    setBusy('正在按道路规划'+modes[mode]+'路线…');setStatus('');
    try {
      const result=await buildRoad(rows,mode,c.signal);
      c.signal.throwIfAborted();setRoad(result);resumeDraft();setAscent(null);
      onPreview(previewOf(rows,mode,result,lineStyle),true);
    } catch {
      if(!c.signal.aborted){
        setFolded(false);
        setStatus('规划失败，请检查地点、路网覆盖或网络。已核对站点仍保留。');
      }
    } finally { if(request.current===c){request.current=null;setBusy('');} }
  }
  const calculateAutomaticRoad=useEffectEvent(calculateRoad);
  useEffect(()=>{
    if(autoRoad && !busy && !road && routeKey && attemptedRoad.current!==routeKey) void calculateAutomaticRoad();
  },[autoRoad,busy,road,routeKey]);
  async function calculateAscent() {
    if(!road||request.current)return;
    const c=new AbortController();request.current=c;setBusy('正在估算爬升…');setStatus('');
    try {
      const metres=await climbMetres(road,c.signal);
      if(!c.signal.aborted){setAscent(metres);if(metres!=null)resumeDraft();if(metres==null)setStatus('海拔数据不可用，暂时无法估算爬升。');}
    } catch {if(!c.signal.aborted)setStatus('暂时无法估算爬升。');}
    finally{if(request.current===c){request.current=null;setBusy('');}}
  }
  async function run(sample=false) {
    if(request.current || (!sample&&!text.trim()&&!materials.image&&!materials.article.trim()))return;
    const link=extractUrl(text);
    if(!sample && link && !materials.article && !materials.image){
      setMaterials({...materials,url:link});setEditing(true);
      setStatus('点“读取”预览正文，确认后再发送。');return;
    }
    if (!sample && !((deviceGemini || config.key.trim()) && config.model.trim() && config.baseUrl.trim())) {
      setSettings(true); setStatus(locked ? '首次使用，请粘贴私人包解锁码。' : '请先设置服务地址、模型和密钥。'); return;
    }
    const outgoing=[text,materials.article,context].join('\n');
    if (!sample && (/(?:sk-|AQ\.|AIza)[\w-]{12,}/i.test(outgoing) || /^[\w-]{22}$/.test(text.trim()) || (config.key.length >= 8 && outgoing.includes(config.key)))) {
      setStatus('请从消息和资料中删除密钥，只在设置中填写。'); return;
    }
    const controller = new AbortController();
    request.current = controller;
    const question = text.trim();
    const prompt=question.replace(/https:\/\/[^\s<>"，。！？、）】』」]+/gi,'').trim()||'请根据所附资料提取行程，按游览顺序标记地点并把攻略写进每站备注。';
    const history: Bubble[] = sample ? [] : [...messages,{role:'user',content:prompt}];
    setStatus(''); setSettings(false);
    if (!sample) { setText(''); setMessages(history); }
    try {
      let extras=materials.extras;
      if(!sample && automatic && !extras.origin && needsOrigin(prompt) && (!messages.length || !/^(?:帮我|再|重新|给我)*(?:做|规划).{0,4}(?:攻略|行程)$/.test(prompt))){
        setBusy('正在获取当前地址…');
        const origin=await getAutoOrigin(()=>latestFix.current,locate,controller.signal);
        controller.signal.throwIfAborted();
        extras={...extras,...origin};
      }
      setBusy(sample ? '正在读取本地示例…' : extras.origin?'已带上当前位置，正在生成攻略…':'正在生成攻略…');
      const current=rows.map(({name,city,note,icon,color})=>({name,city,note,icon,color}));
      const extra=[selectedContext(extras),current.length?'当前地图草稿 '+JSON.stringify({mode,stops:current}):''].filter(Boolean).join('\n');
      const answer = sample ? example : await requestTrip({...config,deviceGemini},history.slice(-20).map(m=>({
        role:m.role,content:m.answer ? JSON.stringify(m.answer) : m.content,
      })),controller.signal,{context:extra,article:materials.article,image:materials.image});
      controller.signal.throwIfAborted();
      if(!sample)setMaterials({...materials,article:'',image:'',url:''});
      setMessages([...history,{role:'assistant',content:answer.reply,answer}]);
      if(!answer.stops.length && !rows.length){setGuideBody(answer.reply);setSavedId('');}
      const requestedMode=sample?'line':explicitTripMode(prompt);
      if (answer.stops.length) {
        setBusy('正在核对 ' + answer.stops.length + ' 个地点…');
        const nextMode=requestedMode ?? answer.mode ?? mode;
        const stops=[...answer.stops];
        if(!sample && extras.origin && isRoad(nextMode) && needsOrigin(prompt) &&
          !/^(当前位置|我的位置|当前定位|出发位置)$/.test(stops[0]!.name) && stops.length<8) {
          stops.unshift({name:'当前位置',city:stops[0]!.city,note:'出发点',icon:'flag'});
        }
        setGuideBody(answer.reply);
        setRows([]);resumeDraft();setRoad(null);setAscent(null);
        onPreview(emptyPreview,false);
        let lastCount=0;
        const matches=await locateTrip(stops,controller.signal,sample,sample?{}:extras,partial=>{
          if(controller.signal.aborted)return;
          const n=partial.filter(r=>r.selected>=0).length;
          if(n>lastCount){
            update(partial,false,nextMode);
            lastCount=n;
            setBusy('已标出 '+n+' / '+stops.length+' 站，正在核对其余地点…');
          }
        });
        controller.signal.throwIfAborted();
        update(matches,true,nextMode);
        const resolved=matches.filter(row=>row.selected>=0).length;
        if(resolved){
          setFolded(true);
          if(resolved<matches.length)setStatus('地图已标出 '+resolved+' 站，其余地点请核对候选或补充地址。');
        } else {
          setFolded(false);
          setStatus('未核实到具体地点，地图暂未标点。请核对候选或补充城市和地点全名。');
        }
      } else if(rows.length && requestedMode && requestedMode!==mode){
        update(rows,true,requestedMode);
        if(isRoad(requestedMode) && roadKey(rows,requestedMode))setFolded(true);
      } else if(/攻略|规划|路线|标点|标记|画线|行程|打卡/.test(prompt)){
        setStatus('本次回复没有可标记的站点，地图未更新。请补充目的地或要求列出具体站点。');
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        setStatus(error instanceof Error ? error.message : '请求失败，请检查服务设置。');
        if (!sample) { setText(question); setMessages(messages); }
      }
    } finally {
      if (request.current === controller) { request.current = null; setBusy(''); }
    }
  }
  const canCollect=!!(rows.length || guideBody.trim());
  function save(){
    if(!canCollect || saved || busy)return;
    try {
      const names=rows.map(r=>r.name).filter(name=>name!=='当前位置');
      const title=(names.length?names.join(' → '):guideBody.split('\n')[0]||'我的攻略').slice(0,60);
      const guide=saveGuideDraft({title,body:guideBody,mode,preview,
        pending:rows.filter(row=>row.selected<0).map(({name,city,note})=>({name,city,note})),
        ...(road?{stats:formatDistance(road.distance)+' · 预计 '+formatDuration(road.duration)+(ascent!==null?' · 爬升约 '+Math.round(ascent)+' 米':'')}:{})});
      setSavedId(guide.id);
      onPreview(preview,count>0,true);
      setFolded(count>0);
      setStatus('整份攻略已保存到「收藏 → 攻略」。');
    } catch {setFolded(false);setStatus('攻略未能保存，原收藏已保留。请检查本机存储空间。');}
  }
  function viewMap(){
    if(stored&&onViewGuide)onViewGuide(stored);
    else onPreview(preview,true,saved);
    setFolded(true);
  }
  if (folded) return <div className="trip-return" data-map-ui onPointerDown={e=>e.stopPropagation()}>
    <button type="button" onClick={()=>setFolded(false)}><Sparkles size={16}/> 返回攻略
      {count>0?' · 已标 '+count+' 站':''}{busy?' · 处理中':count<rows.length?' · 待核对 '+(rows.length-count):saved?' · 已收藏':''}</button>
    {busy&&<button type="button" onClick={cancel}>停止</button>}
    {saved&&onOpenGuide&&<button className="trip-collect" onClick={()=>onOpenGuide(savedId)}>查看攻略</button>}
    {count>0&&!saved&&!busy&&<button className="trip-collect" onClick={save}>收藏攻略</button>}
  </div>;
  return <aside className="trip-chat" role="dialog" aria-label="AI 攻略" data-map-ui
    onPointerDown={e=>e.stopPropagation()} onWheel={e=>e.stopPropagation()}>
    <header><Sparkles size={19}/><strong>AI 攻略</strong>
      <button disabled={!!busy} onClick={()=>{if(settings){setStatus('');setSettings(false);}else openSettings();setSecret('');setManual(false);setConfirmClear(false);}} aria-label="服务设置"><Settings2 size={18}/></button>
      <button onClick={()=>setFolded(true)} aria-label="收起看地图"><ChevronDown size={20}/></button>
      <button onClick={()=>{cancel();onClose();}} aria-label="结束会话"><X size={19}/></button>
    </header>
    <div className="trip-body" ref={scroll}>
      {editing ? <TripMaterials value={materials} change={setMaterials} fix={fix} locate={locate}/> : settings ? <div className="trip-settings">
        <label>服务商<select value={provider} onChange={e=>{
          const index=Number(e.target.value);
          modelRequest.current?.abort(); setModels([]); setCustomModel(false); setSecret(''); setManual(false); setConfirmClear(false); setProvider(index); const next={...providers[index]!,key:''}; next.model=modelFor(next.baseUrl,next.model); setConfig(next); reset();
        }}>{providers.map((p,i)=><option key={p.label} value={i}>{p.label}</option>)}</select></label>
        {gemini ? <small>Google 官方服务 · generativelanguage.googleapis.com</small> :
        <label>服务地址<input type="url" value={config.baseUrl} readOnly={provider<2 || provider===4} placeholder="填写服务商提供的 HTTPS 地址"
          onChange={e=>{modelRequest.current?.abort();setModels([]);const endpoint=e.target.value;setConfig({...config,baseUrl:endpoint,key:'',model:modelFor(endpoint,providers[provider]!.model)});reset();}}/></label>}
        <div className="trip-model">
          <label>模型<select aria-label="模型" value={customModel?'':config.model}
            onChange={e=>{setCustomModel(!e.target.value); if(e.target.value) setModel(e.target.value);}}>
            {config.model && !choices.includes(config.model) && <option value={config.model}>{config.model}（当前）</option>}
            {mainModels.map(m=><option key={m} value={m}>{m}</option>)}
            {!!otherModels.length && <optgroup label="其他用途 · 可能不支持攻略">
              {otherModels.map(m=><option key={m} value={m}>{m}</option>)}
            </optgroup>}
            <option value="">手动输入模型名</option>
          </select></label>
          <button aria-label="刷新模型" disabled={modelBusy} onClick={()=>void refreshModels()}>{modelBusy?'刷新中…':'刷新模型'}</button>
        </div>
        {(customModel || !config.model) && <input aria-label="自定义模型" value={config.model} maxLength={200}
          onChange={e=>{setCustomModel(true);setModel(e.target.value);}} placeholder="输入模型名称"/>}
        {otherUses.test(config.model) && <small>该模型可能不支持文本攻略，建议选择对话模型。</small>}
        {gemini ? <>
          {deviceGemini && !manual ? <>
            <b>已启用 · 本机安全保存</b>
            <button onClick={()=>{setManual(true);setConfirmClear(false);setStatus('');}}>更换 Gemini 密钥</button>
            <button onClick={()=>{
              if (!confirmClear) {setConfirmClear(true);return;}
              modelRequest.current?.abort(); setModels([]);
              const ok = bridge?.tripGeminiClear?.();
              setVault(bridge?.tripGeminiState?.() || '');
              setStatus(ok?'已移除本机密钥。':'请检查设备密钥库。');setConfirmClear(false);
            }}>{confirmClear?'确认移除本机密钥':'移除本机密钥'}</button>
          </> : <>
            <label>{locked?'私人包解锁码':'Gemini API Key'}
              <input type="password" autoComplete="off" autoCapitalize="off" spellCheck={false}
                placeholder={locked?'粘贴 22 位解锁码，仅首次需要':'从 Google AI Studio 复制'}
                value={secret} onChange={e=>setSecret(e.target.value.trim())}/>
            </label>
            <button className="trip-primary" disabled={!secret} onClick={provision}>{locked?'解锁并启用 Gemini':'保存到本机并启用'}</button>
            {vault !== 'empty' && <button onClick={()=>{setManual(!manual);setSecret('');setStatus('');}}>{manual?'返回':'改用自己的 Gemini 密钥'}</button>}
          </>}
          <small>密钥由 Android 密钥库保护，仅用于 Google 官方接口。对话发送到 Gemini，可能消耗额度。地名和城市用于地图检索。</small>
        </> : <><label>API Key<input type="password" autoComplete="off" spellCheck={false} value={config.key} placeholder="只在本次会话中使用"
          onChange={e=>{modelRequest.current?.abort(); setModels([]); setConfig({...config,key:e.target.value.trim()});}}/></label>
        <small>请核对服务域名。对话会发送给该服务，可能消耗 API 额度。核对地点时仅用地名和城市向地图服务检索。切换服务会清空对话和密钥，关闭窗口后不保留。</small></>}
        {proxyAvailable && <section className="trip-proxy">
          <label>AI 网络代理
            <select aria-label="AI 代理模式" value={proxyInfo.mode}
              onChange={e=>saveNetwork(e.target.value as AiNetwork['mode'],proxyInfo.address)}>
              <option value="auto">自动</option><option value="proxy">始终代理</option><option value="direct">始终直连</option>
            </select>
          </label>
          <small>所有 AI 服务共用，地图联网方式不变。</small>
          {proxyInfo.mode==='auto' && <small>DeepSeek、国内千问等直连。其他 API 优先走本机代理，未发现时使用系统网络。</small>}
          {proxyInfo.mode==='proxy' && <small>仅通过本机代理连接，代理不可用时停止请求。</small>}
          {proxyInfo.mode!=='direct' && <>
            <small>{proxyInfo.address ? '使用手动地址 ' + proxyInfo.address :
              proxyInfo.detected ? '已检测到本机代理 ' + proxyInfo.detected : '未检测到本机代理，可手动填写。'}</small>
            <details open={!!proxyInfo.address || (proxyInfo.mode==='proxy' && !proxyInfo.detected)}>
              <summary>手动设置 HTTP 代理</summary>
              <input aria-label="手动 HTTP 代理" placeholder="127.0.0.1:7890" value={proxyAddress}
                autoComplete="off" spellCheck={false} onChange={e=>setProxyAddress(e.target.value)}/>
              <button onClick={()=>saveNetwork(proxyInfo.mode,proxyAddress.trim())}>保存地址</button>
              <button onClick={()=>saveNetwork(proxyInfo.mode,'')}>清除地址，自动检测</button>
            </details>
          </>}
        </section>}
        <button className="trip-primary" aria-label="返回对话" onClick={()=>{setSecret('');setManual(false);setConfirmClear(false);setStatus('');setSettings(false);}}>返回对话</button>
      </div> : <>
        {!messages.length && <div className="trip-intro">
          <b>这次想去哪儿？</b><p>{automatic?'问附近或从这里出发，发送时自动获取位置。':'已关闭自动定位，可在资料中手动添加位置。'}生成后直接看地图，点标记查看备注，整份行程可存入「收藏 → 攻略」。</p>
          {locked && <button className="trip-primary" onClick={openSettings}>解锁 Gemini</button>}
          <button onClick={()=>setText('帮我规划昆明半日游，逛翠湖、看历史建筑，最后喝杯咖啡。')}>昆明半日游，散步和咖啡</button>
          <button onClick={()=>{setText('根据我的定位，规划明天的骑行环线，标出补水点、拍照点和休息时间，最后回到起点。');}}>从当前位置出发，明天去骑行</button>
          <button disabled={!!busy} onClick={()=>void run(true)}><MapPinned size={16}/> 查看昆明示例 · 不调用 AI</button>
        </div>}
        <div role="log" aria-live="polite">{messages.map((m,i)=><p className={'trip-bubble '+m.role} key={i}>{m.content}</p>)}</div>
        {!!rows.length && <div className="trip-stops">
          <strong>已定位 {count} / {rows.length} 站 · 备注随整份攻略保存</strong>
          {rows.map((r,i)=><div className="trip-stop" key={i} data-trip-id={'trip-preview-'+i}>
            <b>{i+1}　{r.name}</b><small style={{whiteSpace:'pre-wrap'}}>{r.city} · {r.note}</small>
            {r.options.length ? <select disabled={!!busy} aria-label={'核对'+r.name} value={r.selected} onChange={e=>update(rows.map((item,j)=>j===i?{...item,selected:Number(e.target.value)}:item))}>
              <option value={-1}>待核对 · 请选择具体地点</option>
              {r.options.map((p,j)=><option value={j} key={j}>{p.name} · {p.detail || p.coordinates.map(v=>v.toFixed(5)).join(', ')}</option>)}
            </select> : <small>未找到可靠位置，请补充地名或地址。</small>}
            {r.selected>=0 && <small>{r.options[r.selected]?.detail} {r.options[r.selected]?.source==='osm'?' · © OpenStreetMap contributors · ODbL':''}</small>}
            <details className="trip-editor">
              <summary>编辑备注和样式</summary>
              <label>标记备注 · {r.note.length}/500
                <textarea aria-label={'备注'+r.name} disabled={!!busy} rows={4} value={r.note} maxLength={500}
                  onChange={e=>changeStop(i,{note:e.target.value})}/>
              </label>
              <div className="trip-compose">
                <select aria-label="图标" disabled={!!busy} value={r.icon||'pin'} onChange={e=>changeStop(i,{icon:e.target.value as MarkerIconId})}>
                  {Object.entries(MARKER_ICONS).map(([k,v])=><option key={k} value={k}>{v.name}</option>)}
                </select>
                <select aria-label="标记颜色" disabled={!!busy} value={r.color||'#4cddbd'} style={{color:r.color||'#4cddbd'}} onChange={e=>changeStop(i,{color:e.target.value})}>
                  {Object.entries({'#4cddbd':'薄荷绿','#ffca53':'金黄','#fe716d':'珊瑚红','#65adff':'蓝色','#c994ff':'紫色','#ffffff':'白色',...(r.color?{[r.color]:r.color}:{})}).map(([k,v])=><option key={k} value={k}>{v}</option>)}
                </select>
              </div>
              <div className="trip-compose">
                <button disabled={!!busy||i===0} onClick={()=>moveStop(i,-1)}>上移</button>
                <button disabled={!!busy||i===rows.length-1} onClick={()=>moveStop(i,1)}>下移</button>
                <button disabled={!!busy} onClick={()=>moveStop(i,0)}>移出草稿</button>
              </div>
            </details>
          </div>)}
          <label>绘制方式<select aria-label="绘制方式" disabled={!!busy} value={mode} onChange={e=>update(rows,true,e.target.value as TripMode)}>
            {Object.entries(modes).map(([k,v])=><option key={k} value={k}>{v}</option>)}
          </select></label>
          {(mode==='line'||isRoad(mode))&&<GuideLineStyle value={lineStyle} onChange={changeLineStyle} disabled={!!busy}/>}
          {mode==='line'&&<small>直线示意不能用于导航。未定位的地点会断开连线。</small>}
          {mode==='area'&&!preview.areas?.length&&<small>需要至少三个已核对且不共线的地点。请按边界顺序排列，避免交叉。</small>}
          {isRoad(mode)&&<>
            <small>{count<rows.length ? '请先核对所有站点。' : ''}联网规划会向路网服务发送站点。点“估算爬升”才会向 Open-Elevation 发送采样点。</small>
            <button disabled={!routeKey||!!busy} onClick={()=>void calculateRoad()}>{road?'重新规划':'按道路规划'}{modes[mode]}路线</button>
            {road&&<><strong>{formatDistance(road.distance)} · 预计 {formatDuration(road.duration)}{ascent!==null?' · 爬升约 '+Math.round(ascent)+' 米':''}</strong>
              <button disabled={!!busy} onClick={()=>void calculateAscent()}>估算爬升</button></>}
          </>}
        </div>}
      </>}
    </div>
    {(status || busy) && <div role="status" className="trip-status">{busy || status}</div>}
    {editing && <footer><button className="trip-primary trip-done" onClick={()=>{setEditing(false);setStatus('');}}>返回对话</button></footer>}
    {!settings && !editing && <footer>
      {canCollect && <div className="trip-actions">
        {count>0&&<button onClick={viewMap}>看地图</button>}
        <button className="trip-primary" disabled={!!busy || (saved&&!onOpenGuide)}
          onClick={()=>saved?onOpenGuide?.(savedId):save()}>{saved?'查看已收藏攻略':'收藏整份攻略'}</button>
      </div>}
      {!materials.extras.origin&&<button className="trip-auto" role="switch" aria-checked={automatic} disabled={!!busy}
        onClick={()=>{setAutomatic(!automatic);try{localStorage.setItem('trip-auto-origin',automatic?'off':'on');}catch{ /* session only */ }}}>
        {automatic?'按需自动定位 · 开':'自动定位 · 关'}{automatic&&<small>本地出行时将位置发给地图和 AI</small>}
      </button>}
      <button className="trip-auto" role="switch" aria-label="自动规划道路" aria-checked={autoRoad} disabled={!!busy} onClick={toggleAutomaticRoad}>
        {autoRoad?'自动规划道路 · 开':'自动规划道路 · 关'}{autoRoad&&<small>站点就绪后将途经点发给路网服务</small>}
      </button>
      {hasMaterials&&<small className="trip-attached">发送至 {providers[provider]?.label} · {[materials.extras.origin&&'位置',materials.extras.weather&&'天气',materials.extras.references?.length&&'参考点',materials.article&&'正文',materials.image&&'截图'].filter(Boolean).join('、')} · 点资料可移除</small>}
      <div className="trip-compose">
        <button aria-label="行程资料" disabled={!!busy} onClick={()=>{setStatus('');setEditing(true);}}>资料</button>
        <textarea value={text} maxLength={1200} rows={2} placeholder={messages.length?'继续调整行程…':'输入你的旅行想法…'} aria-label="攻略消息"
          onChange={e=>setText(e.target.value)} onKeyDown={e=>{if(e.key==='Enter' && !e.shiftKey && !e.nativeEvent.isComposing){e.preventDefault();void run();}}}/>
        {busy ? <button onClick={cancel}>停止</button> : <button className="trip-primary" disabled={!text.trim()&&!materials.image&&!materials.article.trim()} aria-label="发送消息" onClick={()=>void run()}><ArrowUp size={20}/></button>}
      </div>
      <div className="trip-meta"><button disabled={!!busy} onClick={openSettings}>{providers[provider]?.label} · {config.model||'未选模型'} · {deviceGemini?'本机已启用':locked?'首次解锁':config.key?'本次会话':'设置密钥'}{proxyAvailable?` · AI ${proxyInfo.mode==='proxy'?'代理':proxyInfo.mode==='direct'?'直连':'自动'}`:''}</button>
      {!!messages.length && <button onClick={reset}>新对话</button>}</div>
    </footer>}
  </aside>;
}
