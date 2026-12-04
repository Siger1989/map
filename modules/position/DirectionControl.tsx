import { Navigation2 } from 'lucide-react';
import type { DirectionMode } from './types';
const MODES: {id:DirectionMode;label:string}[]=[
  {id:'free',label:'自由转向'},{id:'north',label:'正北朝上'},
  {id:'device',label:'手机朝向朝上'},{id:'motion',label:'运动方向朝上'},
];
const SHORT_LABELS: Record<DirectionMode,string> = {
  free:'自由', north:'正北', device:'手机', motion:'运动',
};
export function DirectionControl({mode,status,onChange}:{mode:DirectionMode;status?:string;onChange:(mode:DirectionMode)=>void}){
  const currentIndex=Math.max(0,MODES.findIndex(item=>item.id===mode));
  const current=MODES[currentIndex];
  const next=MODES[(currentIndex+1)%MODES.length];
  const accessibleLabel=`当前${current.label}；点击切换到${next.label}`;
  return <button className="position-dock-button position-direction-button glass" aria-label={accessibleLabel}
      aria-pressed={mode!=='free'} title={[accessibleLabel,status].filter(Boolean).join('；')} onClick={()=>onChange(next.id)}>
      {mode==='motion'?<Navigation2 size={17} fill="currentColor"/>:(
        <svg className="direction-compass-needle" width={18} height={18} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 3L15.4 12H8.6L12 3Z" fill="#ef5347" />
          <path d="M12 21L8.6 12H15.4L12 21Z" fill="#cbd5e1" opacity="0.88" />
          <circle cx="12" cy="12" r="1.8" fill="#14181d" stroke="#f8fafc" strokeWidth="1.1" />
        </svg>
      )}
      <small>{SHORT_LABELS[mode]}</small>
    </button>;
}
