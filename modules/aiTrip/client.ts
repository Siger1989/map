export type TripChatMessage = { role: 'user' | 'assistant'; content: string };
export type TripAnswer = { reply: string; stops: { name: string; city: string; note: string }[] };
export type TripConfig = { baseUrl: string; model: string; key: string; deviceGemini?: boolean };
export const GEMINI_CHAT = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions';

type TripNativeBridge = {
  tripAiProxyInfo?: () => string;
  tripAiProxySave?: (mode:string,address:string) => boolean;
  tripGeminiState?: () => 'ready' | 'locked' | 'empty' | '';
  tripGeminiUnlock?: (code:string) => boolean;
  tripGeminiSave?: (key:string) => boolean;
  tripGeminiClear?: () => boolean;
  tripGeminiStart?: (requestId:string, body:string) => boolean;
  tripGeminiModels?: (requestId:string) => boolean;
  tripAiModels?: (requestId:string, chatUrl:string, key:string) => boolean;
  tripAiStart?: (requestId: string, url: string, key: string, body: string) => boolean;
  tripAiResult?: (requestId: string) => string;
  tripAiCancel?: (requestId: string) => void;
};
const SYSTEM = '你是旅行攻略助手。只输出JSON对象 {"reply":"...","stops":[{"name":"店名或地点名","city":"城市","note":"简短说明"}]}。stops必须完整重列本轮更新后的全部地点，最多8个；城市和地点名分开。禁止坐标、URL以及其他字段。没有地点时stops为空数组。';
const POLL_MS = 100;
const TIMEOUT_MS = 55_000;
function serviceError(code: unknown) {
  if (code === -1) return new Error('未找到本机代理，请开启代理应用或在服务设置中填写本机 HTTP 代理地址。');
  if (code === -2) return new Error('AI 连接或响应超时，请检查 AI 网络模式与代理端口。');
  if (code === -3) return new Error('无法连接 AI 服务，请检查服务地址、网络模式和代理端口。');
  if (code === 401 || code === 403) return new Error('请核对密钥、API 项目和模型权限');
  if (code === 429) return new Error('请求受限，请核对 API 余额和频率限制');
  return new Error('攻略服务暂不可用');
}

function endpoint(raw: string): string {
  let u: URL;
  try { u = new URL(raw.trim()); } catch { throw new Error('无效的服务地址'); }
  if (u.protocol !== 'https:' || u.username || u.password || u.search || u.hash) throw new Error('服务地址必须是安全的 HTTPS 地址');
  if (/\/chat\/completions\/?$/.test(u.pathname)) return u.href.replace(/\/$/, '');
  u.pathname = `${u.pathname.replace(/\/$/, '')}${/\/v1$/i.test(u.pathname) ? '' : '/v1'}/chat/completions`;
  return u.href;
}
function safeText(s: unknown, max: number): s is string {
  return typeof s === 'string' && !!s.trim() && s.length <= max && !/(https?:\/\/|www\.|\bgeo:)/i.test(s) &&
    !/(?:^|[^\d])[-+]?\d{1,3}\.\d{3,}\s*[,，/ ]\s*[-+]?\d{1,3}\.\d{3,}/.test(s);
}
function parseAnswer(raw: string): TripAnswer {
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  try {
    const parsed: unknown = JSON.parse(cleaned);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error();
    const x = parsed as Record<string, unknown>;
    if (Object.keys(x).some(k => k !== 'reply' && k !== 'stops') || !safeText(x.reply, 4000) || !Array.isArray(x.stops) || x.stops.length > 8) throw new Error();
    const stops = x.stops.map((s: unknown) => {
      if (!s || typeof s !== 'object' || Array.isArray(s)) throw new Error();
      const v = s as Record<string, unknown>;
      if (Object.keys(v).some(k => !['name', 'city', 'note'].includes(k)) || !safeText(v.name, 120) || !safeText(v.city, 80) || !safeText(v.note, 500)) throw new Error();
      return { name: v.name.trim(), city: v.city.trim(), note: v.note.trim() };
    });
    return { reply: x.reply.trim(), stops };
  } catch {
    if (!/^[{[]/.test(cleaned) && safeText(cleaned, 4000)) return { reply: cleaned, stops: [] };
    throw new Error('攻略响应格式无效');
  }
}
function responseContent(raw: string): string {
  try {
    const x = JSON.parse(raw) as { choices?: { message?: { content?: unknown } }[] };
    const content = x?.choices?.[0]?.message?.content;
    if (typeof content === 'string') return content;
  } catch { /* Native bridge may return plain model content. */ }
  return raw;
}
export function tripBridge(): TripNativeBridge | undefined {
  return typeof window === 'undefined' ? undefined : (window as unknown as { GuanyunNative?: TripNativeBridge }).GuanyunNative;
}
export async function requestTrip(config: TripConfig, messages: TripChatMessage[], signal: AbortSignal): Promise<TripAnswer> {
  const url = endpoint(config.baseUrl);
  const b = tripBridge();
  if (config.deviceGemini && (url !== GEMINI_CHAT || !b?.tripGeminiStart || !b.tripAiResult || !b.tripAiCancel))
    throw new Error('设备密钥仅限 Gemini 官方接口');
  if (!config.deviceGemini && (!config.key.trim() || config.key.length > 4096 || /[\r\n]/.test(config.key))) throw new Error('API密钥无效');
  if (!config.model.trim() || config.model.length > 200 || /[\r\n]/.test(config.model)) throw new Error('模型名称无效');
  if (!Array.isArray(messages) || !messages.length || messages.length > 100 || messages.some(m => !m || !['user', 'assistant'].includes(m.role) || typeof m.content !== 'string' || m.content.length > 8000)) throw new Error('对话内容无效');
  signal.throwIfAborted();
  const recent = messages.slice(-20).map(m => ({role: m.role, content: m.content}));
  const payload = () => JSON.stringify({model:config.model.trim(),
    ...(url === GEMINI_CHAT ? { response_format: { type: 'json_object' } } : {}),
    messages:[{role:'system',content:SYSTEM}, ...recent]});
  while (recent.length > 1 && new TextEncoder().encode(payload()).length > 32000) recent.shift();
  const body = payload();
  if (!b?.tripAiResult || !b.tripAiCancel || (!config.deviceGemini && !b.tripAiStart)) {
    try {
      const res = await fetch(url, { method: 'POST', redirect: 'error', credentials: 'omit', cache:'no-store', referrerPolicy:'no-referrer', signal, headers: { 'content-type': 'application/json', authorization: `Bearer ${config.key}` }, body });
      if (!res.ok) throw serviceError(res.status);
      const data = await res.json() as { choices?: { message?: { content?: unknown } }[] };
      if (typeof data.choices?.[0]?.message?.content !== 'string') throw new Error('攻略响应格式无效');
      return parseAnswer(data.choices[0].message.content);
    } catch (e) { if (signal.aborted) throw e; throw new Error(e instanceof Error && ['攻略响应格式无效', serviceError(401).message, serviceError(429).message].includes(e.message) ? e.message : '攻略服务暂不可用'); }
  }
  const raw = await nativeResult(b,signal,id=>config.deviceGemini
    ? b.tripGeminiStart!(id,body) : b.tripAiStart!(id,url,config.key,body));
  return parseAnswer(responseContent(raw));
}

export async function listTripModels(config:TripConfig, signal:AbortSignal):Promise<string[]> {
  signal.throwIfAborted();
  const url = endpoint(config.baseUrl);
  const b = tripBridge();
  let data: unknown;
  if (config.deviceGemini && (url !== GEMINI_CHAT || !b?.tripGeminiModels))
    throw new Error('设备密钥仅限 Gemini 官方接口');
  if (!config.deviceGemini && (!config.key.trim() || config.key.length > 4096 || /[\r\n]/.test(config.key)))
    throw new Error('请先配置密钥，再刷新模型。');
  if (b) {
    if (!b.tripAiResult || !b.tripAiCancel || (!config.deviceGemini && !b.tripAiModels))
      throw new Error('当前版本不支持刷新模型，请手动填写。');
    const raw = await nativeResult(b,signal,id=>config.deviceGemini
      ? b.tripGeminiModels!(id) : b.tripAiModels!(id,url,config.key),true);
    data = JSON.parse(raw);
  } else {
    const res = await fetch(new URL('../models',url), {
      method:'GET', redirect:'error', credentials:'omit', cache:'no-store', referrerPolicy:'no-referrer',
      signal, headers:{authorization:'Bearer '+config.key},
    });
    if (!res.ok) throw serviceError(res.status);
    try { data = await res.json(); } catch { throw new Error('服务未返回模型列表，请手动填写。'); }
  }
  const models = new Set<string>();
  const items = (data as {data?:unknown}|null)?.data;
  if (Array.isArray(items)) for (const item of items) {
    if (typeof item?.id !== 'string') continue;
    const name = url === GEMINI_CHAT ? item.id.replace(/^models\//,'') : item.id;
    if (!/^[A-Za-z0-9][A-Za-z0-9_.:/@+-]{0,199}$/.test(name) || /^(?:sk-|AQ\.|AIza)/i.test(name)
        || (config.key.length >= 8 && name.includes(config.key))) continue;
    models.add(name);
    if (models.size >= 500) break;
  }
  if (!models.size) throw new Error('没有可选模型，请手动填写模型名称。');
  return [...models].sort((a,b)=>a.localeCompare(b, 'en',{numeric:true}));
}

async function nativeResult(b:TripNativeBridge, signal:AbortSignal, start:(id:string)=>boolean, catalog=false) {
  const id = `trip-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  let finished = false;
  const cancel = () => { if (!finished) { finished = true; try { b.tripAiCancel!(id); } catch { /* ignore native failure */ } } };
  signal.addEventListener('abort', cancel, { once: true });
  try {
    const started = start(id);
    if (!started) throw new Error('攻略服务暂不可用');
    const until = Date.now() + (catalog ? 22_000 : TIMEOUT_MS);
    while (Date.now() < until) {
      signal.throwIfAborted();
      const result = b.tripAiResult!(id);
      if (result) {
        finished = true;
        let data: unknown;
        try { data = JSON.parse(result); } catch { throw new Error('攻略响应格式无效'); }
        if (data && typeof data === 'object' && 'shantuError' in data) throw serviceError('code' in data ? data.code : null);
        return result;
      }
      await new Promise<void>((resolve, reject) => {
        const onAbort = () => { clearTimeout(timer); signal.removeEventListener('abort', onAbort); reject(signal.reason); };
        const timer = setTimeout(() => { signal.removeEventListener('abort', onAbort); resolve(); }, POLL_MS);
        signal.addEventListener('abort', onAbort, { once: true });
      });
    }
    if (catalog) throw new Error('刷新模型超时，请检查 AI 网络模式或手动填写。');
    throw new Error('攻略请求超时，请检查服务设置中的 AI 网络模式和代理。');
  } finally { signal.removeEventListener('abort', cancel); if (!finished) cancel(); }
}
