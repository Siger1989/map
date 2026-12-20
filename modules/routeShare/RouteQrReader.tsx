import { useState } from 'react';
import { saveGuide, type Guide } from '../aiTrip/guides';
import { GUIDE_QR_PREFIX, makeGuideQr, readGuideQr } from '../aiTrip/guideQr';
import { useRouteDialogFocus } from '../tracks/useRouteDialogFocus';
import { X } from 'lucide-react';
import { QrCamera } from '../mapSources/QrCamera';
import { readQr } from '../mapSources/qr';
import { readRouteQr, qrAccuracy, qrDistance } from './qrCodec';
import { qrTransfer } from './qrImport';
import { mergeData } from '../outdoor/exchange';
import { formatDistance, TRAVEL_MODES } from '../navigation/types';
import type { ManualTrack } from '../tracks/drawing';
import '../mapSources/mapSources.css';
import './routeShare.css';
function parseCode(text: string) {
  return text.startsWith(GUIDE_QR_PREFIX) ? {...readGuideQr(text), text} : readRouteQr(text);
}

export function RouteQrReader({
  initial,
  guides = [],
  onLoaded,
  onGuideLoaded,
  onClose,
}: {
  initial?: string;
  guides?: Guide[];
  onGuideLoaded: (guide: Guide) => void;
  onLoaded: (track: ManualTrack) => void;
  onClose: () => void;
}) {
  const parseInitial = () => {
    try {
      return initial ? parseCode(initial) : null;
    } catch {
      return null;
    }
  };
  const dialog = useRouteDialogFocus(onClose);
  const [result, setData] = useState<ReturnType<typeof parseCode> | null>(parseInitial),
    [camera, setCamera] = useState(false),
    [error, setError] = useState(
      initial && !result ? '二维码已损坏或格式不受支持' : '',
    ),
    [busy, setBusy] = useState(false);
  const guide = result && 'draft' in result ? result : null;
  const data = result && 'segments' in result ? result : null;
  const read = (text: string) => {
    setCamera(false);
    setError('');
    try {
      setData(parseCode(text));
    } catch (e) {
      setData(null);
      setError(e instanceof Error ? e.message : '二维码不可用');
    }
  };
  const load = () => {
    try {
      if (guide) {
        // Older guides and uncompressed originals have different local metadata.
        // Compare their share payloads before creating a second, lossy copy.
        const original = guides.find(item => {
          if (item.mode !== guide.draft.mode || item.title !== guide.draft.title) return false;
          try { return makeGuideQr(item).text === guide.text; }
          catch { return false; }
        });
        onGuideLoaded(original ?? saveGuide(guide.draft));
        return;
      }
      if (!data) return;
      const value = qrTransfer(data);
      mergeData(value.transfer);
      onLoaded(value.track);
    } catch (e) {
      setError(e instanceof Error ? e.message : '内容未载入');
    }
  };
  return (
    <div className="route-dialog-backdrop share-reader-backdrop" data-native-map-ui>
      <section ref={dialog}
        className="route-dialog route-share share-reader glass"
        role="dialog"
        aria-modal="true"
        aria-label="扫码导入攻略或路线"
      >
        <header>
          <strong>{guide ? '导入攻略' : data ? '载入路线' : '扫码导入攻略或路线'}</strong>
          <button type="button" className="ui-panel-close" aria-label="关闭" onClick={onClose}><X size={18} /></button>
        </header>
        {camera ? (
          <QrCamera
            label="对准山兔攻略或路线二维码"
            onRead={read}
            onClose={() => setCamera(false)}
          />
        ) : (
          <>
            <div className="route-share-actions">
              <button type="button" className="is-primary" disabled={busy} onClick={() => {setData(null);setError('');setCamera(true);}}>打开相机扫码</button>
              <label className="route-qr-file">
                {busy ? '识别中…' : '识别分享图片'}
                <input
                  type="file"
                  accept="image/*"
                  aria-label="选择攻略或路线二维码图片"
                  disabled={busy}
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (!f) return;
                    setData(null);
                    setBusy(true);
                    setError('');
                    try {
                      read(await readQr(f));
                    } catch (err) {
                      setError(
                        err instanceof Error ? err.message : '图片读取失败',
                      );
                    } finally {
                      setBusy(false);
                    }
                  }}
                />
              </label>
            </div>
            {guide && (
              <div className="guide-import-preview">
                <strong>{guide.draft.title}</strong>
                <p>{guide.draft.preview.pins.length} 站 · {guide.draft.preview.lines.length} 条路线
                  {guide.draft.preview.areas?.length ? ' · ' + guide.draft.preview.areas.length + ' 个区域' : ''}
                  {guide.draft.pending.length ? ' · ' + guide.draft.pending.length + ' 处待确认' : ''}
                </p>
                <p>{guide.draft.preview.pins.map(p => p.name).join(' → ') || guide.draft.body.slice(0,180)}</p>
                {guide.note && <p>{guide.note}</p>}
                <button type="button" className="route-primary" onClick={load}>收藏并查看攻略</button>
              </div>
            )}
            {data && (
              <>
                <p>
                  <strong>{data.name}</strong>
                </p>
                <p>
                  {TRAVEL_MODES.find((m) => m.id === data.mode)?.label} ·
                  扫码线形 {formatDistance(qrDistance(data))} ·{' '}
                  {data.stops.length} 个地点
                </p>
                <p>
                  起点：{data.stops[0].name}
                  <br />
                  {data.stops.length > 1
                    ? `终点：${data.stops.at(-1)!.name}`
                    : '终点未指定，载入后可在线路上选择'}
                </p>
                <p>{qrAccuracy(data)}</p>
                <p>
                  载入为本机轨迹，先看全程、线路数据与海拔图。需要时再点导航。
                </p>
                <button className="route-primary" onClick={load}>
                  载入轨迹并查看详情
                </button>
              </>
            )}
            {error && (
              <p role="alert" className="route-error">
                {error}
              </p>
            )}
          </>
        )}
      </section>
    </div>
  );
}
