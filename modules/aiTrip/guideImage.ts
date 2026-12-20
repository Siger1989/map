import type { Guide } from './guides';
import type { Coordinate } from '../navigation/types';
import { guideLineImageLegs, guideMileage, legsMatchStations } from './guideDistances';
import type { ShareMapStyle } from '../routeShare/currentMapStyle';
import { renderGuideBaseMap } from '../routeShare/mapImage';
import QRCode from 'qrcode';
import { makeGuideQr } from './guideQr';
import { layoutGuideCallouts } from './guideCallouts';
import { layoutGuideMileage } from './guideMileageLayout';
import { guideLineAppearance } from './guides';
import { defaultGuideRouteStyle } from './plan';

const W = 1200, H = 1250;
const ink = '#102c2e', paper = '#fbf9f1', gold = '#ffcb53', teal = '#006b5e';
const modes = { pins:'地点', line:'示意线', area:'区域', bicycle:'骑行', pedestrian:'步行', auto:'驾车' };
type Pixel = { x:number; y:number };
type Pen = CanvasRenderingContext2D;
function surface(height:number) {
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = height;
  const c = canvas.getContext('2d');
  if (!c) throw new Error('无法创建攻略画布');
  return c;
}
function font(c:Pen, size:number, bold=false) {
  c.font = `${bold ? 700 : 400} ${size}px "Noto Sans CJK SC", "Microsoft YaHei", sans-serif`;
}
function wrap(c:Pen, text:string, width:number) {
  const rows:string[] = [];
  for (const paragraph of text.trim().split(/\r?\n/)) {
    let line='';
    for (const next of paragraph.trim()) {
      if (line && c.measureText(line + next).width > width) { rows.push(line); line=''; }
      line += next;
    }
    if (line) rows.push(line);
  }
  return rows;
}
function shorten(c:Pen, text:string, width:number) {
  if (c.measureText(text).width <= width) return text;
  const first = wrap(c, text.slice(0, 80), width - c.measureText('…').width)[0] ?? '';
  return first + '…';
}
function path(c:Pen, points:Pixel[]) {
  c.beginPath();
  points.forEach(({x,y},i)=>i ? c.lineTo(x,y) : c.moveTo(x,y));
}
function stroke(c:Pen, color:string, width:number) {
  c.lineWidth=width; c.strokeStyle=color; c.stroke();
}
function circle(c:Pen, x:number, y:number, r:number) {
  c.beginPath(); c.arc(x,y,r,0,Math.PI*2);
}

// A missing provider image must never be replaced by a different provider or a made-up map.
function schematic(coords:Coordinate[]) {
  const c=surface(H);
  c.fillStyle='#18393b'; c.fillRect(0,0,W,H);
  for(let x=0;x<W;x+=75){path(c,[{x,y:0},{x,y:H}]);stroke(c,'#24484a',1);}
  for(let y=0;y<H;y+=75){path(c,[{x:0,y},{x:W,y}]);stroke(c,'#24484a',1);}
  const start=coords[0][0];
  const mercator=coords.map(([lng,lat])=>({
    x:((lng-start+540)%360-180)*Math.PI/180,
    y:-Math.asinh(Math.tan(Math.max(-85,Math.min(85,lat))*Math.PI/180)),
  }));
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
  for(const p of mercator){left=Math.min(left,p.x);top=Math.min(top,p.y);right=Math.max(right,p.x);bottom=Math.max(bottom,p.y);}
  const scale=Math.min((W-310)/Math.max(1e-7,right-left),(H-300)/Math.max(1e-7,bottom-top));
  return {canvas:c.canvas,points:mercator.map(p=>({x:W/2+(p.x-(left+right)/2)*scale,y:H/2+(p.y-(top+bottom)/2)*scale}))};
}
async function baseMap(coords:Coordinate[], current:ShareMapStyle|null, signal:AbortSignal) {
  if (current) {
    const controller=new AbortController();
    const cancel=()=>controller.abort();
    signal.addEventListener('abort',cancel,{once:true});
    const timer=setTimeout(cancel,25000);
    try {
      const map=await renderGuideBaseMap(coords,controller.signal,current);
      if (map.points.length===coords.length && map.points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.y>=0&&p.x<=W&&p.y<=H)) {
        return {...map,credit:current.attribution, fallback:false};
      }
    } catch { signal.throwIfAborted(); }
    finally { clearTimeout(timer); signal.removeEventListener('abort',cancel); }
  }
  return {...schematic(coords),credit:'位置示意图  ·  按实际坐标绘制，未加载底图',fallback:true};
}
function drawPins(c:Pen, pins:Pixel[], names:string[]) {
  font(c,30,true);
  const labels=pins.map((p,i)=>{
    const label=shorten(c,names[i] || '未命名',pins.length>10?126:242);
    return {...p,label,width:Math.ceil(c.measureText(label).width)+90,height:58};
  });
  const pinBoxes=layoutGuideCallouts(labels,W,H);
  c.lineJoin='round'; c.lineCap='round';
  pinBoxes.forEach(({fromX,fromY,tipX,tipY},i)=>{
    const angle=Math.atan2(tipY-fromY,tipX-fromX);
    const wing=(a:number)=>({x:tipX-22*Math.cos(a),y:tipY-22*Math.sin(a)});
    path(c,[{x:fromX,y:fromY},{x:tipX,y:tipY}]);
    stroke(c,ink,12);stroke(c,gold,6);
    path(c,[wing(angle-.47),{x:tipX,y:tipY},wing(angle+.47)]);
    stroke(c,ink,12);stroke(c,gold,6);
    circle(c,pins[i].x,pins[i].y,6);stroke(c,ink,6);stroke(c,'#fff7d9',3);
  });
  pinBoxes.forEach(({left,top},i)=>{
    const {width,height,label}=labels[i];
    c.fillStyle=ink; c.beginPath();c.roundRect(left,top,width,height,16);c.fill();stroke(c,'#f9da83',2);
    c.fillStyle=gold;circle(c,left+30,top+29,21);c.fill();
    c.fillStyle=ink;font(c,25,true); c.textAlign='center';c.fillText(String(i+1),left+30,top+38,38);
    c.textAlign='left';c.fillStyle='#fffdf3';font(c,30,true);c.fillText(label,left+63,top+40);
  });
  return pinBoxes.map(({left,top,fromX,fromY,tipX,tipY},i)=>({
    x:pins[i].x, y:pins[i].y,
    bounds:{left,top,right:left+labels[i].width,bottom:top+labels[i].height},
    arrow:{start:{x:fromX,y:fromY},end:{x:tipX,y:tipY}},
  }));
}

function routeCasing(color:string) {
  const red=parseInt(color.slice(1,3),16);
  const green=parseInt(color.slice(3,5),16);
  const blue=parseInt(color.slice(5,7),16);
  return .2126*red+.7152*green+.0722*blue < 125 ? '#fffdf3' : ink;
}

async function guideCode(guide: Guide) {
  try {
    const {text, note} = makeGuideQr(guide);
    // Use whole pixels per module, including the four-module quiet zone.
    const options = {errorCorrectionLevel:'M', margin:4} as const;
    const modules = QRCode.create(text, options).modules.size + 8;
    const scale = Math.floor(660 / modules);
    const canvas = document.createElement('canvas');
    await QRCode.toCanvas(canvas, text, {...options, scale});
    return {canvas, note};
  } catch (e) {
    return {canvas:null, note:e instanceof Error ? e.message : '未能生成攻略二维码'};
  }
}

async function jpeg(canvas:HTMLCanvasElement, stamp:number) {
  const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/jpeg',.95));
  if(!blob) throw new Error('未能生成攻略图片');
  return new File([blob],`Shantu-route-${stamp}.jpg`,{type:'image/jpeg'});
}

type Row={text:string;size:number;bold:boolean;height:number;color:string;index?:number};
export async function renderGuideImage(guide:Guide, current:ShareMapStyle|null, signal:AbortSignal) {
  signal.throwIfAborted();
  const pins=guide.preview.pins.filter(p=>p.visible);
  const lines=guide.preview.lines.filter(l=>!l.hidden);
  const legs=lines.flatMap((line,lineIndex)=>guideLineImageLegs(guide,line).map(leg=>({
    ...leg, lineIndex, text:(leg.straight?'直线 ':'')+guideMileage(leg.metres),
  })));
  const parts=lines.flatMap(l=>l.segments).filter(p=>p.length>1);
  const areas=(guide.preview.areas ?? []).filter(a=>a.visible!==false).map(a=>a.boundary).filter(b=>b.length>2);
  const coords=[...pins.map(p=>p.coordinates),...parts.flat(),...areas.flat(),...legs.map(l=>l.coordinates)];
  const map=coords.length ? await baseMap(coords,current,signal) : null;
  signal.throwIfAborted();
  if(map){
    const c=map.canvas.getContext('2d')!;
    c.lineCap='round';c.lineJoin='round';
    let offset=pins.length;
    const take=(n:number)=>{const list=map.points.slice(offset,offset+n);offset+=n;return list;};
    const routes=lines.map(line=>{
      const style=line.style ? guideLineAppearance(line.style) : defaultGuideRouteStyle;
      // Canvas export uses twice the apparent stroke width of the live map.
      const width=style.width*2;
      return line.segments.map(part=>({points:part.length>1?take(part.length):[],color:style.color,width}));
    });
    for(const area of areas){
      path(c,take(area.length));c.closePath();c.fillStyle='#42e2bb44';c.fill();stroke(c,ink,8);stroke(c,'#67edcf',4);
    }
    for(const {points,color,width} of routes.flat()){
      if(points.length<2) continue;
      path(c,points);
      if(guide.mode==='line') c.setLineDash([22,12]);
      stroke(c,routeCasing(color),width+6);stroke(c,color,width);c.setLineDash([]);
    }
    const centres=take(legs.length);
    const stations=drawPins(c,map.points.slice(0,pins.length),pins.map(p=>p.name));
    c.save();
    font(c,28,true);c.textAlign='center';c.textBaseline='middle';
    c.strokeStyle=ink;c.fillStyle='#fffdf3';c.lineWidth=7;
    const labels=layoutGuideMileage(legs.map(({text,lineIndex,span},i)=>({
      centre:centres[i],routes:routes[lineIndex],span,width:Math.ceil(c.measureText(text).width)+10,height:36,
    })),stations,W,H);
    labels.forEach((label,i)=>{
      if(!label) return;
      c.save();c.translate(label.x,label.y);c.rotate(label.angle);
      c.strokeText(legs[i].text,0,0);c.fillText(legs[i].text,0,0);c.restore();
    });
    c.restore();
  }
  const qr=await guideCode(guide);
  signal.throwIfAborted();
  const measure=surface(1), rows:Row[]=[];
  const append=(text:string,size:number,bold:boolean,color:string,height:number,index?:number)=>{
    font(measure,size,bold);
    wrap(measure,text,1050).forEach((value,i)=>rows.push({text:value,size,bold,color,height,index:i===0?index:undefined}));
  };
  const gap=()=>rows.push({text:'',size:1,bold:false,color:ink,height:18});
  if(legs.length){
    gap();append('分段距离',36,true,teal,60);
    const ordered=pins.length===guide.preview.pins.length && legsMatchStations(guide.preview,legs.length);
    legs.forEach((leg,i)=>{
      const label=ordered?(i+1)+' '+pins[i].name+' → '+(i+2)+' '+pins[i+1].name:'第 '+(i+1)+' 段';
      append(label+'   ·   '+leg.text,32,true,ink,48);
    });
  }
  pins.forEach((p,i)=>{
    gap();append(p.name||'未命名地点',38,true,ink,58,i+1);
    if(p.note) append(p.note,32,false,'#365552',47);
  });
  if(guide.pending.length){
    gap();append('待确认地点',36,true,teal,60);
    for(const p of guide.pending)append([p.name,p.city,p.note].filter(Boolean).join(' · '),32,false,ink,47);
  }
  if(guide.body.trim() && !guide.id.startsWith('trip-')) {
    gap(); append('攻略正文',36,true,teal,60); append(guide.body,32,false,ink,48);
  }
  const heading=guide.title.trim()||'出行攻略';
  font(measure,48,true);
  const title=wrap(measure,heading,1100);
  const top=134+Math.min(3,title.length)*62;
  if(title.length>3)title[2]=shorten(measure,title.slice(2).join(''),1100);
  const distance=legs.length ? (legs.every(l=>l.straight)?'直线合计 ':'全程 ')+guideMileage(legs.reduce((sum,l)=>sum+l.metres,0)) : '';
  const meta=[modes[guide.mode],pins.length?`${pins.length} 站`:'',distance,guide.stats??''].filter(Boolean).join('   /   ');
  const files:File[]=[];
  const stamp=Date.now();
  let cursor=0;
  do {
    const first=!files.length;
    const mapHeight=first&&map?H+50:0;
    let height=top+mapHeight+105;
    const start=cursor;
    while(cursor<rows.length && height+rows[cursor].height<6700)height+=rows[cursor++].height;
    // Each page can be sent or scanned independently.
    if(qr.canvas)height+=qr.canvas.height+76;
    const c=surface(height);
    c.fillStyle=paper;c.fillRect(0,0,W,height);
    c.fillStyle=ink;c.fillRect(0,0,W,top);
    c.fillStyle=gold;font(c,26,true);c.fillText('山兔   /   出行攻略',52,52);
    c.textAlign='right'; c.fillStyle='#b4d7cb';font(c,25);
    c.fillText(new Date(guide.createdAt).toLocaleDateString('zh-CN'),W-52,52);c.textAlign='left';
    c.fillStyle='#ffffff';font(c,48,true);title.slice(0,3).forEach((t,i)=>c.fillText(t,50,119+i*62));
    c.fillStyle='#adead5';font(c,29);c.fillText(shorten(c,meta,1100),52,top-31);
    let y=top;
    if(first&&map){
      c.drawImage(map.canvas,0,y,W,H);y+=H;
      c.fillStyle='#dcf0e6';c.fillRect(0,y,W,50);
      c.fillStyle=teal;font(c,22);c.fillText(shorten(c,map.credit || '当前地图图源',1110),46,y+33);y+=50;
    }
    for(const r of rows.slice(start,cursor)){
      y+=r.height;
      if(r.index!==undefined){
        circle(c,64,y-13,23);c.fillStyle=teal;c.fill();c.textAlign='center';font(c,26,true);
        c.fillStyle=paper;c.fillText(String(r.index),64,y-4,40);c.textAlign='left';
      }
      c.fillStyle=r.color;font(c,r.size,r.bold);c.fillText(r.text,109,y);
    }
    if(qr.canvas){
      y+=46;
      c.fillStyle='#e4efe9';c.fillRect(32,y-14,W-64,qr.canvas.height+28);
      c.drawImage(qr.canvas,46,y);
      const x=80+qr.canvas.width;
      const mid=y+qr.canvas.height/2;
      c.fillStyle=ink;font(c,42,true);c.fillText('扫码收藏攻略',x,mid-85);
      c.fillStyle=teal;font(c,30,true);c.fillText('山兔地图 · 收藏 → 攻略 → 扫码',x,mid-20,W-x-50);
      font(c,28);c.fillText('也可以直接识别这张图片',x,mid+26);
      c.fillStyle='#365552';font(c,26);
      wrap(c,qr.note || '离线读取，确认后存入收藏。',W-x-60).slice(0,5).forEach((row,i)=>c.fillText(row,x,mid+92+i*38));
    }
    c.fillStyle='#c0cfc5';c.fillRect(50,height-66,1100,2);
    font(c,24,true);c.fillStyle=teal;c.fillText('山兔地图',50,height-23);
    c.textAlign='right';c.fillText(String(files.length+1).padStart(2,'0'),1150,height-23);
    files.push(await jpeg(c.canvas,stamp+files.length));
    signal.throwIfAborted();
    c.canvas.width=1;
  }while(cursor<rows.length);
  const code=qr.canvas ? await jpeg(qr.canvas,stamp+files.length) : null;
  return {files, code, note:qr.note, fallback:!!map?.fallback};
}
