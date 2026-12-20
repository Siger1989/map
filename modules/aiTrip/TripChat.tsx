import { useEffect, useRef, useState } from 'react';
import { ArrowUp, ChevronDown, MapPinned, Settings2, Sparkles, X } from 'lucide-react';
import { GEMINI_CHAT, tripBridge, requestTrip, type TripAnswer, type TripChatMessage, type TripConfig } from './client';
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

export function TripChat({onPreview,onSave,onClose}:{
  onPreview:(preview:Preview,focus:boolean)=>void;
  onSave:()=>void;
  onClose:()=>void;
}) {
  const [messages,setMessages] = useState<Bubble[]>([]);
  const bridge = tripBridge();
  const [vault,setVault] = useState(() => bridge?.tripGeminiState?.() || '');
  const [provider,setProvider] = useState(() => vault === 'ready' || vault === 'locked' ? 4 : 0);
  const [config,setConfig] = useState<TripConfig>(() => ({...providers[provider]!,key:''}));
  const [secret,setSecret] = useState('');
  const [manual,setManual] = useState(false);
  const [confirmClear,setConfirmClear] = useState(false);
  const gemini = config.baseUrl === GEMINI_CHAT && !!vault && provider === 4;
  const deviceGemini = gemini && vault === 'ready';
  const locked = gemini && vault === 'locked' && !manual;
  function provision() {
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

  useEffect(() => () => request.current?.abort(),[]);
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
      <button disabled={!!busy} onClick={()=>{setStatus('');setSettings(!settings);setSecret('');setManual(false);setConfirmClear(false);}} aria-label="服务设置"><Settings2 size={18}/></button>
      <button onClick={()=>setFolded(true)} aria-label="收起看地图"><ChevronDown size={20}/></button>
      <button onClick={()=>{cancel();onClose();}} aria-label="结束会话"><X size={19}/></button>
    </header>
    <div className="trip-body" ref={scroll}>
      {settings ? <div className="trip-settings">
        <label>服务商<select value={provider} onChange={e=>{
          const index=Number(e.target.value);
          setSecret(''); setManual(false); setConfirmClear(false); setProvider(index); setConfig({...providers[index]!,key:''}); reset();
        }}>{providers.map((p,i)=><option key={p.label} value={i}>{p.label}</option>)}</select></label>
        {gemini ? <small>Google 官方服务 · generativelanguage.googleapis.com</small> :
        <label>服务地址<input type="url" value={config.baseUrl} readOnly={provider<2 || provider===4} placeholder="填写服务商提供的 HTTPS 地址"
          onChange={e=>{setConfig({...config,baseUrl:e.target.value,key:''});reset();}}/></label>}
        <label>模型<input value={config.model} onChange={e=>setConfig({...config,model:e.target.value})}/></label>
        {gemini ? <>
          {deviceGemini && !manual ? <>
            <b>已启用 · 本机安全保存</b>
            <button onClick={()=>{setManual(true);setConfirmClear(false);setStatus('');}}>更换 Gemini 密钥</button>
            <button onClick={()=>{
              if (!confirmClear) {setConfirmClear(true);return;}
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
          onChange={e=>setConfig({...config,key:e.target.value.trim()})}/></label>
        <small>请核对服务域名。对话会发送给该服务，可能消耗 API 额度。核对地点时仅用地名和城市向地图服务检索。切换服务会清空对话和密钥，关闭窗口后不保留。</small></>}
        <button className="trip-primary" onClick={()=>{setSecret('');setManual(false);setConfirmClear(false);setStatus('');setSettings(false);}}>返回对话</button>
      </div> : <>
        {!messages.length && <div className="trip-intro">
          <b>这次想去哪儿？</b><p>告诉我城市、天数和偏好。我会把每一站标到地图上，你也可以随时调整行程。</p>
          {locked && <button className="trip-primary" onClick={()=>setSettings(true)}>解锁 Gemini</button>}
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
      <div className="trip-meta"><button disabled={!!busy} onClick={()=>{setStatus('');setSettings(true);}}>{providers[provider]?.label} · {deviceGemini?'本机已启用':locked?'首次解锁':config.key?'本次会话':'设置密钥'}</button>
      {!!messages.length && <button onClick={reset}>新对话</button>}</div>
    </footer>}
  </aside>;
}
