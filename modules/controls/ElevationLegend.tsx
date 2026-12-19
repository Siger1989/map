import {
  ELEVATION_FILL_COLORS_25,
  ELEVATION_FILL_STEP_METERS,
  NATURAL_ELEVATION_COLORS,
} from '../terrain/elevationColors';
import { contourInterval } from '../terrain/contourInterval';
import type { ElevationPalette } from '../map/types';

export function ElevationLegend({
  interval = 30,
  palette = 'natural',
}: {
  interval?: number;
  palette?: ElevationPalette;
}) {
  const contourStep = contourInterval(interval);
  const gradient =
    palette === 'natural'
      ? NATURAL_ELEVATION_COLORS.map(([height, color]) => `${color} ${((height + 500) / 9500) * 100}%`).join(',')
      : ELEVATION_FILL_COLORS_25.flatMap(([height, color], index) => {
          const percent = ((height + 500) / 9500) * 100;
          const prior = ELEVATION_FILL_COLORS_25[index - 1]?.[1] ?? color;
          return index === 0
            ? [`${color} ${percent}%`]
            : [`${prior} ${percent}%`, `${color} ${percent}%`];
        }).join(',');
  const modeLabel = palette === 'natural' ? '自然地貌连续色带' : `固定${ELEVATION_FILL_STEP_METERS}米细分`;
  return <aside className="elevation-legend elevation-legend-compact" aria-label={`海拔颜色参考，单位米，${modeLabel}`} title={`海拔填色色标；${modeLabel}，当前等高距${contourStep}米只控制等高线`}>
    <strong>海拔m</strong><div className="elevation-compact-scale"><i style={{background:`linear-gradient(to top,${gradient})`}}/>
    {[9000,6000,3000,0].map(h=><span key={h} style={{bottom:`${(h+500)/9500*100}%`}}>{h}</span>)}</div>
  </aside>;
}
