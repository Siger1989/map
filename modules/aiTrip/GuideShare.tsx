import {useContext,useEffect,useRef,useState} from 'react';
import {CurrentMapContext} from '../routeShare/CurrentMapContext';
import {deliverRouteFile} from '../routeShare/delivery';
import {useRouteDialogFocus} from '../tracks/useRouteDialogFocus';
import type {Guide} from './guides';
import {renderGuideImage} from './guideImage';
import '../guidance/navigationStart.css';
import './guideShare.css';

export function GuideShare({guide,onClose}:{guide:Guide;onClose:()=>void}) {
  const dialog=useRouteDialogFocus(onClose);
  const current=useRef(useContext(CurrentMapContext));
  const [pages,setPages]=useState<{file:File;url:string}[]>([]);
  const [code,setCode]=useState<{file:File;url:string}|null>(null);
  const [codeOnly,setCodeOnly]=useState(false);
  const [note,setNote]=useState('');
  const [index,setIndex]=useState(0);
  const [attempt,setAttempt]=useState(0);
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(true);
  const [zoom,setZoom]=useState(false);
  const page=codeOnly?code:pages[index];
  const item=codeOnly?'二维码':pages.length>1?'本张':'图片';
  useEffect(()=>{
    const controller=new AbortController();
    const urls:string[]=[];
    setBusy(true);setPages([]);setCode(null);setCodeOnly(false);setNote('');setIndex(0);setZoom(false);setMessage('正在生成攻略图…');
    void (async()=>{
      try {
        const result=await renderGuideImage(guide,current.current?.()??null,controller.signal);
        if(controller.signal.aborted)return;
        const preview=(file:File)=>{
          const url=URL.createObjectURL(file);
          urls.push(url);
          return {file,url};
        };
        setPages(result.files.map(preview));
        setCode(result.code?preview(result.code):null);
        setNote(result.code?result.note:'图片不含二维码，'+result.note);
        setMessage(result.fallback?'底图未加载，已按实际坐标生成示意图。':'');
      } catch(e) {
        if(!controller.signal.aborted)setMessage(e instanceof Error?e.message:'无法生成攻略图');
      } finally {if(!controller.signal.aborted)setBusy(false);}
    })();
    return ()=>{controller.abort();urls.forEach(url=>URL.revokeObjectURL(url));};
  },[guide,attempt]);
  async function deliver(share:boolean){
    if(!page||busy)return;
    setBusy(true);
    try {setMessage(await deliverRouteFile(page.file,share));}
    catch(e){setMessage(e instanceof Error?e.message:'图片输出失败');}
    finally{setBusy(false);}
  }
  return <div className="route-dialog-backdrop guide-share-backdrop" data-native-map-ui>
    <section ref={dialog} className="route-dialog glass guide-share" role="dialog" aria-modal="true" aria-label="分享攻略">
      <header><strong>分享攻略</strong>
        {code && <button aria-pressed={codeOnly} onClick={()=>{setCodeOnly(!codeOnly);setZoom(false);setMessage('');}}>
          {codeOnly?'查看攻略图':'单独二维码'}
        </button>}
        <button onClick={onClose}>返回</button></header>
      {page && <div key={codeOnly?"code":"poster"} className="guide-share-scroll">
        <img src={page.url} alt={codeOnly?'攻略二维码':'攻略分享图，点击切换大小'} role="button" tabIndex={0} aria-pressed={zoom}
          onClick={()=>setZoom(!zoom)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();setZoom(!zoom);}}}
          style={{width:zoom?'190%':'100%'}}/>
      </div>}
      {!codeOnly && pages.length>1 && <div className="guide-share-buttons">
        <button disabled={!index} onClick={()=>setIndex(index-1)}>上一张</button>
        <span>{index+1} / {pages.length}</span>
        <button disabled={index===pages.length-1} onClick={()=>setIndex(index+1)}>下一张</button>
      </div>}
      {note && <small>{note}</small>}
      {message && <small role="status">{message}</small>}
      <div className="guide-share-buttons">
        <button disabled={busy} onClick={()=>setAttempt(attempt+1)}>重新生成</button>
        <button disabled={busy||!page} onClick={()=>void deliver(false)}>保存{item}</button>
        <button className="primary" disabled={busy||!page} onClick={()=>void deliver(true)}>分享{item}</button>
      </div>
    </section>
  </div>;
}
