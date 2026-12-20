import { useEffect, useRef, useState, type ReactNode } from 'react';
import { PinEditor, type PinEditorState } from '../annotations/PinEditor';
import type { Annotation } from '../annotations/data';
import { patchAnnotation, sameAnnotation } from '../annotations/editorSession';
import { readElevation } from '../terrain/elevation';
import type { Guide } from './guides';

// A saved guide owns a snapshot. Never create or replace a same-named ordinary marker.
export function GuidePinEditor({ guide, pin, onUpdate, actions, onShare, onClose, onBack }: {
  guide: Guide;
  pin: Annotation;
  onUpdate: (id: string, change: (guide: Guide) => Guide) => boolean;
  actions: ReactNode;
  onShare: (item: Annotation) => void;
  onClose: () => void;
  onBack: () => void;
}) {
  const base = useRef(pin);
  const current = useRef(pin);
  const [draft, setDraft] = useState(pin);
  const [error, setError] = useState('');
  const [reading, setReading] = useState(false);
  const lookup = useRef<AbortController | null>(null);
  useEffect(() => () => lookup.current?.abort(), []);
  function commit(remove = false) {
    const next = current.current;
    if (!remove && sameAnnotation(next, base.current)) return true;
    const ok = onUpdate(guide.id, saved => {
      const existing = saved.preview.pins.find(p => p.id === pin.id);
      if (!existing || !sameAnnotation(existing, base.current)) throw new Error('攻略标记已更改');
      const pins = remove ? saved.preview.pins.filter(p => p.id !== pin.id)
        : saved.preview.pins.map(p => p.id === pin.id ? next : p);
      return { ...saved, preview: { ...saved.preview, pins } };
    });
    if (ok) base.current = next;
    setError(ok ? '' : '未保存。请检查可用空间或重新打开已变更的攻略。');
    return ok;
  }
  const state: PinEditorState = {
    beginEdit: () => {}, cancelEdit: () => {}, rememberAttributes: () => {},
    selectionRequest: null, resolveSelection: () => {},
    dirty: !sameAnnotation(draft, base.current),
    edit: { base: base.current, draft }, reading, error,
    remove: () => commit(true),
    saveEdit: () => commit(),
    update: (_, patch) => {
      try {
        current.current = patchAnnotation(current.current, patch);
        setDraft(current.current);
        setError('');
        return true;
      } catch (e) {
        setError(e instanceof Error ? e.message : '请检查标记信息');
        return false;
      }
    },
    refreshElevation: async (id, coordinates) => {
      lookup.current?.abort();
      const controller = lookup.current = new AbortController();
      setReading(true);
      try {
        const value = await readElevation(...coordinates, AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]));
        if (controller.signal.aborted || current.current.coordinates.some((v,i) => v !== coordinates[i])) return;
        if (value === null) setError('未取得地面海拔，可重试。');
        else if (state.update(id, {groundElevation: Math.round(value * 100) / 100})) commit();
      } catch {
        if (!controller.signal.aborted) setError('地面海拔读取失败，可重试。');
      } finally {
        if (!controller.signal.aborted) setReading(false);
      }
    },
  };
  return <PinEditor state={state} item={draft} guideTitle={guide.title} onBackToGuide={onBack}
    pinActions={actions} onClose={onClose} onShare={onShare} />;
}
