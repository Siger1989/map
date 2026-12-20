import { isLayoutInteraction } from '../uiLayout/events';
import { useDockClearance } from '../tracks/useDockClearance';
import { FullscreenButton } from './FullscreenButton';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import {
  Route,
  MapPinPlus,
  Menu,
  Map as MapIcon,
  Bookmark,
  PencilLine,
  ScanLine,
  Ruler,
  NotebookPen,
  PanelsTopLeft,
  PictureInPicture2,
  Images,
  Sunrise,
  Box,
  Plane,
  Sparkles,
} from 'lucide-react';
import { DocumentTextIcon, MapIcon as SolidMapIcon, PencilIcon, StarIcon, BriefcaseIcon } from '@heroicons/react/24/solid';
import { MapPanelHeader } from '../ui/MapPanelHeader';
import { SpringPresence } from '../ui/SpringPresence';

export type ControlPanel =
  | 'about'
  | 'layers'
  | 'route'
  | 'track'
  | 'favorites'
  | 'annotations'
  | 'tools'
  | 'friends'
  | 'industry'
  | 'outdoor'
  | 'sources'
  | 'cache'
  | 'photo-markers'
  | 'trips'
  | null;
const PANELS = [
  { id: 'outdoor', label: '记录', icon: NotebookPen },
  { id: 'tools', label: '工具', icon: Menu },
  { id: 'sources', label: '地图图源', icon: MapIcon },
  { id: 'route', label: '路线', icon: Route },
  { id: 'annotations', label: '标记', icon: MapPinPlus },
  { id: 'favorites', label: '收藏', icon: Bookmark },
  { id: 'track', label: '画线', icon: PencilLine },
] as const;

/** Small map tools with one dismissible popover; never a persistent bottom sheet. */
export function ControlDock({
  active,
  onActive,
  drawingActive = false,
  onSection,
  sectionActive = false,
  sectionReady = true,
  back,
  title,
  titleContent,
  onHide,
  hideLabel = '隐藏',
  children,
  onScanRoute,
  onMeasure,
  onCompare,
  onArea,
  onTerrainPrint,
  industryEnabled = false,
  showRecordingEntry = true,
  keepOpenOnMapInteraction = false,
  mapPicking = false,
  floatingNavigation,
  onPhotoMarkers,
  onSky,
  onTrips,
  onTripChat,
}: {
  active: ControlPanel;
  onActive: (panel: ControlPanel) => void;
  drawingActive?: boolean;
  onSection?: () => void;
  sectionActive?: boolean;
  sectionReady?: boolean;
  back?: { label: string; onClick: () => void; disabled?: boolean };
  title?: string;
  titleContent?: ReactNode;
  onHide?: () => void;
  hideLabel?: string;
  children: ReactNode;
  onScanRoute?: () => void;
  onMeasure?: () => void;
  onCompare?: () => void;
  onArea?: () => void;
  onTerrainPrint?: () => void;
  industryEnabled?: boolean;
  showRecordingEntry?: boolean;
  keepOpenOnMapInteraction?: boolean;
  mapPicking?: boolean;
  floatingNavigation?: ReactNode;
  onPhotoMarkers?: () => void;
  onSky?: () => void;
  onTrips?: () => void;
  onTripChat?: () => void;
}) {
  const [floatingOpen, setFloatingOpen] = useState(false);
  const floatingSubview = active === 'tools' && floatingOpen && !!floatingNavigation;
  const panelBack: typeof back = floatingSubview ? { label: '返回工具', onClick: () => setFloatingOpen(false) } : back;
  useEffect(() => { setFloatingOpen(false); }, [active]);
  const lastPanelKind = useRef<ControlPanel>(active);
  if (active) lastPanelKind.current = active;
  const dockGroup = (kind: ControlPanel) =>
    kind === 'favorites'
      ? 'favorites'
      : kind === 'outdoor' || kind === 'tools' || kind === 'track'
        ? 'bottom'
        : 'top';
  const presenceKey = dockGroup(active ?? lastPanelKind.current);
  const root = useRef<HTMLElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const [indicator, setIndicator] = useState<{ x: number; width: number; visible: boolean; glide: boolean }>({
    x: 0,
    width: 0,
    visible: false,
    glide: false,
  });
  const prevVisibleRef = useRef(false);
  const panelDock = useDockClearance('--operation-info-clearance', active);
  const closeButton = useRef<HTMLButtonElement>(null);
  const changePanel = useRef(onActive);
  changePanel.current = onActive;
  const keepOpen = useRef(keepOpenOnMapInteraction);
  keepOpen.current = keepOpenOnMapInteraction;
  const close = () => {
    onActive(null);
    root.current
      ?.querySelector<HTMLButtonElement>(
        `[data-panel-toggle="${active === 'cache' ? 'favorites' : active === 'sources' || active === 'industry' || active === 'trips' ? 'tools' : active}"]`,
      )
      ?.focus({ preventScroll: true });
  };
  useEffect(() => {
    if (!active) return;
    const focusTarget =
      closeButton.current && closeButton.current.offsetParent !== null
        ? closeButton.current
        : panelDock.current?.querySelector<HTMLElement>('button[aria-label*="关闭"]');
    focusTarget?.focus({ preventScroll: true });
    const dismiss = (event: PointerEvent) => {
      if (isLayoutInteraction(event)) return;
      if (
        !keepOpen.current &&
        event.target instanceof Node &&
        !root.current?.contains(event.target)
      )
        changePanel.current(null);
    };
    document.addEventListener('pointerdown', dismiss, true);
    return () => document.removeEventListener('pointerdown', dismiss, true);
  }, [active]);
  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const syncIndicator = () => {
      const selected = nav.querySelector<HTMLButtonElement>('button[data-home-selected="true"]');
      if (!selected) {
        prevVisibleRef.current = false;
        setIndicator((prev) => (prev.visible ? { ...prev, visible: false, glide: false } : prev));
        return;
      }
      const width = Math.min(52, Math.max(24, selected.offsetWidth - 8));
      const x = selected.offsetLeft + (selected.offsetWidth - width) / 2;
      const glide = prevVisibleRef.current;
      prevVisibleRef.current = true;
      setIndicator({ x, width, visible: true, glide });
    };
    syncIndicator();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(syncIndicator);
    observer.observe(nav);
    return () => observer.disconnect();
  }, [active, drawingActive, showRecordingEntry]);

  return (
    <section
      ref={root}
      className={`control-dock ${active ? 'is-expanded' : ''}`}
      data-app-back={active ? 10 : undefined}
      aria-label="地图工具"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && active) {
          // The parent owns cancelling a map-pick operation without closing its panel.
          if (mapPicking) return;
          event.preventDefault();
          if (panelBack && !panelBack.disabled) panelBack.onClick();
          else close();
        }
      }}
    >
      <SpringPresence key={presenceKey} open={Boolean(active)}>
        <section
          className={`control-popover glass${floatingSubview ? ' control-popover--floating-map' : ''}`}
          data-spring-presence
          data-panel-kind={active}
          role="region"
          aria-labelledby="dock-title"
          id="map-control-panel"
          ref={panelDock}
        >
          <MapPanelHeader
            title={<>
              {floatingSubview ? '悬浮小地图' : titleContent ?? title ??
                (active === 'about'
                  ? '关于山兔'
                  : active === 'annotations'
                    ? '标记与模型'
                    : active === 'track'
                        ? '画线与轨迹'
                        : active === 'favorites'
                          ? '全部收藏'
                          : active === 'route'
                            ? '路线规划'
                          : active === 'photo-markers'
                            ? '照片标记'
                          : active === 'trips'
                            ? '行程联动'
                          : PANELS.find((p) => p.id === active)?.label)}
            </>}
            titleId="dock-title"
            onClose={close}
            closeButtonRef={(element) => { closeButton.current = element; }}
            back={panelBack}
            hide={onHide ? { label: `${hideLabel}地图对象`, onClick: onHide } : undefined}
          />
          <div className="dock-content" key={active}>
            {floatingSubview ? floatingNavigation : active === 'tools' ? (
              <div className="tool-grid">
                {onTripChat && <button onClick={onTripChat}><Sparkles size={18}/>AI 攻略</button>}
                {onSection && (
                  <button
                    onClick={onSection}
                    aria-label="勘探线剖面"
                    aria-pressed={sectionActive}
                    disabled={!sectionReady}
                  >
                    <ScanLine size={18} />
                    剖面
                  </button>
                )}
                {onSky && <button onClick={onSky}><Sunrise size={18}/>日月观景</button>}
                <FullscreenButton />
                {onMeasure && (
                  <button onClick={onMeasure}>
                    <Ruler size={18} />
                    测量
                  </button>
                )}
                {onPhotoMarkers && (
                  <button onClick={() => { onActive('photo-markers'); onPhotoMarkers(); }}>
                    <Images size={18} />
                    照片标记
                  </button>
                )}
                {onScanRoute && (
                  <button onClick={onScanRoute} aria-label="扫码导入攻略或路线">
                    <ScanLine size={18} />
                    扫码导入
                  </button>
                )}
                {onCompare && <button onClick={onCompare}><PanelsTopLeft size={18} />双图源对比</button>}
                {onArea && <button onClick={onArea}>▱ 划区域</button>}
                {onTerrainPrint && <button onClick={onTerrainPrint}><Box size={18} />地形打印</button>}
                {onTrips && <button onClick={() => { onActive('trips'); onTrips(); }}><Plane size={18} />行程联动</button>}
                {floatingNavigation && <button onClick={() => setFloatingOpen(true)}><PictureInPicture2 size={18} />悬浮小地图</button>}
                {industryEnabled && <button onClick={() => onActive('industry')} aria-label="行业工具">行业工具</button>}
              </div>
            ) : (
              children
            )}
          </div>
        </section>
      </SpringPresence>
      <div className="map-toolbar">
        <nav ref={navRef} className="home-bottom-nav" aria-label="地图功能">
          <span
            className="home-bottom-nav-indicator"
            aria-hidden="true"
            data-visible={indicator.visible ? 'true' : 'false'}
            data-glide={indicator.glide ? 'true' : 'false'}
            style={{
              width: `${indicator.width}px`,
              transform: `translateX(${indicator.x}px)`,
            }}
          />
          {[
            ...(showRecordingEntry ? [PANELS[0]] : []),
            PANELS.find((p) => p.id === 'route')!,
            PANELS.find((p) => p.id === 'track')!,
            PANELS.find((p) => p.id === 'favorites')!,
            PANELS[1],
          ].map(({ id, label }) => (
            <button
              key={id}
              data-panel-toggle={id}
              aria-label={label}
              aria-expanded={active === id || (id === 'track' && drawingActive)}
              data-home-selected={active === id || (id === 'track' && drawingActive)}
              aria-controls={active === id ? 'map-control-panel' : undefined}
              onClick={(event) => {
                if (event.detail > 0) event.currentTarget.blur();
                onActive(
                  id === 'track' ? 'track' : active === id ? null : id,
                );
              }}
            >
              {id === 'route' ? <SolidMapIcon aria-hidden="true" /> : id === 'favorites' ? <StarIcon aria-hidden="true" /> : id === 'tools' ? <BriefcaseIcon aria-hidden="true" /> : id === 'track' ? <PencilIcon aria-hidden="true" /> : <DocumentTextIcon aria-hidden="true" />}
              <span>{label}</span>
            </button>
          ))}
        </nav>
      </div>
    </section>
  );
}
