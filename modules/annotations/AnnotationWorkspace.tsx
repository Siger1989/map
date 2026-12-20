import { MarkerSolarTimeline } from '../sky/MarkerSolarTimeline';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ComparisonEditorPositionButton } from '../mapComparison/ComparisonEditorPosition';
import {
  Camera,
  ChevronLeft,
  Clipboard,
  Copy,
  FileText,
  Navigation,
  Pencil,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import type { VisiblePhoto } from '../photos/storage';
import { MarkerPhotos } from './MarkerPhotos';
import { PinEditor } from './PinEditor';
import type { Annotation } from './data';
import { dimensionLabel, volume } from './data';
import type { AnnotationChoice } from './data';
import type { Coordinate } from '../navigation/types';
import type { AnnotationsState } from './useAnnotations';
import { AnnotationLocation } from './AnnotationLocation';
import {
  readRegions,
  REGION_STORAGE,
  coordinateKey,
} from '../collections/regions';
import {
  AnnotationIcon,
  MarkerBasic,
  MarkerCoordinates,
  MarkerData,
} from './AnnotationFields';
import './markerWorkspace.css';
import { annotationSharePlace } from './share';
import { placeShareData } from '../placeShare/data';
import { writeClipboard } from '../platform/macNative';

export type MarkerTab = 'basic' | 'position' | 'data';
export function AnnotationWorkspace({
  state,
  shownItem,
  tab,
  onTab,
  onClose,
  onNavigate,
  onShare,
  dragging,
  terrainStatus,
  photos = [],
  pendingPhoto,
  onCapture,
  onImport,
  onAdjust,
  onPhoto,
  cameraStatus,
  cameraBusy,
  cameraRetry,
  onCameraRetry,
  onAddModel,
  pinActions,
  autoFocusName,
  guideTitle,
  onBackToGuide,
}: {
  state: AnnotationsState;
  shownItem: Annotation;
  tab: MarkerTab;
  onTab: (tab: MarkerTab) => void;
  onClose: () => void;
  onNavigate: (item: Annotation) => void;
  onShare: (item: Annotation) => void;
  dragging: boolean;
  terrainStatus?: string;
  photos?: VisiblePhoto[];
  pendingPhoto?: { url: string; name: string; status: string };
  onCapture: (item: Annotation) => void;
  onImport: (item: Annotation) => void;
  onAdjust: () => void;
  onPhoto: (id: string) => void;
  cameraStatus?: string;
  cameraBusy?: boolean;
  cameraRetry?: boolean;
  onCameraRetry?: () => void;
  pinActions?: ReactNode;
  autoFocusName?: boolean;
  guideTitle?: string;
  onBackToGuide?: () => void;
  onAddModel?: (kind: Exclude<AnnotationChoice, 'pin'>, coordinates: Coordinate) => boolean;
}) {
  const [copyInfoStatus, setCopyInfoStatus] = useState('');
  const [copyInfoText, setCopyInfoText] = useState('');
  const [view, setView] = useState<'summary' | 'details'>('summary');
  const [confirm, setConfirm] = useState<'delete' | null>(null);
  const root = useRef<HTMLElement>(null);
  const editing = !!state.edit;
  const item = shownItem;
  const copyInfo = async () => {
    const text = placeShareData(annotationSharePlace(item)).text;
    try { await writeClipboard(text); setCopyInfoText(''); setCopyInfoStatus('完整标记信息已复制'); }
    catch { setCopyInfoText(text); setCopyInfoStatus('请长按下方信息复制'); }
  };
  const base = state.edit?.base ?? item;
  const back = () => {
    if (confirm === 'delete') {
      setConfirm(null);
      return;
    }
    if (state.selectionRequest) {
      const changed = state.dirty;
      if (changed && !state.saveEdit()) return;
      if (changed) state.rememberAttributes(item.id);
      setView('summary');
      state.resolveSelection(true);
      return;
    }
    if (editing) {
      const changed = state.dirty;
      if (changed) {
        if (!state.saveEdit()) return;
        state.rememberAttributes(item.id);
      } else state.cancelEdit();
      setView('summary');
    } else if (view === 'details') setView('summary');
    else onClose();
  };
  const latestBack = useRef(back);
  latestBack.current = back;
  useEffect(() => {
    const dialog = root.current?.querySelector<HTMLElement>('.marker-confirm');
    if (dialog) dialog.querySelector<HTMLButtonElement>('button')?.focus();
  }, [confirm, state.selectionRequest]);
  useEffect(() => {
    let frame = 0;
    const keepInputVisible = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const input = document.activeElement;
        if (
          input instanceof HTMLElement &&
          root.current?.contains(input) &&
          input.matches('input, textarea, select')
        )
          input.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      });
    };
    window.addEventListener('resize', keepInputVisible);
    window.visualViewport?.addEventListener('resize', keepInputVisible);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', keepInputVisible);
      window.visualViewport?.removeEventListener('resize', keepInputVisible);
    };
  }, []);
  useEffect(() => {
    if (item.kind === 'pin') return;
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || dragging) return;
      event.preventDefault();
      event.stopPropagation();
      latestBack.current();
    };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [dragging, item.kind]);
  useEffect(() => {
    if (!state.dirty) return;
    const leave = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', leave);
    return () => window.removeEventListener('beforeunload', leave);
  }, [state.dirty]);
  useEffect(() => {
    if (item.kind === 'pin' || !state.selectionRequest) return;
    const changed = state.dirty;
    if (changed && !state.saveEdit()) return;
    if (changed) state.rememberAttributes(item.id);
    setConfirm(null);
    setView('summary');
    state.resolveSelection(true);
  }, [item.id, item.kind, state.selectionRequest, state.dirty]);
  const startEdit = (precise = false) => {
    state.beginEdit(item.id);
    onTab(precise ? 'position' : 'basic');
  };
  const change = (patch: Partial<Annotation>) => {
    const ok = state.update(item.id, patch);
    if (ok && patch.coordinates)
      void state.refreshElevation(item.id, patch.coordinates);
    return ok;
  };
  let place = '地点标记';
  try {
    const region = readRegions(localStorage.getItem(REGION_STORAGE))[
      `annotation:${item.id}`
    ];
    if (region?.coordinateKey === coordinateKey(item.coordinates))
      place =
        [region.city, region.township || region.district]
          .filter(Boolean)
          .join(' · ') ||
        region.province ||
        place;
    else
      place = `${item.coordinates[1].toFixed(4)}°, ${item.coordinates[0].toFixed(4)}°`;
  } catch {
    /* Exact coordinates remain in details if region cache is unavailable. */
  }
  if (item.kind === 'pin') return <PinEditor state={state} item={item} photos={photos} pendingPhoto={pendingPhoto} onClose={onClose} onShare={onShare} onAdjust={onAdjust} onCapture={onCapture} onImport={onImport} onPhoto={onPhoto} cameraStatus={cameraStatus} cameraBusy={cameraBusy} cameraRetry={cameraRetry} onCameraRetry={onCameraRetry} onAddModel={onAddModel} pinActions={pinActions} autoFocusName={autoFocusName} guideTitle={guideTitle} onBackToGuide={onBackToGuide}/>;
  return (
    <section
      ref={root}
      className="marker-workspace"
      aria-label={
        editing ? '编辑标记' : view === 'details' ? '标记详情' : '标记摘要'
      }
      data-view={editing ? tab : view}
      data-dragging={dragging}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          back();
        }
        if (e.key === 'Tab' && confirm === 'delete') {
          const buttons = root.current?.querySelectorAll<HTMLButtonElement>(
            '.marker-confirm button',
          );
          if (!buttons?.length) return;
          const first = buttons[0],
            last = buttons[buttons.length - 1];
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
      }}
    >
      {editing ? (
        <header className="marker-editor-bar">
          <button aria-label="返回标记摘要" onClick={back}>
            <ChevronLeft size={20} />
          </button>
          <nav aria-label="标记编辑分组">
            {(
              [
                ['basic', '基本'],
                ['position', '位置'],
                ['data', '资料'],
              ] as const
            ).map(([id, name]) => (
              <button
                key={id}
                aria-pressed={tab === id}
                onClick={() => onTab(id)}
              >
                {name}
              </button>
            ))}
          </nav>
          <ComparisonEditorPositionButton kind="标记"/>
          <button
            className="marker-delete"
            aria-label="删除标记"
            onClick={() => setConfirm('delete')}
          >
            <Trash2 size={16} />
          </button>
          <button
            className="marker-save"
            onClick={() => {
              if (state.saveEdit()) {
                state.rememberAttributes(item.id);
                setView('summary');
              }
            }}
          >
            保存
          </button>
        </header>
      ) : view === 'summary' ? (
        <>
          <header className="marker-summary-title">
            <AnnotationIcon item={item} />
            <strong title={item.name}>{item.name || '未命名'}</strong>
            <button
              className="marker-delete"
              aria-label="删除标记"
              onClick={() => setConfirm('delete')}
            >
              <Trash2 size={16} />
              删除
            </button>
            <button className="ui-panel-close" aria-label="关闭标记" onClick={onClose}><X size={18} /></button>
          </header>
          <div className="marker-summary-place">
            <span title={place}>{place}</span>
            <span>
              {item.groundElevation === null
                ? '海拔 —'
                : `海拔 ${Number(item.groundElevation.toFixed(1))} m`}
            </span>
          </div>
          <div className="marker-summary-actions">
            <button type="button" aria-label="复制信息" onClick={() => void copyInfo()}><Copy size={16}/>复制信息</button>
            <button className="marker-primary" onClick={() => onNavigate(item)}>
              <Navigation size={17} />
              导航
            </button>
            <button onClick={() => startEdit()}>
              <Pencil size={17} />
              编辑
            </button>
            <button disabled={cameraBusy} onClick={() => onCapture(item)}>
              <Camera size={17} />
              拍照
            </button>
            <button onClick={() => setView('details')}>
              <FileText size={17} />
              详情
            </button>
          </div>
        </>
      ) : (
        <header className="marker-details-bar">
          <button aria-label="返回标记摘要" onClick={back}>
            <ChevronLeft size={20} />
          </button>
          <strong>标记详情</strong>
          <button
            className="marker-delete"
            aria-label="删除标记"
            onClick={() => setConfirm('delete')}
          >
            <Trash2 size={16} />
          </button>
          <button aria-label="分享标记" onClick={() => onShare(item)}>
            <Share2 size={18} />
          </button>
        </header>
      )}
      {copyInfoStatus && <p role="status" className="marker-error">{copyInfoStatus}</p>}
      {copyInfoText && <textarea readOnly aria-label="待复制的标记信息" value={copyInfoText} onFocus={event => event.currentTarget.select()} />}
      {state.error && (
        <p className="marker-error" role="status">
          {state.error}
        </p>
      )}
      {cameraStatus && (
        <p className="marker-camera-status" role="status">
          {cameraStatus}
          {cameraRetry && <button onClick={onCameraRetry}>重试保存</button>}
        </p>
      )}
      {!editing && view === 'summary' && (photos.length > 0 || pendingPhoto) && (
        <div className="marker-summary-photos">
          <MarkerPhotos photos={photos} pendingPhoto={pendingPhoto} onOpen={onPhoto} />
        </div>
      )}
      {editing && (
        <div className="marker-scroll" key={tab}>
          {tab === 'basic' && (
            <MarkerBasic
              item={item}
              base={base}
              change={change}
              terrainStatus={terrainStatus}
            />
          )}
          {tab === 'position' &&
            (item.trackAnchor || item.sectionAnchor ? (
              <p>
                {item.sectionAnchor
                  ? '已绑定剖面，请在剖面编辑中沿线移动。'
                  : '已绑定行程，不能单独移动。'}
                <br />
                经度 {item.coordinates[0].toFixed(6)} · 纬度{' '}
                {item.coordinates[1].toFixed(6)}
              </p>
            ) : (
              <>
              <button onClick={onAdjust}>到地图上调整位置与 3D 形状</button>
              <MarkerCoordinates
                item={item}
                base={base}
                change={change}
                reading={state.reading}
                refresh={() =>
                  void state.refreshElevation(item.id, item.coordinates)
                }
              />
              </>
            ))}
          {tab === 'data' && <MarkerData item={item} change={change} />}
          {tab === 'position' && <MarkerSolarTimeline markerId={item.id} markerName={item.name} coordinates={item.coordinates} />}
        </div>
      )}
      {!editing && view === 'details' && (
        <div className="marker-scroll marker-details">
          <h3>{item.name || '未命名'}</h3>
          <AnnotationLocation item={item} onEdit={() => startEdit(true)} />
          <MarkerSolarTimeline markerId={item.id} markerName={item.name} coordinates={item.coordinates} />
          <p>{dimensionLabel(item)} · 体积约 {volume(item)?.toFixed(2)} m³</p>
          {(item.attributes ?? []).length > 0 && (
            <dl>
              {item.attributes!.map((f, i) => (
                <div key={i}>
                  <dt>{f.name || '未命名属性'}</dt>
                  <dd>{f.value || '—'}</dd>
                </div>
              ))}
            </dl>
          )}
          {item.note && <p className="marker-detail-note">{item.note}</p>}
          <MarkerPhotos photos={photos} pendingPhoto={pendingPhoto} onOpen={onPhoto} />
          {item.trackAnchor && (
            <small>
              已关联行程 · 距起点{' '}
              {(item.trackAnchor.distance / 1000).toFixed(2)} 公里
            </small>
          )}
          {item.sectionAnchor && (
            <small>
              已关联剖面 · 距 A {item.sectionAnchor.distance.toFixed(1)} m
            </small>
          )}
          <button
            onClick={() => {
              state.duplicate(item.id);
            }}
          >
            <Clipboard size={16} />
            复制为新标记
          </button>
        </div>
      )}
      {confirm === 'delete' && (
        <div
          className="marker-confirm"
          role="alertdialog"
          aria-modal="true"
          aria-label="确认删除标记"
        >
          <strong>{`删除“${item.name || '未命名'}”？`}</strong>
          <p>删除此标记及地图上的照片展示；关联路线与照片原文件保留。</p>
          {state.error && (
            <p className="marker-error" role="alert">
              {state.error}
            </p>
          )}
          <div>
            <button
              className="marker-delete"
              onClick={() => {
                if (state.remove(item.id)) onClose();
              }}
            >
              删除
            </button>
            <button onClick={() => setConfirm(null)}>取消</button>
          </div>
        </div>
      )}
    </section>
  );
}
