import { useState } from 'react';
import {
  Layers,
  Mountain,
  Satellite,
  Spline,
  Route,
  MapPin,
  Palette,
  ChevronRight,
  Plane,
} from 'lucide-react';
import type { LayerSettings } from '../map/types';
import { CONTOUR_INTERVALS, contourInterval } from '../terrain/contourInterval';
import { basemapConfiguration } from '../cartography/basemaps';
import { usesSentinel, usesTianditu } from '../cartography/sentinel';
import { MapSwitch } from '../ui/MapSwitch';
import './layerParameters.css';
const ITEMS = [
  {
    key: 'terrain',
    label: '三维地形',
    detail: '真实山体与地表起伏',
    icon: Mountain,
    color: 'green',
  },
  {
    key: 'satellite',
    label: '卫星影像',
    detail: '地表影像 · 独立日期',
    icon: Satellite,
    color: 'blue',
  },
  {
    key: 'elevationColors',
    label: '海拔着色',
    detail: '固定25米色带 · 不随等高距变化',
    icon: Palette,
    color: 'amber',
  },
  {
    key: 'contours',
    label: '海拔等高线',
    detail: '沿线标注高度，单位米',
    icon: Spline,
    color: 'amber',
  },
  {
    key: 'outdoorContours',
    label: '户外等高线',
    detail: '黑底细黄绿线 · 保留原图层设置',
    icon: Mountain,
    color: 'green',
  },
  {
    key: 'geology',
    label: '地质图投射',
    detail: '岩性 · 地层年代 · 构造线',
    icon: Layers,
    color: 'amber',
  },
  {
    key: 'roads',
    label: '道路与河流',
    detail: '公路 · 铁路 · 路名',
    icon: Route,
    color: 'amber',
  },
  {
    key: 'labels',
    label: '地名与山峰',
    detail: '城市 · 区县 · 乡镇',
    icon: MapPin,
    color: 'green',
  },
] as const;
export type TripsLayerControl = {
  visible: boolean;
  count: number;
  onToggle: (visible: boolean) => void;
  onManage: () => void;
};

export function LayerPanel({
  settings,
  onChange,
  onOpenSources,
  customSource,
  onGeologyDetails,
  tripsLayer,
}: {
  settings: LayerSettings;
  onChange: (patch: Partial<LayerSettings>) => void;
  onOpenSources?: () => void;
  customSource?: string;
  onGeologyDetails?: () => void;
  tripsLayer?: TripsLayerControl;
}) {
  const [expandedLayer, setExpandedLayer] = useState<
    (typeof ITEMS)[number]['key'] | null
  >(null);
  const domestic = usesTianditu(settings, basemapConfiguration().domestic);
  const nativeMapAvailable =
    typeof window !== 'undefined' &&
    typeof window.ShantuNativeMap?.postMessage === 'function';
  const parameters = (key: (typeof ITEMS)[number]['key']) => (
    <div className="layer-display-content">
      {key === 'terrain' && settings.terrain && (
        <div className="elevation-opacity layer-visual-options">
          <span className="slider-label">三维视觉增强</span>
          <div className="layer-chip-group" role="group" aria-label="三维视觉增强选项">
            <button
              id="terrain-atmospheric-haze"
              type="button"
              className="layer-chip-toggle"
              aria-pressed={settings.atmosphericHaze !== false}
              onClick={() =>
                onChange({ atmosphericHaze: settings.atmosphericHaze === false })
              }
            >
              远山大气雾
            </button>
            <button
              id="terrain-micro-hillshade"
              type="button"
              className="layer-chip-toggle"
              aria-pressed={settings.microHillshade !== false}
              onClick={() =>
                onChange({ microHillshade: settings.microHillshade === false })
              }
            >
              卫星微山影
            </button>
          </div>
          <p>近中景保持锐利；开启微山影可增强卫星图山脊立体感。</p>
        </div>
      )}
      {key === 'elevationColors' && settings.elevationColors && (
        <div className="elevation-opacity">
          <span className="slider-label">海拔色带风格</span>
          <div className="layer-chip-group" role="group" aria-label="海拔色带风格">
            <button
              id="elevation-palette-natural"
              type="button"
              className="layer-chip-toggle"
              aria-pressed={(settings.elevationPalette ?? 'natural') === 'natural'}
              onClick={() => onChange({ elevationPalette: 'natural' })}
            >
              自然地貌
            </button>
            <button
              id="elevation-palette-vivid"
              type="button"
              className="layer-chip-toggle"
              aria-pressed={settings.elevationPalette === 'vivid'}
              onClick={() => onChange({ elevationPalette: 'vivid' })}
            >
              高对比彩虹
            </button>
          </div>
          <label className="slider-label" htmlFor="elevation-colors-opacity">
            海拔着色不透明度{' '}
            <span>
              {Math.round((settings.elevationColorsOpacity ?? 1) * 100)}%
            </span>
          </label>
          <input
            id="elevation-colors-opacity"
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={settings.elevationColorsOpacity ?? 1}
            aria-valuetext={`${Math.round((settings.elevationColorsOpacity ?? 1) * 100)}%${settings.elevationColorsOpacity === 0 ? '，完全透明' : ''}`}
            onChange={(e) =>
              onChange({
                elevationColorsOpacity: Number(e.target.value),
              })
            }
          />
          <p>0% 完全透明，100% 完全显示。</p>
        </div>
      )}
      {key === 'contours' && settings.contours && (
        <div className="elevation-opacity contour-interval">
          <label htmlFor="contour-interval">等高线高差间隔</label>
          <select
            id="contour-interval"
            value={contourInterval(settings.contourInterval)}
            onChange={(e) =>
              onChange({
                contourInterval: contourInterval(Number(e.target.value)),
              })
            }
          >
            {CONTOUR_INTERVALS.map((value) => (
              <option key={value} value={value}>
                {value}米{value === 30 ? ' · 最细' : ''}
              </option>
            ))}
          </select>
          <small>
            所选高差只控制等高线间隔和远景最低显示缩放级别；填色固定25米细分，不随等高距变化。线旁数值为海拔米数。
          </small>
        </div>
      )}
      {key === 'roads' && (
        <div className="elevation-opacity">
          <label className="slider-label" htmlFor="roads-opacity">
            道路/注记不透明度{' '}
            <span>{Math.round((settings.roadsOpacity ?? 1) * 100)}%</span>
          </label>
          <input
            id="roads-opacity"
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={settings.roadsOpacity ?? 1}
            onChange={(e) => onChange({ roadsOpacity: Number(e.target.value) })}
          />
          <p>
            0% 隐藏，100%
            正常显示。天地图道路/地名注记一起变化；矢量底图内的道路不能单独分离。
          </p>
        </div>
      )}
      {key === 'geology' && settings.geology && (
        <>
          <div className="geology-opacity">
            <label className="slider-label" htmlFor="geology-opacity">
              地质图不透明度{' '}
              <span>{Math.round(settings.geologyOpacity * 100)}%</span>
            </label>
            <input
              id="geology-opacity"
              type="range"
              min="0.15"
              max="1"
              step="0.05"
              value={settings.geologyOpacity}
              onChange={(e) =>
                onChange({ geologyOpacity: Number(e.target.value) })
              }
            />
            <p>地质着色与海拔着色互相切换，避免颜色混淆。</p>
            {onGeologyDetails && (
              <button
                type="button"
                className="layer-geology-detail"
                onClick={onGeologyDetails}
              >
                地质图例与说明
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
  return (
    <section className="layer-panel" aria-label="地图图层">
      {onOpenSources && (
        <button
          className="map-source-link"
          onClick={onOpenSources}
          aria-label={`地图图源 · ${customSource || '内置地图'} · 选择 / 导入`}
        >
          <Layers size={16} />
          <span>{customSource || '内置地图'}</span>
          <ChevronRight size={16} />
        </button>
      )}
      <div className="layer-list">
        {ITEMS.filter(({ key }) => !customSource || key !== 'satellite').map(
          ({ key, label, detail, icon: Icon, color }) => {
            const hasParameters =
              key === 'roads' ||
              ([
                'terrain',
                'elevationColors',
                'contours',
                'geology',
              ].includes(key) &&
                settings[key]);
            const expanded = expandedLayer === key;
            return (
              <div className="layer-item" data-layer={key} key={key}>
                <div className="layer-row">
                  <div className={`layer-icon ${color}`}>
                    <Icon size={18} />
                  </div>
                  <div className="layer-text">
                    <label
                      id={`${key}-label`}
                      htmlFor={`${key}-toggle`}
                      title={
                        key === 'elevationColors'
                          ? '海拔着色 · 固定25米细分；等高距只控制等高线'
                          : detail
                      }
                    >
                      {label}
                    </label>
                    {key === 'satellite' && settings.satellite && (
                      <p>
                        {usesSentinel(settings)
                          ? 'Sentinel-2 · 2025年合成 · 约10米'
                          : domestic ? '天地图地表影像' : detail}
                      </p>
                    )}
                    {key === 'outdoorContours' && settings.outdoorContours && (
                      <p>
                        {nativeMapAvailable
                          ? '放大后查看真实等高线；高程未加载处暂时留空。切回后恢复原图层显示。'
                          : '此模式仅由 Android 原生地图支持；网页不模拟绘制，也不生成虚假地形。'}
                      </p>
                    )}
                  </div>
                  {hasParameters && (
                    <button
                      type="button"
                      className="layer-parameters-toggle"
                      aria-label={`${label}显示参数`}
                      aria-expanded={expanded}
                      aria-controls={`${key}-parameters`}
                      onClick={() => setExpandedLayer(expanded ? null : key)}
                    >
                      参数
                      <ChevronRight size={12} aria-hidden="true" />
                    </button>
                  )}
                  <MapSwitch
                    inputId={`${key}-toggle`}
                    ariaLabelledBy={`${key}-label`}
                    label={null}
                    checked={Boolean(settings[key])}
                    onChange={(checked) => onChange({ [key]: checked })}
                    size="map"
                    className="layer-panel-switch"
                  />
                </div>
                {hasParameters && (
                  <div
                    id={`${key}-parameters`}
                    className="layer-parameters"
                    role="region"
                    aria-label={`${label}显示参数`}
                    hidden={!expanded}
                  >
                    {parameters(key)}
                  </div>
                )}
              </div>
            );
          },
        )}
        {tripsLayer && (
          <div className="layer-item" data-layer="trips">
            <div className="layer-row">
              <div className="layer-icon amber">
                <Plane size={18} />
              </div>
              <div className="layer-text">
                <label id="trips-label" htmlFor="trips-toggle" title="航班 · 高铁 · 普速火车 · 可长期常驻显示">
                  行程图层
                </label>
                {tripsLayer.visible && (
                  <p>
                    {tripsLayer.count > 0
                      ? `已常驻显示 ${tripsLayer.count} 条（航班/高铁/火车）`
                      : '暂无行程 · 点右侧「管理」同步日历或导入'}
                  </p>
                )}
              </div>
              <button
                type="button"
                className="layer-parameters-toggle"
                aria-label="管理行程图层"
                onClick={tripsLayer.onManage}
              >
                管理
                <ChevronRight size={12} aria-hidden="true" />
              </button>
              <MapSwitch
                inputId="trips-toggle"
                ariaLabelledBy="trips-label"
                label={null}
                checked={tripsLayer.visible}
                onChange={tripsLayer.onToggle}
                size="map"
                className="layer-panel-switch"
              />
            </div>
          </div>
        )}
      </div>
      <div className="layer-settings-actions">
        <details className="layer-help">
          <summary aria-label="图层说明与数据来源">说明与来源</summary>
          <ul>
            {ITEMS.map(({ key, label, detail }) => (
              <li key={key}>
                <b>{label}</b> · {detail}
              </li>
            ))}
          </ul>
          <p className="satellite-note" role="status">
            {domestic
              ? '底图与中文标注：天地图。道路吸附及区域外高程仍可能需要境外连接。'
              : 'EOX / Sentinel-2 · 2025 年合成，约10米。免账号，CC BY-NC-SA 4.0非商业使用；区域下载待接入。'}
          </p>
        </details>
      </div>
    </section>
  );
}
