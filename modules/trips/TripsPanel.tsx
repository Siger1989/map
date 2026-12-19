'use client';

import { useEffect, useState } from 'react';
import { CalendarSync, Eye, EyeOff, Plane, Sparkles, Trash2, TrainFront } from 'lucide-react';
import { MapSwitch } from '../ui/MapSwitch';
import { computeTripMeta } from './parser';
import type { TripFilter, TripRecord } from './types';

type Props = {
  trips: TripRecord[];
  layerVisible: boolean;
  onLayerVisibleChange: (visible: boolean) => void;
  filter: TripFilter;
  onFilterChange: (filter: TripFilter) => void;
  selectedId: string | null;
  onSelectTrip: (trip: TripRecord) => void;
  onToggleTripVisible: (id: string) => void;
  onRemoveTrip: (id: string) => void;
  onAdjustDelay?: (id: string, deltaMinutes: number) => void;
  onMarkDepartedNow?: (id: string) => void;
  onResetDelay?: (id: string) => void;
  onImportText: (text: string) => TripRecord | null;
  onSyncCalendar: () => void;
  onLoadDemo: () => void;
  onClearDemo: () => void;
  statusMessage: string | null;
  nativeSupported: boolean;
};

export function TripsPanel({
  trips,
  layerVisible,
  onLayerVisibleChange,
  filter,
  onFilterChange,
  selectedId,
  onSelectTrip,
  onToggleTripVisible,
  onRemoveTrip,
  onAdjustDelay,
  onMarkDepartedNow,
  onResetDelay,
  onImportText,
  onSyncCalendar,
  onLoadDemo,
  onClearDemo,
  statusMessage,
  nativeSupported,
}: Props) {
  const [draft, setDraft] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const hasDemo = trips.some((t) => t.source === 'demo');

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(timer);
  }, []);

  const filteredTrips = trips.filter((t) => {
    if (filter === 'all') return true;
    if (filter === 'flight') return t.category === 'flight';
    return t.category !== 'flight';
  });

  const handleImport = () => {
    if (!draft.trim()) return;
    const imported = onImportText(draft);
    if (imported) setDraft('');
  };

  return (
    <div className="trips-panel">
      <div className="trips-panel__top">
        <MapSwitch
          checked={layerVisible}
          label="地图显示航班 / 铁路行程"
          onChange={onLayerVisibleChange}
        />
        <div className="trips-panel__quick-actions">
          <button type="button" className="trips-panel__action is-primary" onClick={onSyncCalendar}>
            <CalendarSync size={14} aria-hidden="true" />
            <span>{nativeSupported ? '同步手机日历' : '日历同步(安卓)'}</span>
          </button>
          <button type="button" className="trips-panel__action" onClick={hasDemo ? onClearDemo : onLoadDemo}>
            <Sparkles size={14} aria-hidden="true" />
            <span>{hasDemo ? '清除示例' : '加载示例'}</span>
          </button>
        </div>
      </div>

      <div className="trips-panel__import">
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          rows={2}
          placeholder="粘贴航班/12306短信、小布识屏文字，如：CA4101 明天 08:30 成都天府T2→北京首都T3"
          aria-label="粘贴行程文本"
        />
        <button type="button" className="trips-panel__import-btn" onClick={handleImport} disabled={!draft.trim()}>
          离线识别并导入
        </button>
      </div>

      {statusMessage && <p className="trips-panel__status" role="status">{statusMessage}</p>}

      <div className="trips-panel__filters" role="tablist" aria-label="行程分类筛选">
        {(
          [
            ['all', `全部 (${trips.length})`],
            ['flight', `航班 (${trips.filter((t) => t.category === 'flight').length})`],
            ['rail', `高铁/火车 (${trips.filter((t) => t.category !== 'flight').length})`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={filter === id}
            aria-pressed={filter === id}
            onClick={() => onFilterChange(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="trips-panel__list">
        {filteredTrips.length === 0 ? (
          <p className="trips-panel__empty">
            暂无行程。点击上方「同步手机日历」、直接把短信/航旅文字分享到山兔，或点「加载示例」预览 3D 航线与铁路效果。
          </p>
        ) : (
          filteredTrips.map((trip) => {
            const meta = computeTripMeta(trip, trips, now);
            const active = trip.id === selectedId && trip.visible;
            return (
              <div
                key={trip.id}
                className={`trips-panel__card${active ? ' is-selected' : ''}${trip.visible ? '' : ' is-hidden'}`}
                style={{ '--trip-accent': meta.color } as React.CSSProperties}
              >
                <button
                  type="button"
                  className="trips-panel__card-main"
                  onClick={() => onSelectTrip(trip)}
                >
                  <div className="trips-panel__card-head">
                    <span className="trips-panel__code">
                      {trip.category === 'flight' ? (
                        <Plane size={13} aria-hidden="true" />
                      ) : (
                        <TrainFront size={13} aria-hidden="true" />
                      )}
                      <strong>{trip.code}</strong>
                      <small>{meta.modeLabel}</small>
                    </span>
                    <span className="trips-panel__countdown">{meta.countdownText}</span>
                  </div>
                  <div className="trips-panel__route">
                    {trip.from.name} → {trip.to.name}
                  </div>
                  <div className="trips-panel__times">
                    {meta.timeRangeText}（{meta.durationText} · {meta.distanceKm.toLocaleString()} km）
                  </div>
                  {meta.phase === 'active' && (
                    <div className="trips-panel__progress" aria-label={`时间估算进度 ${Math.round(meta.progress * 100)}%`}>
                      <div className="trips-panel__progress-track">
                        <div
                          className="trips-panel__progress-fill"
                          style={{ width: `${Math.max(2, Math.min(100, Math.round(meta.progress * 100)))}%` }}
                        />
                      </div>
                      <div className="trips-panel__progress-meta">
                        <span>{meta.phaseLabel} · 约 {meta.estimatedKmDone.toLocaleString()} / {meta.distanceKm.toLocaleString()} km</span>
                        <span>时间估算（非GPS）</span>
                      </div>
                    </div>
                  )}
                  <div className="trips-panel__meta">
                    {meta.sourceLabel}{trip.extra ? ` · ${trip.extra}` : ''}
                  </div>
                </button>
                <div className="trips-panel__card-tools">
                  <button
                    type="button"
                    aria-label={trip.visible ? `隐藏 ${trip.code}` : `显示 ${trip.code}`}
                    onClick={() => onToggleTripVisible(trip.id)}
                  >
                    {trip.visible ? <Eye size={14} /> : <EyeOff size={14} />}
                  </button>
                  <button
                    type="button"
                    className="is-danger"
                    aria-label={`删除 ${trip.code}`}
                    onClick={() => onRemoveTrip(trip.id)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
                {(onAdjustDelay || onMarkDepartedNow) && (meta.phase === 'active' || Math.abs(meta.effectiveDepartAt - now) <= 4 * 3600_000 || meta.delayMinutes !== 0) && (
                  <div className="trips-panel__calibrate" aria-label="晚点与出发校准">
                    <span className="trips-panel__calibrate-label">
                      {meta.delayMinutes !== 0 ? `已校准 ${meta.delayMinutes > 0 ? `+${meta.delayMinutes}` : meta.delayMinutes}m` : '出发校准'}
                    </span>
                    {onAdjustDelay && (
                      <>
                        <button type="button" onClick={() => onAdjustDelay(trip.id, -15)}>-15m</button>
                        <button type="button" onClick={() => onAdjustDelay(trip.id, 15)}>+15m</button>
                      </>
                    )}
                    {onMarkDepartedNow && (
                      <button type="button" onClick={() => onMarkDepartedNow(trip.id)}>
                        {trip.category === 'flight' ? '刚起飞' : '刚发车'}
                      </button>
                    )}
                    {onResetDelay && meta.delayMinutes !== 0 && (
                      <button type="button" onClick={() => onResetDelay(trip.id)}>复原</button>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      <p className="trips-panel__hint">
        可在右上角「图层 → 行程图层」随时长期常驻开启或关闭；支持手机日历同步、系统分享/中转站/任意门导入与 <code>shantu://trip</code> 快捷指令，纯本地离线解析不上传隐私。
      </p>
    </div>
  );
}
