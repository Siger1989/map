import { useEffect, useRef, useState } from 'react';
import { ArrowUp, ChevronDown, MapPinned, Settings2, Sparkles, X } from 'lucide-react';
import { GEMINI_CHAT, tripBridge, requestTrip, listTripModels, type TripAnswer, type TripChatMessage, type TripConfig } from './client';
import { emptyPreview, previewOf, savePreview, type Match, type Preview } from './plan';
import { locateTrip } from './lookup';
import './chat.css';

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

export function TripChat({onPreview,onSave,onClose}:{
  onPreview:(preview:Preview,focus:boolean)=>void;
  onSave:()=>void;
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
    const current = readNetwork();
    setProxyInfo(current); setProxyAddress(current.address);
    setStatus(''); setSettings(true);
  }
  const [provider,setProvider] = useState(() => vault === 'ready' || vault === 'locked' ? 4 : 0);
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
  const [settings,setSettings] = useState(false);
  const [folded,setFolded] = useState(false);
  const [text,setText] = useState('');
  const [rows,setRows] = useState<Match[]>([]);
  const [busy,setBusy] = useState('');
  const [status,setStatus] = useState('');
  const [saved,setSaved] = useState(false);
  const request = useRef<AbortController|null>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const preview = previewOf(rows);
  const count = preview.pins.length;

  useEffect(() => () => {request.current?.abort();modelRequest.current?.abort();},[]);
  useEffect(() => {
    if (scroll.current && !settings) scroll.current.scrollTop = scroll.current.scrollHeight;
  },[messages,busy,settings,folded]);

  function cancel() {
    request.current?.abort();
    request.current = null;
    setBusy('');
  }
  function reset() {
    cancel(); setRows([]); setMessages([]); setText(''); setSaved(false); setStatus('');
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
  function update(next:Match[],focus=true) {
    setRows(next); setSaved(false); setStatus('');
    onPreview(previewOf(next),focus);
  }
  async function run(sample=false) {
    if (request.current || (!sample && !text.trim())) return;
    if (!sample && !((deviceGemini || config.key.trim()) && config.model.trim() && config.baseUrl.trim())) {
      setSettings(true); setStatus(locked ? '首次使用，请粘贴私人包解锁码。' : '请先设置服务地址、模型和密钥。'); return;
    }
    if (!sample && (/(?:sk-|AQ\.|AIza)[\w-]{12,}/i.test(text) || /^[\w-]{22}$/.test(text.trim()) || (config.key.length >= 8 && text.includes(config.key)))) {
      setStatus('请从消息中删除密钥，只在设置中填写。'); return;
    }
    const controller = new AbortController();
    request.current = controller;
    const question = text.trim();
    const history: Bubble[] = sample ? [] : [...messages,{role:'user',content:question}];
    setStatus(''); setSettings(false);
    if (!sample) { setText(''); setMessages(history); }
    try {
      setBusy(sample ? '正在读取本地示例…' : '正在生成攻略…');
      const answer = sample ? example : await requestTrip({...config,deviceGemini},history.slice(-20).map(m=>({
        role:m.role,content:m.answer ? JSON.stringify(m.answer) : m.content,
      })),controller.signal);
      controller.signal.throwIfAborted();
      setMessages([...history,{role:'assistant',content:answer.reply,answer}]);
      if (answer.stops.length) {
        setBusy('正在核对 ' + answer.stops.length + ' 个地点…');
        update([],false);
        const matches = await locateTrip(answer.stops,controller.signal,sample);
        controller.signal.throwIfAborted();
        update(matches);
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
  function save() {
    if (!count || saved || busy) return;
    try {
      savePreview(preview); setSaved(true); onPreview(emptyPreview,false); onSave();
      setStatus('已保存到收藏，关闭对话后仍会保留。');
    } catch { setStatus('保存未完成，请检查收藏数量和存储空间。'); }
  }
  if (folded) return <button type="button" className="trip-return" onClick={()=>setFolded(false)}>
    <Sparkles size={16}/> 返回攻略 · {count} 个地点</button>;
  return <aside className="trip-chat" role="dialog" aria-label="AI 攻略" data-map-ui
    onPointerDown={e=>e.stopPropagation()} onWheel={e=>e.stopPropagation()}>
    <header><Sparkles size={19}/><strong>AI 攻略</strong>
      <button disabled={!!busy} onClick={()=>{if(settings){setStatus('');setSettings(false);}else openSettings();setSecret('');setManual(false);setConfirmClear(false);}} aria-label="服务设置"><Settings2 size={18}/></button>
      <button onClick={()=>setFolded(true)} aria-label="收起看地图"><ChevronDown size={20}/></button>
      <button onClick={()=>{cancel();onClose();}} aria-label="结束会话"><X size={19}/></button>
    </header>
    <div className="trip-body" ref={scroll}>
      {settings ? <div className="trip-settings">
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
          <b>这次想去哪儿？</b><p>告诉我城市、天数和偏好。我会把每一站标到地图上，你也可以随时调整行程。</p>
          {locked && <button className="trip-primary" onClick={openSettings}>解锁 Gemini</button>}
          <button onClick={()=>setText('帮我规划昆明半日游，逛翠湖、看历史建筑，最后喝杯咖啡。')}>昆明半日游，散步和咖啡</button>
          <button onClick={()=>setText('安排两天大理旅行，带老人，少走坡路。')}>大理两日，带老人慢游</button>
          <button disabled={!!busy} onClick={()=>void run(true)}><MapPinned size={16}/> 查看昆明示例 · 不调用 AI</button>
        </div>}
        <div role="log" aria-live="polite">{messages.map((m,i)=><p className={'trip-bubble '+m.role} key={i}>{m.content}</p>)}</div>
        {!!rows.length && <div className="trip-stops">
          <strong>已定位 {count} / {rows.length} 站</strong>
          {rows.map((r,i)=><div className="trip-stop" key={i}>
            <b>{i+1}　{r.name}</b><small>{r.city} · {r.note}</small>
            {r.options.length ? <select disabled={saved || !!busy} aria-label={'核对'+r.name} value={r.selected} onChange={e=>update(rows.map((item,j)=>j===i?{...item,selected:Number(e.target.value)}:item))}>
              <option value={-1}>待核对 · 请选择具体地点</option>
              {r.options.map((p,j)=><option value={j} key={j}>{p.name} · {p.detail || p.coordinates.map(v=>v.toFixed(5)).join(', ')}</option>)}
            </select> : <small>未找到可靠位置，请补充地名或地址。</small>}
            {r.selected>=0 && <small>{r.options[r.selected]?.detail} {r.options[r.selected]?.source==='osm'?' · © OpenStreetMap contributors · ODbL':''}</small>}
          </div>)}
          <small>仅连接相邻已确认地点，直线示意不能用于导航。未定位的站点不会保存。</small>
        </div>}
      </>}
    </div>
    {(status || busy) && <div role="status" className="trip-status">{busy || status}</div>}
    {!settings && <footer>
      {count>0 && <div className="trip-actions">
        <button onClick={()=>{onPreview(saved ? emptyPreview : preview,true);setFolded(true);}}>看地图</button>
        <button className="trip-primary" disabled={saved || !!busy} onClick={save}>{saved?'已收藏':preview.lines.length?'保存标记和连线':'保存已定位标记'}</button>
      </div>}
      <div className="trip-compose">
        <textarea value={text} maxLength={1200} rows={2} placeholder={messages.length?'继续调整行程…':'输入你的旅行想法…'} aria-label="攻略消息"
          onChange={e=>setText(e.target.value)} onKeyDown={e=>{if(e.key==='Enter' && !e.shiftKey && !e.nativeEvent.isComposing){e.preventDefault();void run();}}}/>
        {busy ? <button onClick={cancel}>停止</button> : <button className="trip-primary" disabled={!text.trim()} aria-label="发送消息" onClick={()=>void run()}><ArrowUp size={20}/></button>}
      </div>
      <div className="trip-meta"><button disabled={!!busy} onClick={openSettings}>{providers[provider]?.label} · {config.model||'未选模型'} · {deviceGemini?'本机已启用':locked?'首次解锁':config.key?'本次会话':'设置密钥'}{proxyAvailable?` · AI ${proxyInfo.mode==='proxy'?'代理':proxyInfo.mode==='direct'?'直连':'自动'}`:''}</button>
      {!!messages.length && <button onClick={reset}>新对话</button>}</div>
    </footer>}
  </aside>;
}
