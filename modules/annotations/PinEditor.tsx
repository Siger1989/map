import { MarkerSolarTimeline } from '../sky/MarkerSolarTimeline';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, Camera, Pencil, Share2, Upload, X } from 'lucide-react';
import { SmartTextarea } from '../input/SmartText';
import type { VisiblePhoto } from '../photos/storage';
import { MAX_ATTRIBUTES } from './attributes';
import { AnnotationIcon, MarkerCoordinates } from './AnnotationFields';
import { MARKER_ICONS, markerIcon, type MarkerIconId } from './icons';
import type { Annotation } from './data';
import { ANNOTATION_CHOICES, type AnnotationChoice } from './data';
import type { Coordinate } from '../navigation/types';
import type { AnnotationsState } from './useAnnotations';
import './pinEditor.css';
import { ComparisonEditorPositionButton } from '../mapComparison/ComparisonEditorPosition';
import { AnnotationTypeOptions } from './AnnotationTypeOptions';
import { AnnotationCoordinateInfo } from './AnnotationCoordinateInfo';

const COLORS = ['#f2b45f', '#ef5652', '#5fdf79', '#598fff', '#a379de', '#ffffff'];
const MODEL_CHOICES = Object.keys(ANNOTATION_CHOICES).filter(
  (kind): kind is AnnotationChoice => kind !== 'pin',
);

export type PinEditorState = Pick<
  AnnotationsState,
  'beginEdit' | 'refreshElevation' | 'update' | 'saveEdit' | 'rememberAttributes' |
  'selectionRequest' | 'dirty' | 'resolveSelection' | 'cancelEdit' |
  'edit' | 'reading' | 'error' | 'remove'
>;

export function PinEditor({
  state, item, photos = [], pendingPhoto, onClose, onShare, onCapture, onImport, onPhoto,
  cameraStatus, cameraBusy, cameraRetry, onCameraRetry, onAddModel,
  pinActions, guideTitle, onBackToGuide, autoFocusName,
}: {
  state: PinEditorState;
  item: Annotation;
  photos?: VisiblePhoto[];
  pendingPhoto?: { url: string; name: string; status: string };
  onClose: () => void;
  onShare: (item: Annotation) => void;
  onAdjust?: () => void;
  onCapture?: (item: Annotation) => void;
  onImport?: (item: Annotation) => void;
  onPhoto?: (id: string) => void;
  cameraStatus?: string;
  cameraBusy?: boolean;
  cameraRetry?: boolean;
  onCameraRetry?: () => void;
  pinActions?: ReactNode;
  guideTitle?: string;
  onBackToGuide?: () => void;
  autoFocusName?: boolean;
  onAddModel?: (kind: Exclude<AnnotationChoice, 'pin'>, coordinates: Coordinate) => boolean;
}) {
  const [confirm, setConfirm] = useState<'delete' | null>(null);
  const [picker, setPicker] = useState<'coordinates' | 'icon' | 'color' | null>(null);
  const editor = useRef<HTMLElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const focusedNameFor = useRef<string | null>(null);
  const [addingModel, setAddingModel] = useState(false);
  useEffect(() => {
    state.beginEdit(item.id);
    if (item.groundElevation === null) void state.refreshElevation(item.id, item.coordinates);
  }, [item.id]);
  useEffect(() => {
    if (!autoFocusName || focusedNameFor.current === item.id) return;
    focusedNameFor.current = item.id;
    const input = nameInput.current;
    if (!input) return;
    input.focus({ preventScroll: true });
    input.select?.();
  }, [autoFocusName, item.id]);
  useEffect(() => {
    let frame = 0;
    const keepFocusedFieldVisible = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const viewport = scroll.current;
        const input = document.activeElement;
        if (!viewport || !(input instanceof HTMLElement) || !viewport.contains(input) ||
            !input.matches('input, textarea, select')) return;
        const bounds = viewport.getBoundingClientRect();
        const visual = window.visualViewport;
        const visibleTop = Math.max(bounds.top, visual?.offsetTop ?? 0) + 4;
        const visibleBottom = Math.min(bounds.bottom, (visual?.offsetTop ?? 0) + (visual?.height ?? window.innerHeight)) - 4;
        if (visibleBottom <= visibleTop) return;
        const active = input.getBoundingClientRect();
        if (active.bottom > visibleBottom) viewport.scrollTop += active.bottom - visibleBottom;
        else if (active.top < visibleTop) viewport.scrollTop -= visibleTop - active.top;
      });
    };
    const node = editor.current;
    node?.addEventListener('focusin', keepFocusedFieldVisible);
    window.addEventListener('resize', keepFocusedFieldVisible);
    window.visualViewport?.addEventListener('resize', keepFocusedFieldVisible);
    return () => {
      cancelAnimationFrame(frame);
      node?.removeEventListener('focusin', keepFocusedFieldVisible);
      window.removeEventListener('resize', keepFocusedFieldVisible);
      window.visualViewport?.removeEventListener('resize', keepFocusedFieldVisible);
    };
  }, []);
  useEffect(() => {
    if (scroll.current) scroll.current.scrollTop = 0;
  }, [item.id, picker]);
  const change = (patch: Partial<Annotation>) => {
    const ok = state.update(item.id, patch);
    if (ok && patch.coordinates) void state.refreshElevation(item.id, patch.coordinates);
    return ok;
  };
  const commit = () => {
    if (!state.saveEdit()) return false;
    state.rememberAttributes(item.id);
    // Continue with a fresh base so later direct saves retain conflict protection.
    state.beginEdit(item.id);
    return true;
  };
  const changeAndSave = (patch: Partial<Annotation>, composing = false) => {
    if (!change(patch)) return false;
    // Do not commit an incomplete IME composition: it can replace the focused node.
    return composing ? true : commit();
  };
  const isComposing = (event: { nativeEvent: Event }) =>
    (event.nativeEvent as InputEvent).isComposing === true;
  const save = () => {
    return commit();
  };
  const addModel = (kind: AnnotationChoice) => {
    if (!save()) return;
    if (kind === 'pin' || !onAddModel || !onAddModel(kind, item.coordinates)) return;
    setAddingModel(false);
  };
  useEffect(() => {
    if (!state.selectionRequest) return;
    if (state.dirty && !save()) return;
    setConfirm(null);
    state.resolveSelection(true);
  }, [state.selectionRequest, state.dirty, item.id]);
  const leave = (destination = onClose) => {
    const changed = state.dirty;
    if (changed && !save()) return;
    setConfirm(null);
    if (state.selectionRequest) { state.resolveSelection(true); return; }
    if (!changed) state.cancelEdit();
    destination();
  };
  const saveForPhoto = (action: (saved: Annotation) => void) => {
    if (!save()) return;
    action(item);
    state.beginEdit(item.id);
  };
  const attributes = item.attributes ?? [];
  const inGuide = guideTitle !== undefined;
  const supportsPhotosAndModels = !inGuide || !!onCapture;
  const back = () => {
    if (confirm) setConfirm(null);
    else if (picker) setPicker(null);
    else leave();
  };
  const latestBack = useRef(back);
  latestBack.current = back;
  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing || event.keyCode === 229) return;
      if (document.activeElement && document.activeElement !== document.body && !editor.current?.contains(document.activeElement)) return;
      event.preventDefault();
      latestBack.current();
    };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, []);
  useEffect(() => {
    if (confirm) editor.current?.querySelector<HTMLButtonElement>('.pin-confirm-actions button:last-child')?.focus();
  }, [confirm]);
  return <section ref={editor} className="pin-editor" aria-label="编辑标记" onKeyDown={event => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); back(); }
  }}>
    <header className="pin-editor-header">
      <button aria-label="返回地图" title="返回地图" onClick={() => leave()}><ArrowLeft size={14}/><span>返回</span></button>
      <span className="pin-heading-space" aria-hidden="true"/>
      <ComparisonEditorPositionButton kind="标记"/>
      <button aria-label={item.visible ? '隐藏标记' : '显示标记'} title="切换地图上这个标记的显示，名称和资料保留" onClick={() => changeAndSave({ visible: !item.visible })}>{item.visible ? '隐藏' : '显示'}</button>
      <button className="pin-danger" onClick={() => setConfirm('delete')}>删除</button>
      <button className="pin-save" aria-label="分享" title="分享" onClick={() => { if (save()) onShare(item); }}><Share2 size={15}/><span className="pin-heading-label">分享</span></button>
    </header>
    <div className="pin-editor-scroll" ref={scroll}>
    {inGuide && <button className="pin-guide-back" type="button" aria-label="返回攻略" title={guideTitle} onClick={() => leave(onBackToGuide)}>
      <ArrowLeft size={14} aria-hidden="true"/><span>返回攻略</span><strong>{guideTitle}</strong>
    </button>}
    {picker ? <div className="pin-picker">
      <button className="pin-picker-back" onClick={() => setPicker(null)}>← 返回编辑</button>
      {picker === 'coordinates' && <>
        <MarkerCoordinates item={item} base={state.edit?.base ?? item} change={changeAndSave} reading={state.reading} refresh={() => void state.refreshElevation(item.id, item.coordinates)} />
        <AnnotationCoordinateInfo annotationId={item.id} coordinates={item.coordinates} elevation={item.groundElevation} elevationStatus={state.reading ? '查询中' : undefined} />
      </>}
      {picker === 'icon' ? <div className="pin-icon-grid" aria-label="选择标记图案">{(Object.keys(MARKER_ICONS) as MarkerIconId[]).map(icon => <button key={icon} aria-label={`图案 ${MARKER_ICONS[icon].name}`} aria-pressed={(item.icon ?? 'pin') === icon} onClick={() => { if (changeAndSave({ icon })) setPicker(null); }}><AnnotationIcon item={{ icon }} size={21}/><small>{MARKER_ICONS[icon].name}</small></button>)}</div> : null}
      {picker === 'color' ? <div className="pin-color-grid" aria-label="选择标记颜色">{COLORS.map(color => <button key={color} aria-label={`选择颜色 ${color}`} aria-pressed={item.color.toLowerCase() === color} onClick={() => { if (changeAndSave({ color })) setPicker(null); }}><i style={{ background: color }}/></button>)}<label>自定义颜色<input type="color" aria-label="自定义标记颜色" value={item.color} onChange={event => changeAndSave({ color: event.target.value })}/></label></div> : null}
    </div> : <>
    {pinActions && <div className="pin-quick-actions" role="group" aria-label="标记快捷操作">{pinActions}</div>}
    <div className="pin-editor-main">
      <label className="pin-field"><span>名称</span><input ref={nameInput} aria-label="标记名称" autoComplete="off" maxLength={60} value={item.name} onChange={event => changeAndSave({ name: event.target.value }, isComposing(event))} onCompositionEnd={() => save()} onBlur={() => save()} /></label>
      <label className="pin-field pin-note-field"><span>备注</span><SmartTextarea aria-label="标记备注" rows={4} maxLength={500} value={item.note} placeholder="可填写位置说明" onChange={event => changeAndSave({ note: event.target.value }, isComposing(event))} onCompositionEnd={() => save()} onBlur={() => save()} /></label>
      <div className="pin-coordinate-row">
        <button className="pin-coordinate-value" type="button" aria-label="编辑标记坐标" title="点击编辑 WGS84 坐标" onClick={() => setPicker('coordinates')}><Pencil size={12}/><span>编辑坐标</span><b>{item.coordinates[0].toFixed(6)}, {item.coordinates[1].toFixed(6)}</b></button>
      </div>
      <div className="pin-elevation-row">
        <span>地面海拔</span>
        <output aria-label="标记地面海拔" aria-live="polite">{state.reading ? '读取中…' : item.groundElevation === null ? '暂无数据' : `${Number(item.groundElevation.toFixed(1))} 米`}</output>
        <button disabled={state.reading} aria-label="重新读取标记地面海拔" onClick={() => void state.refreshElevation(item.id, item.coordinates)}>重读</button>
      </div>
      <MarkerSolarTimeline markerId={item.id} markerName={item.name} coordinates={item.coordinates} />
      <div className="pin-style-row">
        <button aria-label="选择标记图案" onClick={() => setPicker('icon')}><span>图案</span><AnnotationIcon item={item} size={18}/><b>{markerIcon(item.icon).name}</b><span>⌄</span></button>
        <button aria-label="选择标记颜色" onClick={() => setPicker('color')}><span>颜色</span><i style={{ background: item.color }}/><b>{COLORS.includes(item.color.toLowerCase()) ? '预设' : '自定'}</b><span>⌄</span></button>
      </div>
      {supportsPhotosAndModels && <div className="pin-photo-actions">
        <div className="pin-photo-row">
          {onCapture && <button disabled={cameraBusy} onClick={() => saveForPhoto(onCapture)}><Camera size={15}/>拍照</button>}
          {onImport && <button disabled={cameraBusy} onClick={() => saveForPhoto(onImport)}><Upload size={15}/>导入照片</button>}

          {onAddModel && <button type="button" className="pin-add-model-trigger" aria-expanded={addingModel} onClick={() => setAddingModel(value => !value)}>＋添加模型</button>}
        </div>
        {(photos.length > 0 || pendingPhoto) && <div className="pin-photo-previews" aria-label="标记照片预览">{pendingPhoto && <div className="pin-photo-pending" role="status"><img src={pendingPhoto.url} alt={pendingPhoto.name}/><small>{pendingPhoto.status}</small></div>}{photos.map(photo => <button key={photo.id} className="pin-photo-thumb" aria-label={`查看照片 ${photo.name}`} disabled={!onPhoto} onClick={() => saveForPhoto(() => onPhoto?.(photo.id))}><img src={photo.url} alt={photo.title || photo.name}/></button>)}</div>}
        {addingModel && onAddModel && <div className="pin-model-options" aria-label="添加模型类型">
          <AnnotationTypeOptions
            kinds={MODEL_CHOICES}
            onAdd={addModel}
          />
        </div>}
      </div>}
    </div>
    <div className="pin-attribute-head"><strong>自定义条目</strong><button disabled={attributes.length >= MAX_ATTRIBUTES} onClick={() => changeAndSave({ attributes: [...attributes, { name: '', value: '' }] })}>＋ 添加条目</button></div>
    <div className="pin-attribute-list" aria-label="自定义条目列表">
      {attributes.map((field, index) => <div className="pin-attribute" key={index}>
        <input aria-label={`条目 ${index + 1} 名称`} placeholder="名称" maxLength={60} value={field.name} onChange={event => changeAndSave({ attributes: attributes.map((value, n) => n === index ? { ...value, name: event.target.value } : value) }, isComposing(event))} onCompositionEnd={() => save()} onBlur={() => save()}/>
        <textarea aria-label={`条目 ${index + 1} 内容`} placeholder="内容" rows={1} maxLength={2000} value={field.value} onChange={event => changeAndSave({ attributes: attributes.map((value, n) => n === index ? { ...value, value: event.target.value } : value) }, isComposing(event))} onCompositionEnd={() => save()} onBlur={() => save()}/>
        <button aria-label={`删除条目 ${index + 1}`} onClick={() => changeAndSave({ attributes: attributes.filter((_, n) => n !== index) })}><X size={14}/></button>
      </div>)}
    </div>
    </>}
    {state.error && <p role="alert" className="pin-status">{state.error}</p>}
    {supportsPhotosAndModels && cameraStatus && <p role="status" className="pin-status">{cameraStatus}{cameraRetry && <button onClick={onCameraRetry}>重试保存</button>}</p>}
    </div>
    {confirm === 'delete' && <div className="pin-confirm" role="alertdialog" aria-modal="true" aria-label="确认删除标记">
      <div className="pin-confirm-card">
      <strong>{`删除“${item.name || '未命名'}”？`}</strong>
      <p>{supportsPhotosAndModels ? '仅删除这个标记，照片原文件保留。' : '从攻略中删除这个标记。'}</p>
      <div className="pin-confirm-actions"><button className="pin-danger" onClick={() => { if (state.remove(item.id)) (onBackToGuide ?? onClose)(); }}>确认删除</button><button onClick={() => setConfirm(null)}>取消</button></div>
      </div>
    </div>}
  </section>;
}
