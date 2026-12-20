import type { Annotation } from '../annotations/data.ts';
import { sameAnnotation } from '../annotations/editorSession.ts';
import type { Guide } from './guides.ts';

export function changeGuidePin(saved: Guide, base: Annotation, next: Annotation | null): Guide {
  if (next && next.id !== base.id) throw new Error('攻略标记编号不匹配');

  const index = saved.preview.pins.findIndex(pin => pin.id === base.id);
  if (index < 0 || !sameAnnotation(saved.preview.pins[index], base)) {
    throw new Error('攻略标记已更改');
  }

  const pins = [...saved.preview.pins];
  if (next) pins[index] = next;
  else pins.splice(index, 1);
  return { ...saved, preview: { ...saved.preview, pins } };
}
