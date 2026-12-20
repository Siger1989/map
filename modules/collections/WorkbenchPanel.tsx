import { SmartInput } from '../input/SmartText';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  Bookmark,
  ScanLine,
  Box,
  ChevronDown,
  ChevronRight,
  Folder,
  FolderPlus,
  MapPin,
  MoreHorizontal,
  Route,
  Trash2,
  X,
} from 'lucide-react';
import { folderTheme } from './folderTheme';
import { deliverFile } from '../files/delivery';
import { writeClipboard } from '../platform/macNative';
import { annotationSpreadsheet } from '../annotations/spreadsheet';
import { spreadsheetRegions } from '../annotations/spreadsheetRegions';
import { XLSX_MIME } from '../files/spreadsheet';
import { useFolderVisibilitySwipe, useSwipeSelection } from './useSwipeSelection';
import { useWorkbenchLongPress } from './useWorkbenchLongPress';
import {
  WorkbenchSort,
  WORKBENCH_SORTS,
  workbenchDistance,
  sortWorkbenchItems,
  type WorkbenchSortOrder,
} from './WorkbenchSort';
import { workbenchShareIds } from './workbenchShareData';
import { WorkbenchAction, type WorkbenchActionType } from './WorkbenchAction';
import {
  dropWorkbenchItems,
  dissolveWorkbenchFolder,
  flattenWorkbench,
  moveWorkbenchItems,
  workbenchDetails,
  workbenchLeaves,
  workbenchRegionTree,
  removeWorkbenchItems,
  setWorkbenchVisibility,
  updateWorkbenchItem,
  type WorkbenchItem,
} from './workbenchTree';
import './workbench.css';
import './workbenchLayout.css';
import { useWorkbenchData } from './useWorkbenchData';
import { catalogEntries } from './catalog';
import { collectionSpreadsheet, collectionTransfer } from './export';
import { selectedWorkbenchKeys } from './workbenchShareData';
import { GuideShelf } from '../aiTrip/GuideShelf';
import { CollectionTabs } from './CollectionTabs';
import { matchesCollectionTab } from './tabOrder';
import './workbenchCache.css';
import { CachePackageList } from './CachePackageList';
import type { TripPackage } from '../outdoor/offline';

type Props = {
  guideShelf?: Omit<import('react').ComponentProps<typeof GuideShelf>, 'query'> & {error:string; onScan?:()=>void};
  initialFolderName?: string;
  onImport?: () => void;
  onTerrainModels?: () => void;
  center: [number, number];
  onClose: () => void;
  onLocate: (key: string) => void;
  onRecenter: (key: string) => void;
  onOpen: (key: string) => void;
  onNavigate: (key: string) => void;
  onManage: (keys?: string[]) => void;
  onCacheRoute: (key: string) => void;
  onCacheRoutes: (keys: string[]) => void;
  onCacheFolder: () => void;
  cacheCount: number;
  cachePackages?: readonly TripPackage[];
  onCachePackage?: (id: string) => void;
};
export function WorkbenchPanel(props: Props) {
  const store = useWorkbenchData();
  const items = useMemo(() => store.items, [store.data]);
  const allItems = useMemo(() => new Map(flattenWorkbench(items).map((item) => [item.id, item])), [items]);
  const [expanded, setExpanded] = useState(new Set<string>(['unfiled']));
  const initialFolderOpened = useRef(false);
  const panelRoot = useRef<HTMLElement>(null);
  useEffect(() => {
    if (initialFolderOpened.current || !props.initialFolderName) return;
    const folder = items.find(item => item.kind === 'folder' && item.name === props.initialFolderName);
    if (folder) {
      setExpanded(old => new Set([...old, folder.id]));
      initialFolderOpened.current = true;
      window.requestAnimationFrame(() => panelRoot.current?.querySelector<HTMLElement>(
        `[data-workbench-drop="${CSS.escape(folder.id)}"]`,
      )?.scrollIntoView({ block: 'nearest' }));
    }
  }, [items, props.initialFolderName]);
  const [query, setQuery] = useState(''),
    [type, setType] = useState(props.guideShelf?.initial?'guide':'all'),
    [regionMode, setRegionMode] = useState(false);
  const [sort, setSort] = useState<WorkbenchSortOrder>('manual'),
    [sortCenter, setSortCenter] = useState<[number, number]>(props.center);
  const center = useRef<[number, number]>(props.center);
  const [batch, setBatch] = useState(false),
    [checked, setChecked] = useState(new Set<string>()),
    [active, setActive] = useState('');
  const guideMode=type==='guide';
  useEffect(()=>{
    if(!props.guideShelf?.initial)return;
    setType('guide');setRegionMode(false);setQuery('');
    setBatch(false);setChecked(new Set());setActive('');
  },[props.guideShelf?.initial]);
  const [selectionFlash, setSelectionFlash] = useState('');
  const selectionFlashFrame = useRef<number | null>(null);
  const selectionFlashTimer = useRef<number | null>(null);
  const cancelSelectionFlash = () => {
    if (selectionFlashFrame.current !== null) {
      window.cancelAnimationFrame(selectionFlashFrame.current);
      selectionFlashFrame.current = null;
    }
    if (selectionFlashTimer.current !== null) {
      window.clearTimeout(selectionFlashTimer.current);
      selectionFlashTimer.current = null;
    }
    setSelectionFlash('');
  };
  const flashSelection = (key: string) => {
    cancelSelectionFlash();
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    selectionFlashFrame.current = window.requestAnimationFrame(() => {
      selectionFlashFrame.current = null;
      setSelectionFlash(key);
      selectionFlashTimer.current = window.setTimeout(() => {
        selectionFlashTimer.current = null;
        setSelectionFlash('');
      }, 760);
    });
  };
  useEffect(() => () => {
    if (selectionFlashFrame.current !== null)
      window.cancelAnimationFrame(selectionFlashFrame.current);
    if (selectionFlashTimer.current !== null)
      window.clearTimeout(selectionFlashTimer.current);
  }, []);
  const [action, setAction] = useState<WorkbenchActionType | null>(null),
    [listError, setListError] = useState(''),
    [actionMessage, setActionMessage] = useState(''),
    [busy, setBusy] = useState(false);
  const visibleAction = useMemo(
    () =>
      action?.type === 'share' && batch
        ? { ...action, ids: workbenchShareIds(action.ids, [...checked]) }
        : action,
    [action, batch, checked],
  );
  center.current = props.center;
  const filtered = type !== 'all' || !!query.trim();
  const view = useMemo(() => {
    const source = regionMode ? workbenchRegionTree(items) : items;
    const match = (i: WorkbenchItem) =>
      `${i.name} ${workbenchDetails(i)}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()) &&
      matchesCollectionTab(i, type);
    const filter = (list: WorkbenchItem[]): WorkbenchItem[] =>
      list.flatMap((i) => {
        if (i.kind !== 'folder') return match(i) ? [i] : [];
        const children = filter(i.children ?? []);
        return children.length || !filtered ? [{ ...i, children }] : [];
      });
    return filter(source);
  }, [items, regionMode, type, query, filtered]);
  const nodes = useMemo(() => {
    const result = new Map<string, WorkbenchItem>();
    const visit = (list: WorkbenchItem[], parent = '') =>
      list.forEach((i) => {
        const key = parent ? `${parent}/${i.id}` : i.id;
        result.set(key, i);
        visit(i.children ?? [], key);
      });
    visit(view);
    return result;
  }, [view]);
  const preview = nodes.get(active) ?? null;
  const currentKeys = batch
    ? [...checked]
    : preview
      ? preview.kind === 'folder' && (regionMode || preview.id === 'unfiled')
        ? workbenchLeaves(preview.children ?? []).map((i) => i.id)
        : [preview.id]
      : [];
  const showAction = (next: WorkbenchActionType) => {
    setActionMessage('');
    if (next.type === 'share') {
      const ids = workbenchShareIds(next.ids, batch ? [...checked] : undefined);
      if (!ids.length) {
        setActionMessage('请先勾选要分享的收藏。');
        return;
      }
      setAction({ ...next, ids });
    } else setAction(next);
  };
  const commit = (next: WorkbenchItem[]) => {
    const ok = store.commit(next);
    if (ok) {
      setListError('');
      setActionMessage('');
    }
    return ok;
  };
  const toggle = (ids: string[]) =>
    setChecked((old) => {
      const next = new Set(old),
        remove = ids.every((id) => old.has(id));
      ids.forEach((id) => (remove ? next.delete(id) : next.add(id)));
      return next;
    });
  const selectionGesture = useRef<{ before: Set<string> } | null>(null);
  const swipe = useSwipeSelection((keys, selected) => {
    if (!batch) return;
    const ids = keys.flatMap((key) => {
      const item = nodes.get(key);
      return !item ? [] : item.kind === 'folder'
        ? workbenchLeaves(item.children ?? []).map((i) => i.id)
        : [item.id];
    });
    if (!ids.length) return;
    setChecked((old) => {
      const next = new Set(old);
      for (const id of ids) selected ? next.add(id) : next.delete(id);
      return next;
    });
  }, { onEnd: (completed) => {
    const gesture = selectionGesture.current;
    selectionGesture.current = null;
    if (!gesture) return;
    if (!completed) setChecked(gesture.before);
  } });
  const hold = useWorkbenchLongPress(swipe.list, (ids, target) => {
    try {
      if (
        commit(
          dropWorkbenchItems(items, new Set(ids), target.id, target.position),
        )
      )
        setSort('manual');
    } catch (e) {
      setListError(e instanceof Error ? e.message : '移动失败，请重试');
    }
  });
  const startBatch = (ids: string[]) => {
    if (!ids.length) return;
    cancelSelectionFlash();
    swipe.cancel();
    setChecked(new Set(ids));
    setBatch(true);
    setAction(null);
  };
  const selectedTransfer = (ids: string[]) => {
    const keys = new Set(selectedWorkbenchKeys(items, ids));
    if (!store.data || !keys.size) throw new Error('请先选择要分享的收藏');
    return collectionTransfer(
      catalogEntries(
        store.data.favorites,
        store.data.tracks,
        store.data.annotations,
        store.data.sections ?? [],
        store.data.areas ?? [],
        store.data.measurements ?? [],
      ).filter((e) => keys.has(e.key)),
      store.data.regions ?? {},
      localStorage,
    );
  };
  const share = async (ids: string[], send: boolean) => {
    setBusy(true);
    setActionMessage('');
    try {
      const file = new File(
        [JSON.stringify(selectedTransfer(ids), null, 2)],
        `Shantu-collection-${Date.now()}.json`,
        { type: 'application/json' },
      );
      const fallback =
        send &&
        !window.GuanyunNative &&
        !navigator.canShare?.({ files: [file] });
      const result = await deliverFile(file, send && !fallback);
      setActionMessage(
        fallback
          ? '当前浏览器不支持系统分享，已请求保存文件；也可复制 JSON 内容。'
          : !send
            ? '已请求保存文件。若浏览器未提供下载，可复制 JSON 内容。'
            : result,
      );
    } catch (e) {
      setActionMessage(e instanceof Error ? e.message : '分享失败，请重试');
    } finally {
      setBusy(false);
    }
  };
  const setFolderVisibility = (ids: string[], visible: boolean) => {
    if (!ids.length) return;
    commit(setWorkbenchVisibility(items, new Set(ids), visible));
  };
  const folderSwipe = useFolderVisibilitySwipe((ids, visible) =>
    setFolderVisibility(ids, visible));
  const visibilityPaint = useRef<{ ids: Set<string>; visible: boolean } | null>(null);
  const [visibilityPreview, setVisibilityPreview] = useState<{
    ids: Set<string>; visible: boolean;
  } | null>(null);
  const visibilitySwipe = useSwipeSelection((keys, visible) => {
    const previous = visibilityPaint.current;
    const pending = { ids: new Set(previous?.ids), visible: previous?.visible ?? visible };
    for (const key of keys) {
      const item = nodes.get(key);
      if (!item) continue;
      const ids = item.kind === 'folder'
        ? workbenchLeaves((item.id.startsWith('region:') ? item : allItems.get(item.id))?.children ?? []).map(leaf => leaf.id)
        : [item.id];
      ids.forEach(id => pending.ids.add(id));
    }
    visibilityPaint.current = pending;
    // Match the checkbox gutter's immediate feedback without changing/filtering
    // the stored list under the finger. One persistence/undo operation on release.
    if (!previous || pending.ids.size !== previous.ids.size)
      setVisibilityPreview(pending);
  }, {
    keyAttribute: 'data-visibility-key',
    list: swipe.list,
    // Commit together on release so filtering cannot move rows during the swipe.
    onEnd: completed => {
      const pending = visibilityPaint.current;
      visibilityPaint.current = null;
      setVisibilityPreview(null);
      if (completed && pending?.ids.size)
        setFolderVisibility([...pending.ids], pending.visible);
    },
  });
  const shareExcel = async (ids: string[], send: boolean) => {
    setBusy(true);
    setActionMessage('');
    try {
      const keys = new Set(selectedWorkbenchKeys(items, ids));
      const entries = catalogEntries(
        store.data?.favorites ?? [],
        store.data?.tracks ?? [],
        store.data?.annotations ?? [],
        store.data?.sections ?? [],
        store.data?.areas ?? [],
        store.data?.measurements ?? [],
      ).filter((entry) => keys.has(entry.key));
      if (!entries.length) throw new Error('请先选择要分享的收藏');
      const markers = entries.flatMap((entry) => 'annotation' in entry ? [entry.annotation] : []);
      const markerOnly = entries.every((entry) => entry.kind === 'pin' || entry.kind === 'model');
      if (markerOnly) setActionMessage('正在补齐地点地区信息…');
      const resolved = markerOnly
        ? await spreadsheetRegions(markers, store.data?.regions ?? {})
        : { regions: store.data?.regions ?? {}, unresolved: 0 };
      const bytes = markerOnly
        ? annotationSpreadsheet(markers, resolved.regions)
        : collectionSpreadsheet(entries, resolved.regions, localStorage);
      const result = await deliverFile(new File(
        [new Uint8Array(bytes)],
        `Shantu-collection-${Date.now()}.xlsx`,
        { type: XLSX_MIME },
      ), send);
      setActionMessage(result + (resolved.unresolved ? `；${resolved.unresolved} 个地点地区未识别，Excel中保持空白` : ''));
    } catch (error) {
      setActionMessage(error instanceof Error ? error.message : 'Excel 导出失败');
    } finally {
      setBusy(false);
    }
  };
  const copy = async (ids: string[]) => {
    try {
      await writeClipboard(
        JSON.stringify(selectedTransfer(ids), null, 2),
      );
      setActionMessage('已复制 JSON 内容，可保存为 .json 文件后导入山兔。');
    } catch {
      setActionMessage('复制失败，请使用系统分享或保存文件。');
    }
  };
  const row = (
    item: WorkbenchItem,
    depth = 0,
    parent = '',
  ): React.ReactNode => {
    const key = parent ? `${parent}/${item.id}` : item.id,
      folder = item.kind === 'folder',
      synthetic = item.id.startsWith('region:');
    const ids = folder
      ? workbenchLeaves(item.children ?? []).map((i) => i.id)
      : [item.id];
    const visibilityLeaves = folder
      ? workbenchLeaves((synthetic ? item : allItems.get(item.id))?.children ?? [])
      : [];
    const visibilityIds = visibilityLeaves.map((leaf) => leaf.id);
    const selectedCount = ids.filter((id) => checked.has(id)).length,
      complete = !!ids.length && selectedCount === ids.length;
    const open = expanded.has(item.id) || !!query;
    const isVisible = (leaf: WorkbenchItem) => visibilityPreview?.ids.has(leaf.id)
      ? visibilityPreview.visible : leaf.visible === true;
    const itemVisible = isVisible(item);
    const visibleCount = visibilityLeaves.filter(isVisible).length;
    const allVisible = folder && visibilityIds.length > 0 && visibleCount === visibilityIds.length;
    const check = (
      <button
        className="workbench-check"
        role="checkbox"
        data-select-key={key}
        aria-label={`选择 ${item.name}`}
        title="沿勾选栏滑动连选"
        aria-checked={complete ? true : selectedCount ? 'mixed' : false}
        disabled={!ids.length}
        onPointerDown={(e) => {
          if (!batch || !ids.length || e.button !== 0 || !e.isPrimary || selectionGesture.current || !swipe.list.current) return;
          selectionGesture.current = { before: new Set(checked) };
          swipe.start(e, !complete);
        }}
        onClick={(e) => {
          if (batch && ids.length && e.detail === 0) toggle(ids);
        }}
      >
        <span>{complete ? <Check size={14} /> : selectedCount ? '−' : ''}</span>
      </button>
    );
    const controls = (
      <>
        {batch && check}
        <button
          className="workbench-item-open"
          aria-label={`${folder ? '展开文件夹' : '定位收藏'} ${item.name}`}
          title={folder ? '左滑隐藏全部，右滑显示全部' : undefined}
          aria-expanded={folder ? open : undefined}
          onContextMenu={(e) => e.preventDefault()}
          onPointerDown={(e) => {
            if (folder) folderSwipe.start(e, visibilityIds, key);
            if (!synthetic && item.id !== 'unfiled')
              hold.start(
                e,
                batch && checked.has(item.id)
                  ? [...checked]
                  : regionMode && folder
                    ? ids
                    : [item.id],
                item.name,
              );
          }}
          onClick={() => {
            if (hold.suppressClick() || folderSwipe.suppressClick(key)) return;
            setActive(key);
            flashSelection(key);
            if (folder)
              setExpanded((old) => {
                const next = new Set(old);
                if (next.has(item.id)) next.delete(item.id);
                else next.add(item.id);
                return next;
              });
            else props.onLocate(item.id);
          }}
          onDoubleClick={(e) => {
            if (folder || synthetic || batch) return;
            e.preventDefault();
            e.stopPropagation();
            props.onRecenter(item.id);
          }}
        >
          {folder ? (
            open ? (
              <ChevronDown size={13} />
            ) : (
              <ChevronRight size={13} />
            )
          ) : null}
          {folder ? (
            <Folder size={16} />
          ) : item.kind === 'pin' ? (
            <MapPin size={16} color={item.color} />
          ) : (
            <Route size={16} color={item.color} />
          )}
          <span className={folder ? 'workbench-folder-label' : undefined}>
            <strong>{item.name}</strong>
            <small>
              {folder
                ? `${ids.length} 项`
                : sort === 'newest' || sort === 'oldest'
                  ? `${item.createdAt == null ? '时间未记录' : new Date(item.createdAt).toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' })} · ${workbenchDetails(item)}`
                  : sort === 'nearest' || sort === 'farthest'
                    ? `${Math.round(workbenchDistance(item, sortCenter)!)} m · ${workbenchDetails(item)}`
                    : workbenchDetails(item)}
            </small>
          </span>
        </button>
        {folder ? <button className="workbench-visibility" data-visibility-key={key} title="沿眼睛栏滑动连续显示或隐藏" aria-label={`${allVisible ? '隐藏' : '显示'} ${item.name}内全部${visibilityIds.length}项`} aria-pressed={allVisible} disabled={!visibilityIds.length} onPointerDown={e => visibilitySwipe.start(e, !allVisible)} onClick={e => { if (e.detail === 0) setFolderVisibility(visibilityIds, !allVisible); }}>
          {allVisible ? <Eye size={16}/> : <EyeOff size={16}/>}<small>{allVisible ? '全显' : visibleCount ? '部分' : '全隐'}</small>
        </button> : <button className="workbench-visibility" data-visibility-key={key} title="沿眼睛栏滑动连续显示或隐藏" aria-label={`${itemVisible ? '隐藏' : '显示'} ${item.name}`} aria-pressed={itemVisible} onPointerDown={e => visibilitySwipe.start(e, !itemVisible)} onClick={e => { if (e.detail === 0) setFolderVisibility([item.id], !itemVisible); }}>
          {itemVisible ? <Eye size={16}/> : <EyeOff size={16}/>}<small>{itemVisible ? '显示' : '隐藏'}</small>
        </button>}
        {!synthetic && (
          <button
            className="workbench-item-more"
            aria-label={`操作 ${item.name}`}
            onClick={() =>
              showAction({
                type: 'menu',
                id: item.id,
                ...(regionMode && folder ? { scopedIds: ids } : {}),
              })
            }
          >
            <MoreHorizontal size={17} />
          </button>
        )}
      </>
    );
    const style = {
      '--tree-depth': Math.min(depth, 5),
      ...(folder ? folderTheme(item.color) : {}),
    } as CSSProperties;
    const dropAttrs = {
      'data-workbench-drop': synthetic ? undefined : item.id,
      'data-drop-name': item.name,
      'data-drop-folder': String(folder),
      'data-drop-open': String(open),
      'data-drop-position':
        hold.drag?.target?.id === item.id
          ? hold.drag.target.position
          : undefined,
    };
    if (!folder)
      return (
        <div
          key={key}
          {...dropAttrs}
          style={style}
          className={`workbench-tree-item${active === key ? ' is-active' : ''}${complete ? ' is-checked' : ''}${selectionFlash === key ? ' is-selection-flash' : ''}`}
        >
          {controls}
        </div>
      );
    return (
      <div key={key} className="workbench-tree-folder" style={style}>
        <div
          {...dropAttrs}
          className={`workbench-folder-heading${active === key ? ' is-active' : ''}${complete ? ' is-checked' : ''}${selectionFlash === key ? ' is-selection-flash' : ''}`}
        >
          {controls}
        </div>
        {open && (
          <div>
            {item.children?.length ? (
              sortWorkbenchItems(item.children, sort, sortCenter).map((i) =>
                row(i, depth + 1, key),
              )
            ) : (
              <p className="workbench-empty">暂无收藏</p>
            )}
          </div>
        )}
      </div>
    );
  };
  const visibleKeys = workbenchLeaves(view).map((i) => i.id);
  return (
    <div className="collection-workbench">
      <div className="workbench-split">
        <section ref={panelRoot} className="workbench-collections" aria-label="上方收藏列表">
          <header className="workbench-heading">
            <img src="/brand/shantu-logo.png" alt="山兔" />
            <div>
              <strong>收藏</strong>
              <small>
                {guideMode ? (props.guideShelf?.guides.length ?? 0)+' 份攻略' : batch || checked.size > 0
                  ? `已选 ${checked.size} 项`
                  : `${workbenchLeaves(items).length} 项`}
              </small>
            </div>
            {guideMode && props.guideShelf?.onScan && (
              <button type="button" onClick={props.guideShelf.onScan} aria-label="扫码导入攻略"><ScanLine size={17}/>扫码</button>
            )}
            {!guideMode&&<>{props.onImport && <button aria-label="导入收藏文件" onClick={props.onImport}>导入</button>}
            {props.onTerrainModels && <button type="button" aria-label="模型预览" title="模型预览" onClick={props.onTerrainModels}><Box size={17} /></button>}
            <button
              aria-label={batch ? '完成多选' : '进入多选'}
              aria-pressed={batch}
              onClick={() => {
                cancelSelectionFlash();
                swipe.cancel();
                setBatch(!batch);
                setChecked(new Set());
              }}
            >
              {batch ? '完成' : '多选'}
            </button>
            <button
              className="workbench-delete"
              aria-label="删除选中收藏"
              disabled={!currentKeys.length}
              onClick={() => showAction({ type: 'delete', ids: currentKeys })}
            >
              <Trash2 size={18} />
            </button>
            </>}
            <button
              className="workbench-close ui-panel-close"
              aria-label="关闭收藏"
              onClick={() => {
                setAction(null);
                props.onClose();
              }}
            ><X size={18} /></button>
          </header>
          <div className="workbench-search">
            <SmartInput
              aria-label={guideMode?'搜索攻略':type === 'cache' ? '搜索缓存路线和图源' : '搜索收藏'}
              placeholder={guideMode?'搜索攻略、地名或备注':type === 'cache' ? '搜索缓存路线 / 图源' : '搜索收藏'}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {!guideMode&&<><WorkbenchSort
              value={sort}
              onChange={(value) => {
                setSort(value);
                setSortCenter(center.current);
              }}
            />
            <button
              aria-label="新建文件夹"
              title="新建文件夹"
              onClick={() => showAction({ type: 'new' })}
            >
              <FolderPlus size={19} />
            </button>
            <button
              aria-label="收藏主菜单"
              onClick={() =>
                showAction({
                  type: 'menu',
                  scopedIds: batch ? [...checked] : undefined,
                })
              }
            >
              <MoreHorizontal size={19} />
            </button>
            </>}
          </div>
          <CollectionTabs
            order={store.data?.collections?.tabOrder}
            selected={type}
            regions={regionMode}
            disabled={!store.ready}
            onSelect={(key) => {
              cancelSelectionFlash();
              if(key==='guide'||guideMode){
                setBatch(false);setChecked(new Set());setActive('');setRegionMode(false);setQuery('');swipe.cancel();
                if(key==='regions')setType('all');
              }
              if (key === 'regions') {
                setRegionMode(!regionMode);
                setActive('');
              } else setType(key);
            }}
            onReorder={(order) => {
              const ok = store.reorderTabs(order);
              if (ok) setListError('');
              return ok;
            }}
          />
          {!guideMode && sort !== 'manual' && (
            <div className="workbench-sort-label">
              {WORKBENCH_SORTS.find((s) => s.id === sort)!.detail}
              {sort === 'nearest' || sort === 'farthest' ? ' · 地图中心' : ''}
            </div>
          )}
          {guideMode && props.guideShelf?.error && <div className="workbench-status" role="alert">{props.guideShelf.error}</div>}
          {guideMode && props.guideShelf ? <GuideShelf {...props.guideShelf} query={query}/> :
          <div ref={swipe.list} className="workbench-tree-list">
            <div className="workbench-tree-content">
            {type === 'all' && (
              <div className="workbench-cache-folder">
                <button type="button" onClick={props.onCacheFolder} aria-label={`管理地图缓存，缓存包 ${props.cacheCount} 个`}>
                  <Folder size={16} />
                  <span><strong>地图缓存</strong><small>管理全部缓存</small></span>
                  <small className="workbench-cache-count">{props.cacheCount}</small>
                </button>
              </div>
            )}
            {type === 'cache' ? (
              <CachePackageList
                packages={props.cachePackages ?? []}
                query={query}
                totalCount={props.cacheCount}
                onOpen={props.onCachePackage}
                onManage={props.onCacheFolder}
              />
            ) : sortWorkbenchItems(view, sort, sortCenter).map((i) => row(i))}
            {!view.length && type !== 'cache' && <p className="workbench-empty">{type === 'hidden' ? '暂无隐藏项目' : type === 'route' ? '暂无匹配的行程或路线计划' : '没有匹配的收藏'}</p>}
            </div>
          </div>}
          {!guideMode && batch && (
            <div className="workbench-batch">
              <button
                disabled={!checked.size}
                onClick={() => showAction({ type: 'share', ids: [...checked] })}
              >
                分享
              </button>
              <button
                disabled={!checked.size}
                onClick={() => showAction({ type: 'move', ids: [...checked] })}
              >
                移动
              </button>
              <button
                disabled={!visibleKeys.length}
                onClick={() => setChecked(new Set(visibleKeys))}
              >
                全选
              </button>
              <button
                disabled={!visibleKeys.length}
                onClick={() =>
                  setChecked((old) => {
                    const next = new Set(old);
                    visibleKeys.forEach((id) =>
                      next.has(id) ? next.delete(id) : next.add(id),
                    );
                    return next;
                  })
                }
              >
                反选
              </button>
            </div>
          )}
          {(listError || store.error) && (
            <div className="workbench-status" role="alert">
              <span>{store.error || listError}</span>
            </div>
          )}
        </section>
      </div>
      {hold.drag && (
        <div
          className="workbench-drag-cursor"
          role="status"
          style={{
            left: Math.max(
              8,
              Math.min(hold.drag.x + 12, window.innerWidth - 180),
            ),
            top: Math.max(
              8,
              Math.min(hold.drag.y + 18, window.innerHeight - 70),
            ),
          }}
        >
          <strong>
            {(() => {
              const i = flattenWorkbench(items).find(
                (i) => i.id === hold.drag!.ids[0],
              );
              return i?.kind === 'pin' ? (
                <MapPin size={20} color={i.color} />
              ) : i?.kind === 'folder' ? (
                <Folder size={20} />
              ) : (
                <Route size={20} />
              );
            })()}
            {hold.drag.ids.length > 1
              ? `${hold.drag.ids.length} 项`
              : hold.drag.label}
          </strong>
          <span>
            {hold.drag.target
              ? `${hold.drag.target.position === 'inside' ? '移入' : hold.drag.target.position === 'before' ? '放到上方' : '放到下方'} · ${hold.drag.target.name}`
              : '移到文件夹或插入线 · 移出列表取消'}
          </span>
        </div>
      )}
      {visibleAction && (
        <WorkbenchAction
          key={JSON.stringify(visibleAction)}
          action={visibleAction}
          items={items}
          error={actionMessage || store.error}
          busy={busy}
          canUndo={store.canUndo}
          onUndo={() => {
            const ok = store.restore();
            if (ok) setListError('');
            return ok;
          }}
          onClose={() => setAction(null)}
          onAction={showAction}
          onBatch={startBatch}
          onOpen={props.onOpen}
          onCacheRoute={(key) => {
            setAction(null);
            props.onCacheRoute(key);
          }}
          onCacheRoutes={(keys) => {
            setAction(null);
            props.onCacheRoutes(keys);
          }}
          onNavigate={(key) => {
            setAction(null);
            props.onNavigate(key);
          }}
          onManage={props.onManage}
          onShare={share}
          onExcel={shareExcel}
          onCopy={copy}
          onEdit={(id, patch) =>
            commit(updateWorkbenchItem(items, id, patch))
          }
          onNew={(name, color, parent) => {
            const item: WorkbenchItem = {
              id: crypto.randomUUID(),
              kind: 'folder',
              name,
              color,
              children: [],
            };
            const target = flattenWorkbench(items).find((i) => i.id === parent);
            return commit(
              target
                ? updateWorkbenchItem(items, parent, {
                    children: [...(target.children ?? []), item],
                  })
                : [...items, item],
            );
          }}
          onMove={(ids, target) => {
            try {
              return commit(
                moveWorkbenchItems(items, new Set(ids), target),
              );
            } catch (e) {
              setActionMessage(e instanceof Error ? e.message : '移动失败');
              return false;
            }
          }}
          onDelete={(ids) => {
            const ok = commit(
              removeWorkbenchItems(items, new Set(ids)),
            );
            if (ok) {
              cancelSelectionFlash();
              setChecked(new Set());
              setActive('');
            }
            return ok;
          }}
          onDissolve={(id) => {
            try {
              const ok = commit(
                dissolveWorkbenchFolder(items, id),
              );
              if (ok) {
                cancelSelectionFlash();
                setActive('');
              }
              return ok;
            } catch (e) {
              setActionMessage(e instanceof Error ? e.message : '解散失败');
              return false;
            }
          }}
        />
      )}
    </div>
  );
}
