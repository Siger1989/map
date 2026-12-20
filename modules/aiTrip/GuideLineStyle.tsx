import { Pipette } from 'lucide-react';
import { TRACK_WIDTHS } from '../tracks/style';
import type { GuideLineAppearance } from './guides';
import { defaultGuideRouteStyle } from './plan';
import './guideLineStyle.css';

const presets = [
  ['青色', defaultGuideRouteStyle.color],
  ['蓝色', '#377eb8'],
  ['橙色', '#ff7f00'],
  ['红色', '#e41a1c'],
] as const;

export function GuideLineStyle({ value, onChange, disabled }: {
  value: GuideLineAppearance;
  onChange: (style: GuideLineAppearance) => void;
  disabled?: boolean;
}) {
  return <div className="guide-line-style" role="group" aria-label="路线样式">
    <div className="guide-line-style-control" role="group" aria-label="路线颜色">
      {presets.map(([name, color]) => <button type="button" key={color} className="guide-line-style-swatch"
        aria-label={name} aria-pressed={value.color === color} disabled={disabled}
        onClick={() => onChange({ ...value, color })}>
        <span style={{ backgroundColor: color }}/>
      </button>)}
      <label className="guide-line-style-custom" title="自定义路线颜色">
        <input type="color" aria-label="自定义路线颜色" disabled={disabled} value={value.color}
          onChange={event => onChange({ ...value, color: event.currentTarget.value })}/>
        <Pipette size={12} aria-hidden="true"/>
      </label>
    </div>
    <label className="guide-line-style-control">
      粗细
      <select aria-label="路线粗细" disabled={disabled} value={value.width}
        onChange={event => onChange({ ...value, width: Number(event.currentTarget.value) })}>
        {TRACK_WIDTHS.map(width => <option key={width} value={width}>{width} px</option>)}
      </select>
    </label>
  </div>;
}
