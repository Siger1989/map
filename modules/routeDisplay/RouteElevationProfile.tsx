import type { ElevationSample } from '../journey/metrics';
import { useEffect, useId, useRef, useState } from 'react';
import {
  elevationColor,
  type ElevationScale,
} from '../routeAnalysis/elevationColors';
import { profileProgress } from './profileProgress';
const hasElevation = (value: number | null): value is number =>
  typeof value === 'number' && Number.isFinite(value);

function collectValidElevationRuns(samples: ElevationSample[]) {
  const runs: { distance: number; elevation: number }[][] = [];
  let current: { distance: number; elevation: number }[] = [];
  let activePart: ElevationSample['part'] | undefined;
  for (const sample of samples) {
    if (sample.part !== activePart || !Number.isFinite(sample.distance) || !hasElevation(sample.elevation)) {
      if (current.length >= 2) runs.push(current);
      current = [];
      activePart = sample.part;
    }
    if (Number.isFinite(sample.distance) && hasElevation(sample.elevation)) {
      current.push({ distance: sample.distance, elevation: sample.elevation });
    }
  }
  if (current.length >= 2) runs.push(current);
  return runs;
}
export function RouteElevationProfile({
  samples,
  scale,
  progress,
  compact = false,
  endpoints = false,
  selection,
  status,
}: {
  samples: ElevationSample[];
  scale: ElevationScale;
  progress?: number | null;
  compact?: boolean;
  endpoints?: boolean;
  selection?: { distance: number; elevation: number | null } | null;
  status?: string;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const gradientId = `route-ele-fill-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [compactWidth, setCompactWidth] = useState(240);
  useEffect(() => {
    if (!compact || !svgRef.current || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      const measuredWidth = entry.contentRect.width;
      if (measuredWidth > 0) {
        setCompactWidth(current => Math.abs(current - measuredWidth) < 0.5 ? current : measuredWidth);
      }
    });
    observer.observe(svgRef.current);
    return () => observer.disconnect();
  }, [compact]);
  const routeProgress = profileProgress(samples, progress);
  const distance = routeProgress.routeDistance;
  const width = compact ? compactWidth : 180, baseline = compact ? 38 : 58, height = compact ? 52 : 74;
  const x = (d: number) => 4 + (Math.max(0, Math.min(distance, Number.isFinite(d) ? d : 0)) / (distance || 1)) * (width - 8);
  const y = (h: number) =>
    baseline -
    ((h - (scale?.min ?? 0)) /
      Math.max(1, (scale?.max ?? 0) - (scale?.min ?? 0))) *
      (compact ? 26 : 44);
  const atSelection = selection && Number.isFinite(selection.distance)
    ? Math.max(0, Math.min(distance, selection.distance))
    : null;
  const selectionElevation = selection && typeof selection.elevation === 'number' && Number.isFinite(selection.elevation)
    ? selection.elevation
    : null;
  const missingStatus = selection && selectionElevation === null
    ? '所选点高程缺失'
    : routeProgress.distance !== null && routeProgress.elevation === null
      ? '当前位置高程缺失'
      : undefined;
  const profileStatus = [status, missingStatus].filter((value, index, all) =>
    value && all.indexOf(value) === index,
  ).join(' · ');
  const fillPath = (points: { distance: number; elevation: number }[]) => {
    const curve = points.map((point, index) =>
      `${index === 0 ? 'M' : 'L'}${x(point.distance)} ${y(point.elevation)}`,
    ).join(' ');
    const first = points[0], last = points.at(-1)!;
    return `${curve} L${x(last.distance)} ${baseline} L${x(first.distance)} ${baseline} Z`;
  };
  const validElevationRuns = collectValidElevationRuns(samples);
  return (
    <section
      className="route-elevation-profile glass"
      aria-label="地图路线海拔剖面"
    >
      <strong>海拔剖面</strong>
      <svg
        ref={compact ? svgRef : undefined}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`路线海拔剖面，全长 ${(distance / 1000).toFixed(1)} 公里`}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ebb432" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#ebb432" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <path d={`M4 ${baseline}H${width - 4}`} stroke="#8b9699" strokeWidth="0.5" />
        {validElevationRuns.map((run, index) => (
          <path key={`base-fill-${index}`} d={fillPath(run)} fill={`url(#${gradientId})`} />
        ))}
        {routeProgress.fillSegments.map((segment, index) => (
          <path key={`progress-fill-${index}`} d={fillPath(segment)} fill="#16833e" fillOpacity="0.26" aria-label="已行路线海拔填充" />
        ))}
        {samples.slice(1).map((b, i) => {
          const a = samples[i];
          return a.part === b.part && Number.isFinite(a.distance) &&
            Number.isFinite(b.distance) && hasElevation(a.elevation) &&
            hasElevation(b.elevation) ? (
            <path
              key={i}
              d={`M${x(a.distance)} ${y(a.elevation)}L${x(b.distance)} ${y(b.elevation)}`}
              stroke={elevationColor((a.elevation + b.elevation) / 2, scale)}
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          ) : null;
        })}
        <text x="4" y={height - 2}>
          {endpoints ? '起点 · 0' : '0'}
        </text>
        {routeProgress.distance !== null && <g aria-label={routeProgress.elevation === null ? '当前位置，高程缺失' : '当前位置'}>
          <path d={`M${x(routeProgress.distance)} ${routeProgress.elevation === null ? 12 : y(routeProgress.elevation)}V${baseline}`} stroke="#34d399" strokeWidth="0.9" strokeDasharray="2 2" />
          <circle cx={x(routeProgress.distance)} cy={routeProgress.elevation === null ? baseline : y(routeProgress.elevation)} r="6" fill="#2dd488" fillOpacity="0.24" />
          <circle cx={x(routeProgress.distance)} cy={routeProgress.elevation === null ? baseline : y(routeProgress.elevation)} r="3.2" fill={routeProgress.elevation === null ? 'white' : '#2dd488'} stroke="#ffffff" strokeWidth="1.4" />
        </g>}
        {selection && atSelection !== null && <g aria-label={selectionElevation === null ? '所选路线点，高程缺失' : '所选路线点'}>
          <path d={`M${x(atSelection)} 12V${baseline}`} stroke="#fec343" strokeWidth="1" strokeDasharray="4 2" />
          <circle cx={x(atSelection)} cy={selectionElevation === null ? baseline : y(selectionElevation)} r="6.5" fill="#fec343" fillOpacity="0.26" />
          <path d={`M${x(atSelection)} ${(selectionElevation === null ? baseline : y(selectionElevation)) - 4.2}l4.2 4.2-4.2 4.2-4.2-4.2z`} fill={selectionElevation === null ? 'white' : '#fec343'} stroke="#ffffff" strokeWidth="1.2" />
        </g>}
        <text x={width - 4} y={height - 2} textAnchor="end">
          {endpoints ? '终点 · ' : ''}{(distance / 1000).toFixed(1)} km
        </text>
        <text x="4" y="10">
          {scale
            ? `${Math.round(scale.min)}–${Math.round(scale.max)} m`
            : '暂无高程'}
        </text>
        {profileStatus && <text x={width - 4} y="10" textAnchor="end" aria-label="高程状态">{profileStatus}</text>}
      </svg>
    </section>
  );
}
