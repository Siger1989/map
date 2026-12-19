const SELECTABLE_SELECTOR = [
  'input',
  'textarea',
  '[contenteditable="true"]',
  '.route-endpoint-value',
  '.friends-code code',
  '[data-selectable="true"]',
].join(',');

/** True when an event target lives inside an editable field or explicitly copyable text node. */
export function isAllowedTextSelectionTarget(target: EventTarget | null): boolean {
  if (!target) return false;
  const node = target as { nodeType?: number; parentElement?: Element | null; closest?: (selector: string) => Element | null };
  const element = typeof node.closest === 'function' ? (node as unknown as Element) : node.parentElement ?? null;
  if (!element || typeof element.closest !== 'function') return false;
  return element.closest(SELECTABLE_SELECTOR) !== null;
}

/**
 * Prevents Android WebView / mobile browsers from triggering webpage-like text
 * highlight & copy handles when long-pressing or dragging on app UI chrome,
 * while preserving normal text selection inside inputs and copyable values.
 */
export function installUiTextSelectionGuard(doc: Document = document): () => void {
  const onSelectStart = (event: Event) => {
    if (!isAllowedTextSelectionTarget(event.target)) {
      event.preventDefault();
    }
  };
  doc.addEventListener('selectstart', onSelectStart, true);
  return () => {
    doc.removeEventListener('selectstart', onSelectStart, true);
  };
}
