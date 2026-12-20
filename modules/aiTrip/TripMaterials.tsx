import { useEffect,useRef,useState } from 'react';
import type { PositionFix } from '../position/types';
import type { TripExtras } from './context';
import { TripContext } from './TripContext';
import { readArticle,screenshotData,extractUrl } from './article';

export type Materials = {extras:TripExtras;url:string;article:string;image:string};
export const blankMaterials:Materials={extras:{},url:'',article:'',image:''};

export function TripMaterials({value,change,fix,locate}:{
  value:Materials;change:(value:Materials)=>void;fix?:PositionFix|null;locate?:()=>void;
}) {
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const request=useRef<AbortController|null>(null);
  const latest=useRef(value);latest.current=value;
  useEffect(()=>()=>request.current?.abort(),[]);
  async function load(file?:File) {
    const job=new AbortController();request.current=job;setError('');setBusy(true);
    try {
      const data=file ? await screenshotData(file) : await readArticle(extractUrl(value.url)||value.url,job.signal);
      if(job.signal.aborted)return;
      change({...latest.current,...(file?{image:data}:{article:data})});
    } catch(e){ if(!job.signal.aborted)setError(e instanceof Error?e.message:'无法读取资料。'); }
    finally { if(!job.signal.aborted)setBusy(false); }
  }
  return <div className="trip-settings trip-materials">
    <TripContext value={value.extras} onChange={extras=>change({...latest.current,extras})}
      fix={fix?{...fix,altitude:fix.mslAltitudeMeters}:null} locate={locate}/>
    <section className="trip-context">
      <strong>文章与截图</strong>
      <small>支持微信公众号、小红书、马蜂窝、携程、维基导游等公开 HTTPS 页面。遇到登录或动态页面，可粘贴正文或选择截图。</small>
      <div className="trip-compose">
        <input value={value.url} type="url" maxLength={4096} aria-label="文章链接" placeholder="粘贴文章链接" disabled={busy}
          onChange={e=>change({...value,url:e.target.value,article:''})}/>
        <button disabled={busy||!value.url.trim()} onClick={()=>void load()}>读取</button>
      </div>
      <label>正文预览 · {value.article.length}/6000
        <textarea rows={4} disabled={busy} maxLength={6000} placeholder="可直接粘贴或编辑文章，长文请分段" value={value.article}
          onChange={e=>change({...value,article:e.target.value})}/>
      </label>
      <label>选择一张截图<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy}
        onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file) void load(file);}}/></label>
      {value.image&&<><img src={value.image} alt="待发送的截图" style={{maxWidth:'100%',maxHeight:180}}/>
        <button onClick={()=>change({...value,image:''})}>移除截图</button></>}
      <small>截图需要支持图片的模型。请先检查资料中的隐私信息。正文和截图仅附加到下一条消息。</small>
      {(busy||error)&&<small role="status">{busy?'正在读取…':error}</small>}
    </section>
    <button disabled={busy} onClick={()=>{change(blankMaterials);setError('');}}>清空所有资料</button>

  </div>;
}
