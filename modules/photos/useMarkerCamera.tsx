import { useEffect, useRef, useState } from 'react';
import type { Annotation } from '../annotations/data';
import { readPhoto, type PhotoDraft } from './import';
import { markerPhoto } from './association';
import { PHOTO_ACCEPT } from './selection';
import type { TripPhoto } from './storage';
import { macCapturePhoto } from '../platform/macNative';

/** Keep the captured marker identity frozen while the external camera is foreground. */
export function useMarkerCamera(save: (photos: TripPhoto[]) => Promise<void>) {
  const input = useRef<HTMLInputElement>(null),
    importInput = useRef<HTMLInputElement>(null),
    target = useRef<{ marker: Annotation; time: number } | null>(null);
  const pending = useRef<{
    file: File;
    marker: Annotation;
    time: number;
    draft?: PhotoDraft;
  } | null>(null);
  const working = useRef(false);
  const [pendingPreview, setPendingPreview] = useState<{ markerId: string; url: string; name: string } | null>(null);
  useEffect(() => () => {
    if (pendingPreview) URL.revokeObjectURL(pendingPreview.url);
  }, [pendingPreview]);
  const [busy, setBusy] = useState(false),
    [status, setStatus] = useState(''),
    [markerId, setMarkerId] = useState(''),
    [retry, setRetry] = useState(false);
  const persist = async () => {
    const request = pending.current;
    if (!request || working.current) return;
    working.current = true;
    setBusy(true);
    setRetry(false);
    setStatus('正在保存照片…');
    try {
      request.draft ??= await readPhoto(request.file, setStatus, preview => {
        setPendingPreview({ markerId: request.marker.id, url: URL.createObjectURL(preview), name: request.file.name });
      });
      setStatus('正在写入本机存储…');
      await save([markerPhoto(request.draft, request.marker, request.time)]);
      pending.current = null;
      setPendingPreview(null);
      setStatus('照片已保存到这个标记点');
    } catch (e) {
      setRetry(true);
      setStatus(e instanceof Error ? e.message : '照片尚未保存，请重试');
    } finally {
      working.current = false;
      setBusy(false);
    }
  };
  return {
    busy,
    status,
    markerId,
    pendingPreview,
    retry,
    onRetry: () => void persist(),
    capture: (marker: Annotation) => {
      if (busy) return;
      target.current = { marker: structuredClone(marker), time: Date.now() };
      setMarkerId(marker.id);
      setStatus('');
      setRetry(false);
      if (window.ShantuMac?.version === 1) {
        setBusy(true);
        setStatus('正在打开 macOS 相机…');
        void macCapturePhoto().then(({ file }) => {
          pending.current = { file, ...(target.current ?? { marker: structuredClone(marker), time: Date.now() }) };
          return persist();
        }).catch(error => {
          setStatus(error instanceof Error && error.name === 'AbortError'
            ? '已取消拍摄'
            : error instanceof Error ? error.message : '相机拍摄失败');
        }).finally(() => setBusy(false));
        return;
      }
      if (input.current) {
        input.current.value = '';
        input.current.click();
      }
    },
    importPhoto: (marker: Annotation) => {
      if (busy) return;
      target.current = { marker: structuredClone(marker), time: Date.now() };
      setMarkerId(marker.id);
      setStatus('');
      setRetry(false);
      if (importInput.current) {
        importInput.current.value = '';
        importInput.current.click();
      }
    },
    input: (
      <>
      <input
        ref={input}
        hidden
        type="file"
        accept="image/jpeg"
        capture="environment"
        aria-label="拍摄标记点照片"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0],
            request = target.current;
          event.currentTarget.value = '';
          if (!file || !request) return;
          pending.current = { file, ...request };
          void persist();
        }}
      />
      <input
        ref={importInput}
        hidden
        type="file"
        accept={PHOTO_ACCEPT}
        aria-label="导入标记点照片"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0],
            request = target.current;
          event.currentTarget.value = '';
          if (!file || !request) return;
          pending.current = { file, ...request };
          void persist();
        }}
      />
      </>
    ),
  };
}
