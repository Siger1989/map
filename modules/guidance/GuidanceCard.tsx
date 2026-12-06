import { Navigation, RefreshCw, LocateFixed, ChevronDown, ChevronUp, ArrowLeft, ArrowUp, CornerUpLeft, CornerUpRight, Undo2, Flag, SlidersHorizontal, X, Map as MapIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { formatDistance, TRAVEL_MODES } from '../navigation/types';
import type { GuidanceState } from './useGuidance';
import { maneuverKind } from './maneuverPresentation';
import { freshFix } from './session';
import { CompassTape } from './CompassTape';
import './guidance.css';

/** Share the rendered height with the adjacent weather rail, including wrapped status text. */
function observeNavigationCard(node: HTMLElement | null) {
  if (!node) return;
  const host = node.closest<HTMLElement>('.observatory.home-map');
  if (!host) return;
  const update = () => host.style.setProperty('--normal-nav-card-height', `${node.getBoundingClientRect().height}px`);
  update();
  const observer = new ResizeObserver(update);
  observer.observe(node);
  return () => { observer.disconnect(); host.style.removeProperty('--normal-nav-card-height'); };
}

function formatDurationBrief(sec?: number | null): string {
  if (sec == null || !Number.isFinite(sec) || sec < 0) return '—';
  if (sec < 60) return '1 分钟';
  if (sec < 3600) return `${Math.round(sec / 60)} 分钟`;
  return `${Math.floor(sec / 3600)}h ${Math.round((sec % 3600) / 60)}m`;
}

function compactNoticeText(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return '';
  if (/^正在获取当前位置/.test(trimmed)) return '定位中…';
  if (/^(?:网络)?估算位置/.test(trimmed) || /等待准确\s*GPS/.test(trimmed)) {
    const acc = trimmed.match(/±\s*\d+(?:\.\d+)?/);
    return acc ? `弱定位 ${acc[0].replace(/\s+/g, '')}m · 待GPS精确` : '弱定位 · 待GPS精确';
  }
  return trimmed;
}

export function GuidanceCard({
  guidance: g,
  onStop,
  onFollow,
  onShow,
  following,
  compact = true,
  onFirstPerson,
  onDisplay,
  telemetry,
  compactTelemetry,
  motionNotice,
  displayPanel,
  onCloseDisplay,
  cameraMode = 'top',
  viewNotice,
  cameraWaiting = false,
  positionAssessment,
  bearing,
  altitudeMetres,
  slopePercent,
  speedKmh,
  remainingDurationSec,
}: {
  guidance: GuidanceState;
  onStop: () => void;
  onFollow: () => void;
  onShow: () => void;
  following: boolean;
  compact?: boolean;
  onFirstPerson?: () => void;
  onDisplay?: () => void;
  telemetry?: ReactNode;
  compactTelemetry?: ReactNode;
  motionNotice?: string;
  displayPanel?: ReactNode;
  onCloseDisplay?: () => void;
  cameraMode?: 'forward' | 'top';
  viewNotice?: string;
  cameraWaiting?: boolean;
  positionAssessment?: { kind: 'uncertain' | 'parallel' | 'away'; message: string };
  bearing?: number;
  altitudeMetres?: number | null;
  slopePercent?: number | null;
  speedKmh?: number | null;
  remainingDurationSec?: number | null;
}) {
  const [expanded, setExpanded] = useState(false);
  const s = g.session;
  if (!s) return null;
  const status = s.departurePending
    ? g.loading
      ? '正在计算当前位置到起点的路线…'
      : g.departureMessage
    : s.departureLength > 0 &&
        s.nextCheckpoint === 0 &&
        !s.quality &&
        !s.offRoute
      ? s.departureReference
        ? '前往路线起点 · 虚线仅作直线参考'
        : '正在前往路线起点'
      : s.arrived
        ? '已到达终点'
        : s.quality ||
          (s.offRoute
            ? g.loading
              ? '正在计算接回路线…'
              : g.rejoin
                ? '沿橙色虚线接回原路线'
                : `已偏离约${formatDistance(s.offset)}`
            : s.offSince !== null
              ? '可能偏离，正在确认…'
              : s.networkSwitched
                ? '已切换相连分叉 · 终点不变'
                : '沿原路线导航');
  const instructionKind = maneuverKind(g.instruction?.text ?? '');
  const instructionCoversRemainingRoute = instructionKind === 'straight' && !!g.instruction &&
    g.remaining > 0 && g.instruction.distance >= g.remaining * 0.8;
  const showCompactInstruction = !g.error && !cameraWaiting && !s.quality && !s.offRoute && !s.arrived && !s.departurePending &&
    !!g.instruction && instructionKind !== 'arrival' && !instructionCoversRemainingRoute;
  const [maneuverDistance, maneuverUnit] = (g.instruction ? formatDistance(g.instruction.distance) : '').split(' ');
  // The departure message explains the live location failure; the session may still
  // contain its initial generic "waiting" quality until the first accepted fix.
  const compactState = s.arrived ? '已到达终点'
    : s.departurePending ? status
      : s.quality || (s.offRoute || s.offSince !== null ? status : '') ||
        (cameraWaiting ? '等待准确定位…' : '');
  const compactPriorityStatus = compactState;
  const positionIsReliable = !s.offRoute && !s.arrived && !s.quality && !s.departurePending && freshFix(s.last);
  const nearbyRouteOffset = positionIsReliable &&
    s.last && Number.isFinite(s.offset) && s.offset > Math.max(12, s.last.accuracy + 5)
    ? `距规划线约${formatDistance(s.offset)} · 尚未确认偏航` : '';
  const sessionPositionAssessment = s.positionAssessment;
  const effectivePositionAssessment = positionAssessment ?? sessionPositionAssessment;
  const positionStatus = nearbyRouteOffset
    ? effectivePositionAssessment?.message || nearbyRouteOffset
    : '';
  const allowDirectionReference = effectivePositionAssessment?.kind !== 'away' &&
    sessionPositionAssessment?.allowReference !== false;
  const forwardNavigation = cameraMode === 'forward' && !s.arrived && !displayPanel;
  const compactContextStatus = compactPriorityStatus
    ? forwardNavigation ? '' : compactPriorityStatus
    : motionNotice || positionStatus || viewNotice || '';
  const compactCard = compact && !expanded && !displayPanel;
  const visibleCompactContextStatus = compactContextStatus
    ? (compactCard ? compactNoticeText(compactContextStatus) : compactContextStatus)
    : '';
  const showCompactTelemetry = !!compactTelemetry && !cameraWaiting && !s.quality && !s.arrived;
  const kind = s.arrived ? 'arrival' : showCompactInstruction ? instructionKind : 'unknown';
  const nextCheckpoint = s.checkpoints[s.nextCheckpoint];
  const nextStop = s.route.stops?.[s.nextCheckpoint + 1];
  const destination = s.route.stops?.at(-1)?.name || '终点';
  const nextCheckpointDistance = nextCheckpoint
    ? formatDistance(Math.max(0, nextCheckpoint.distance - s.progress))
    : formatDistance(g.remaining);
  const routeTargetLabel = nextCheckpoint && nextStop && s.nextCheckpoint < s.route.stops!.length - 2
    ? `途经 ${nextStop.name || `点 ${s.nextCheckpoint + 1}`}`
    : destination;
  const ManeuverIcon = kind === 'left' ? CornerUpLeft
    : kind === 'right' ? CornerUpRight
      : kind === 'uturn' ? Undo2
        : kind === 'arrival' ? Flag
          : kind === 'straight' ? ArrowUp : Navigation;
  const duplicateQualityNotice = Boolean(s.quality && motionNotice && /IP|GPS|定位/.test(motionNotice));
  const travelModeLabel = TRAVEL_MODES.find((m) => m.id === s.route.mode)?.label ?? '步行';
  const viewToggle = onFirstPerson ? (
    cameraMode === 'forward' ? (
      <button
        type="button"
        className="guidance-view-toggle"
        aria-label="切换俯视视角"
        data-camera-target="top"
        title={`切换俯视视角${cameraWaiting ? '；定位就绪后跟随' : ''}`}
        onClick={onFirstPerson}
      >
        <MapIcon size={12} />
        <span>切回俯视</span>
      </button>
    ) : (
      <button
        type="button"
        className="guidance-view-toggle"
        aria-label="切换第一人称视角"
        data-camera-target="forward"
        title={`切换第一人称视角${cameraWaiting ? '；定位就绪后跟随' : ''}`}
        onClick={() => {
          setExpanded(false);
          onFirstPerson();
        }}
      >
        <Navigation size={12} />
        <span>第一人称</span>
      </button>
    )
  ) : null;
  const statusPillText = status || (motionNotice && s.quality ? (s.quality || motionNotice) : '');
  const canPlanFromPosition = g.planningPositionReady ?? !s.quality;
  const showReturnShortcut = compactCard && s.offRoute && !s.arrived &&
    !s.departurePending && canPlanFromPosition && (!!g.rejoin || g.returnToOriginalSupported);
  const showFinishShortcut = compactCard && s.arrived;
  const quickFinishButton = <button type="button" onClick={onStop}>结束导航</button>;
  const quickAccessButton = !s.arrived && (s.offRoute || s.departurePending || s.replanned || !!g.rejoin) && (
    <button
      type="button"
      title={s.departurePending ? '当前位置 → 原路线起点；不会改写原路线' : g.rejoin ? '查看当前位置接回原路线的路径' : '从当前位置接回原路线并保留原路线进度'}
      onClick={s.departurePending ? g.retry : g.rejoin ? onShow : g.returnToOriginal}
      disabled={g.loading || g.replanning || (!s.departurePending && !g.rejoin && (!canPlanFromPosition || !g.returnToOriginalSupported))}
    >
      {s.departurePending ? (
        <><RefreshCw size={14} />{g.loading ? '正在规划去起点…' : '先去路线起点'}</>
      ) : g.rejoin ? '查看接回路径' : g.returnToOriginalSupported ? '接回原路线' : '原路线进度无法映射'}
    </button>
  );
  const finishButton = (
    <button type="button" className="guidance-action-danger" onClick={onStop}>
      <X size={14} />
      <span className="guidance-action-copy">
        <strong>结束导航</strong>
        <small>退出本次导航</small>
      </span>
    </button>
  );
  const accessButton = !s.arrived && (s.offRoute || s.departurePending || s.replanned || !!g.rejoin) && (
    <button
      type="button"
      className="guidance-action-accent"
      title={s.departurePending ? '当前位置 → 原路线起点；不会改写原路线' : g.rejoin ? '查看当前位置接回原路线的路径' : '从当前位置接回原路线并保留原路线进度'}
      onClick={s.departurePending ? g.retry : g.rejoin ? onShow : g.returnToOriginal}
      disabled={g.loading || g.replanning || (!s.departurePending && !g.rejoin && (!canPlanFromPosition || !g.returnToOriginalSupported))}
    >
      {s.departurePending ? (
        <>
          <RefreshCw size={14} />
          <span className="guidance-action-copy">
            <strong>{g.loading ? '规划去起点…' : '前往起点'}</strong>
            <small>先接上原路线</small>
          </span>
        </>
      ) : g.rejoin ? (
        <>
          <Navigation size={14} />
          <span className="guidance-action-copy">
            <strong>查看接回线</strong>
            <small>预览回原路线</small>
          </span>
        </>
      ) : (
        <>
          <Undo2 size={14} />
          <span className="guidance-action-copy">
            <strong>{g.returnToOriginalSupported ? '接回原路线' : '原路线进度无法映射'}</strong>
            <small>{g.returnToOriginalSupported ? '保留原线进度' : '无法映射进度'}</small>
          </span>
        </>
      )}
    </button>
  );
  const cockpitForward = cameraMode === 'forward' && !expanded && !displayPanel && !s.arrived;
  const hasSlope = slopePercent != null && Number.isFinite(slopePercent);
  const col1Label = hasSlope ? '坡度' : '速度';
  const col1Value = hasSlope
    ? `${slopePercent! >= 0 ? '+' : ''}${Math.round(slopePercent!)}%`
    : speedKmh != null && Number.isFinite(speedKmh)
      ? `${Math.round(speedKmh)} km/h`
      : '—';
  const hasAltitude = altitudeMetres != null && Number.isFinite(altitudeMetres);
  const col2Label = hasAltitude ? '海拔' : '剩余';
  const col2Value = hasAltitude ? `${Math.round(altitudeMetres!)}m` : formatDistance(g.remaining);
  const estimatedRemainingSec = remainingDurationSec != null && Number.isFinite(remainingDurationSec)
    ? remainingDurationSec
    : Number.isFinite(s.route.duration) && Number.isFinite(s.route.distance) && s.route.distance > 0
      ? s.route.duration * Math.max(0, g.remaining / s.route.distance)
      : null;
  const col3Label = '预计';
  const col3Value = formatDurationBrief(estimatedRemainingSec);
  return (
    <>
    <section
      ref={observeNavigationCard}
      className="guidance-card glass"
      data-compact={compact && !expanded && !displayPanel}
      data-expanded={compact && expanded && !displayPanel}
      data-forward-navigation={forwardNavigation}
      data-camera-mode={cameraMode}
      data-cockpit={cockpitForward ? 'forward' : undefined}
      data-content={displayPanel ? 'display' : 'navigation'}
      aria-label="路线导航"
      data-status={
        s.arrived
          ? 'arrived'
          : s.quality || cameraWaiting
            ? 'waiting'
            : s.offRoute
              ? 'off-route'
              : 'on-route'
      }
    >
      {cockpitForward ? (
        <>
          <div className="guidance-cockpit-top">
            <div className="guidance-cockpit-headline">
              {s.offRoute ? (
                <>偏离约 <em>{formatDistance(s.offset)}</em> · 沿橙线接回</>
              ) : showCompactInstruction && g.instruction ? (
                <>前方 <em>{maneuverDistance}{maneuverUnit}</em> · {g.instruction.text} · 距<em>{routeTargetLabel}</em> <em>{formatDistance(g.remaining)}</em></>
              ) : (
                <>距<em>{routeTargetLabel}</em> <em>{formatDistance(g.remaining)}</em>{(s.quality || cameraWaiting) ? ' · 等待GPS' : ''}</>
              )}
            </div>
            <button
              type="button"
              className="guidance-expand"
              aria-label="展开导航详情"
              title="展开导航详情"
              aria-expanded={false}
              onClick={() => setExpanded(true)}
            >
              <ChevronDown size={15} />
            </button>
          </div>
          <CompassTape bearing={bearing ?? 0} />
        </>
      ) : (
        <>
          {!displayPanel && !s.arrived && (
            <CompassTape bearing={bearing ?? 0} compact={compactCard} />
          )}
          <header>
            <div className="guidance-heading-row">
              {displayPanel || s.arrived ? <strong>
                <Navigation size={17} />
                {displayPanel ? '路线显示' : s.arrived
                  ? '导航完成'
                  : `导航中 · ${travelModeLabel}`}
              </strong> : <button className="guidance-resume guidance-follow-status" type="button" aria-label={following ? '当前位置' : '恢复跟随'} title={following ? '回到当前位置并继续跟随' : '恢复定位跟随'} aria-pressed={following} onClick={onFollow}>
                <LocateFixed size={13} />
                <span className="guidance-follow-label">{following ? travelModeLabel : '回位'}</span>
              </button>}
              <div className="guidance-header-actions">
                {showFinishShortcut && <span className="guidance-quick-action">{quickFinishButton}</span>}
                {showReturnShortcut && <span className="guidance-quick-action">{quickAccessButton}</span>}
                {!displayPanel && !s.arrived && viewToggle}
                {!displayPanel && !showFinishShortcut && (
                  <button type="button" className="guidance-header-stop" aria-label="结束导航" title="结束导航" onClick={onStop}>
                    <X size={13} />
                    <span>结束</span>
                  </button>
                )}
                {displayPanel ? <button aria-label="返回导航详情" title="返回导航详情" onClick={onCloseDisplay}><ArrowLeft size={18} /></button> : compact && <button className="guidance-expand" aria-label={expanded ? '收起导航详情' : '展开导航详情'} title={expanded ? '收起导航详情' : '展开导航详情'} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}</button>}
              </div>
            </div>
            {compact && !expanded && !displayPanel && forwardNavigation && <div className="guidance-compact-primary" data-maneuver={kind}>
              {showCompactInstruction && kind !== 'unknown' && <span className="guidance-maneuver-icon" aria-hidden="true"><ManeuverIcon size={28} strokeWidth={2.4} /></span>}
              <div className="guidance-maneuver-copy">
                {showCompactInstruction ? <>
                  <span className="guidance-maneuver-distance">{maneuverDistance}<small> {maneuverUnit}</small></span>
                  <span className="guidance-maneuver-text" title={g.instruction!.text}>{g.instruction!.text}</span>
                </> : g.error ? <button className="guidance-error-open" type="button" onClick={() => setExpanded(true)}>接入路线失败 · 查看详情</button> : compactState
                  ? <span className="guidance-compact-state" role="status" title={compactState || status}>{compactState || status}</span>
                  : <>
                    <span className="guidance-maneuver-distance guidance-target-distance">{nextCheckpointDistance}</span>
                    <span className="guidance-maneuver-text" title={`沿路线前往${routeTargetLabel}`}>沿路线前往{routeTargetLabel}</span>
                  </>}
                {showCompactInstruction && <span className="guidance-remaining-line">全程剩余 {formatDistance(g.remaining)}</span>}
              </div>
            </div>}
            {compact && !expanded && !displayPanel && (showCompactTelemetry || visibleCompactContextStatus || (g.error && !forwardNavigation)) && <div className="guidance-compact-context">
              {showCompactTelemetry && <div className="guidance-compact-telemetry">{compactTelemetry}</div>}
              {g.error && !forwardNavigation ? <button className="guidance-error-open" type="button" onClick={() => setExpanded(true)}>接入路线失败 · 查看详情</button>
                : visibleCompactContextStatus && <span className="guidance-inline-status" role="status" title={compactContextStatus} data-priority={!!compactPriorityStatus} data-position-assessment={effectivePositionAssessment?.kind}>{visibleCompactContextStatus}</span>}
            </div>}
            {motionNotice && !duplicateQualityNotice && !displayPanel && expanded && <span className="guidance-inline-status" role="status" data-position-assessment={effectivePositionAssessment?.kind}>{motionNotice}</span>}
            {positionStatus && !motionNotice && !displayPanel && expanded && <span className="guidance-inline-status" role="status" data-position-assessment={effectivePositionAssessment?.kind}>{positionStatus}</span>}
            {positionStatus && allowDirectionReference && !displayPanel && expanded && <span className="guidance-inline-status" role="note">黄色仅作接回方向参考</span>}
            {viewNotice && !positionStatus && !motionNotice && !displayPanel && expanded && <span className="guidance-inline-status" role="status">{viewNotice}</span>}
          </header>
        </>
      )}
      {displayPanel ? <div className="guidance-display-content">{displayPanel}</div> : <>
      {(!compact || expanded) && telemetry}
      <div className="guidance-content">
        {statusPillText && (
          <p className="guidance-status guidance-status-pill" data-priority="true" role="status">
            {statusPillText}
          </p>
        )}
        {!s.quality &&
          !s.arrived &&
          (!s.offRoute || g.rejoin) &&
          g.instruction && (
            <p className="guidance-instruction">
              前方 {formatDistance(g.instruction.distance)} ·{' '}
              {g.instruction.text}
            </p>
          )}
        <dl className="guidance-metrics-strip">
          <div>
            <dt>已走约</dt>
            <dd data-testid="guidance-travelled">
              {formatDistance(s.travelled)}
            </dd>
          </div>
          <div>
            <dt>
              {s.departurePending
                ? '主体里程'
                : s.offRoute && !g.rejoin
                  ? '原路线剩余'
                  : '剩余约'}
            </dt>
            <dd data-testid="guidance-remaining">
              {formatDistance(g.remaining)}
            </dd>
          </div>
        </dl>
        {s.nextCheckpoint < s.checkpoints.length && (
          <p className="guidance-note">
            下一途经点 {s.nextCheckpoint + 1} / {s.checkpoints.length}
          </p>
        )}
        {(s.offRoute || s.departurePending) && !g.online && (
          <p className="guidance-error" role="status">
            网络已断开，将尝试已下载的离线路网；覆盖不足或模式不支持时会显示实际错误。
          </p>
        )}
        {g.error && <p className="guidance-error" role="alert">{g.error}</p>}
        <div className="guidance-actions">
          {!s.arrived && !g.rejoin && (
            <button
              type="button"
              onClick={() => void g.replan()}
              disabled={g.replanning}
              title="从当前位置重新规划，保留未到途经点和原终点，不改写原路线"
            >
              <RefreshCw size={14} />
              <span className="guidance-action-copy">
                <strong>{g.replanning ? '重算中…' : '重算路线'}</strong>
                <small>改从当前地出发</small>
              </span>
            </button>
          )}
          {onDisplay && (
            <button
              type="button"
              aria-label="导航路线显示设置"
              onClick={() => { setExpanded(true); onDisplay(); }}
            >
              <SlidersHorizontal size={14} />
              <span className="guidance-action-copy">
                <strong>线路样式</strong>
                <small>颜色 · 粗细 · 坡度</small>
              </span>
            </button>
          )}
          {!showReturnShortcut && accessButton}
          {displayPanel && !showFinishShortcut && finishButton}
        </div>
        {s.gap && (
          <p className="guidance-note">定位中断或精度不足期间未累加距离。</p>
        )}
      </div>
      </>}
    </section>
    {cockpitForward && (
      <>
        <div className="guidance-cockpit-waypoint" aria-hidden="true">
          <span>{routeTargetLabel}</span>
          <em>{formatDistance(g.remaining)}</em>
        </div>
        <div className="guidance-cockpit-dock">
          <div className="guidance-cockpit-telemetry" role="region" aria-label="实时导航数据">
            <div>
              <small>{col1Label}</small>
              <strong>{col1Value}</strong>
            </div>
            <div>
              <small>{col2Label}</small>
              <strong>{col2Value}</strong>
            </div>
            <div>
              <small>{col3Label}</small>
              <strong>{col3Value}</strong>
            </div>
          </div>
          <div className="guidance-cockpit-actions">
            {onFirstPerson && (
              <button
                type="button"
                className="guidance-cockpit-view"
                aria-label="切换俯视视角"
                data-camera-target="top"
                title={`切换俯视视角${cameraWaiting ? '；定位就绪后跟随' : ''}`}
                onClick={onFirstPerson}
              >
                <MapIcon size={14} />
                <span>切回俯视</span>
              </button>
            )}
            <button type="button" className="guidance-cockpit-stop" onClick={onStop}>结束</button>
          </div>
        </div>
      </>
    )}
    </>
  );
}
