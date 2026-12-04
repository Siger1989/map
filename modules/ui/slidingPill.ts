const TRACK_SELECTOR =
  '.route-modes, .route-summary-modes, .workbench-tags, .favorites-import-tabs, .industry-mode-tabs, .floating-navigation-controls__modes, .map-source-tabs, .sky-mode, .friends-tabs, .friends-chat-scopes, .comparison-layer-tabs, .measurement-tabs';

const ACTIVE_SELECTOR =
  '[aria-pressed="true"], [aria-selected="true"], [data-active="true"], [aria-current="true"], [aria-current="page"], .active';

const EXCLUDED_TAB_SELECTOR = '[data-collection-tab="region"], [data-collection-tab="regions"]';

const PILL_CLASS = 'neo-sliding-pill';

type PillRect = {
  x: number;
  y: number;
  w: number;
  h: number;
};

type TrackState = {
  pill: HTMLSpanElement;
  visible: boolean;
  rect: PillRect | null;
};

function isElement(value: unknown): value is Element {
  return typeof Element !== 'undefined' && value instanceof Element;
}

function isHtmlElement(value: unknown): value is HTMLElement {
  return typeof HTMLElement !== 'undefined' && value instanceof HTMLElement;
}

function findActiveButton(track: HTMLElement): HTMLElement | null {
  const { children } = track;
  for (let i = 0; i < children.length; i += 1) {
    const child = children[i];
    if (!isHtmlElement(child) || child.tagName !== 'BUTTON') continue;
    if (child.matches(EXCLUDED_TAB_SELECTOR)) continue;
    if (child.matches(ACTIVE_SELECTOR)) return child;
  }
  return null;
}

function measureButton(track: HTMLElement, active: HTMLElement): PillRect | null {
  const w = active.offsetWidth;
  const h = active.offsetHeight;
  if (!(w > 0 && h > 0)) return null;
  let x: number;
  let y: number;
  if (active.offsetParent === track) {
    x = active.offsetLeft;
    y = active.offsetTop;
  } else {
    const activeRect = active.getBoundingClientRect();
    const trackRect = track.getBoundingClientRect();
    x = activeRect.left - trackRect.left - track.clientLeft + track.scrollLeft;
    y = activeRect.top - trackRect.top - track.clientTop + track.scrollTop;
  }
  if (track.classList.contains('workbench-tags')) {
    return {
      x,
      y: y + 4,
      w,
      h: Math.max(0, h - 8),
    };
  }
  return { x, y, w, h };
}

function rectChanged(prev: PillRect | null, next: PillRect): boolean {
  return !prev || prev.x !== next.x || prev.y !== next.y || prev.w !== next.w || prev.h !== next.h;
}

function findExistingPill(track: HTMLElement): HTMLSpanElement | null {
  const { children } = track;
  for (let i = 0; i < children.length; i += 1) {
    const child = children[i];
    if (isHtmlElement(child) && child.classList.contains(PILL_CLASS)) {
      return child as HTMLSpanElement;
    }
  }
  return null;
}

function collectTracks(root: Document | Element): Set<HTMLElement> {
  const tracks = new Set<HTMLElement>();
  if (isElement(root) && isHtmlElement(root) && root.matches(TRACK_SELECTOR)) {
    tracks.add(root);
  }
  const matches = root.querySelectorAll(TRACK_SELECTOR);
  for (let i = 0; i < matches.length; i += 1) {
    const node = matches[i];
    if (isHtmlElement(node)) tracks.add(node);
  }
  return tracks;
}

function onlyPillMutations(records: MutationRecord[]): boolean {
  for (let i = 0; i < records.length; i += 1) {
    const record = records[i];
    if (record.type !== 'childList') return false;
    for (let j = 0; j < record.addedNodes.length; j += 1) {
      const node = record.addedNodes[j];
      if (!isHtmlElement(node) || !node.classList.contains(PILL_CLASS)) return false;
    }
    for (let j = 0; j < record.removedNodes.length; j += 1) {
      const node = record.removedNodes[j];
      if (!isHtmlElement(node) || !node.classList.contains(PILL_CLASS)) return false;
    }
  }
  return true;
}

/**
 * Installs shared sliding pill indicators across horizontal segmented/tab tracks.
 * Appends `<span class="neo-sliding-pill" aria-hidden="true">` as the last child
 * so `:first-child` rules and tab drag-reordering remain intact.
 */
export function installSlidingPillIndicators(root: Document | Element = document): () => void {
  const states = new WeakMap<HTMLElement, TrackState>();
  const managedTracks = new Set<HTMLElement>();
  const observedTracks = new WeakSet<HTMLElement>();

  const media =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null;

  let disposed = false;
  let rafId: number | null = null;

  const resizeObserver =
    typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => {
          scheduleSync();
        })
      : null;

  const ensureTrack = (track: HTMLElement): TrackState => {
    track.dataset.neoSlidingTrack = 'true';
    managedTracks.add(track);
    if (resizeObserver && !observedTracks.has(track)) {
      observedTracks.add(track);
      resizeObserver.observe(track);
    }

    let state = states.get(track);
    if (!state) {
      const doc = track.ownerDocument ?? document;
      const existing = findExistingPill(track);
      const pill = existing ?? doc.createElement('span');
      pill.className = PILL_CLASS;
      pill.setAttribute('aria-hidden', 'true');
      pill.dataset.visible = 'false';
      pill.dataset.glide = 'false';
      state = { pill, visible: false, rect: null };
      states.set(track, state);
    }

    // Keep the pill appended as the last child to preserve button:first-child styling.
    if (state.pill.parentElement !== track || track.lastElementChild !== state.pill) {
      track.appendChild(state.pill);
    }
    return state;
  };

  const cleanupTrack = (track: HTMLElement) => {
    const state = states.get(track);
    state?.pill.remove();
    states.delete(track);
    managedTracks.delete(track);
    if (resizeObserver && observedTracks.has(track)) {
      resizeObserver.unobserve(track);
      observedTracks.delete(track);
    }
    delete track.dataset.neoSlidingTrack;
    delete track.dataset.neoSlidingActive;
  };

  const syncTrack = (track: HTMLElement, reducedMotion: boolean) => {
    const state = ensureTrack(track);
    const active = findActiveButton(track);
    const nextRect = active ? measureButton(track, active) : null;

    if (!nextRect) {
      state.pill.dataset.glide = 'false';
      state.pill.dataset.visible = 'false';
      track.dataset.neoSlidingActive = 'false';
      state.visible = false;
      state.rect = null;
      return;
    }

    const glide = !reducedMotion && state.visible && rectChanged(state.rect, nextRect);
    state.pill.style.transform = `translate3d(${nextRect.x}px, ${nextRect.y}px, 0)`;
    state.pill.style.width = `${nextRect.w}px`;
    state.pill.style.height = `${nextRect.h}px`;
    state.pill.dataset.glide = glide ? 'true' : 'false';
    state.pill.dataset.visible = 'true';
    track.dataset.neoSlidingActive = 'true';
    state.visible = true;
    state.rect = nextRect;
  };

  const syncAll = () => {
    if (disposed) return;
    const reducedMotion = Boolean(media?.matches);
    const currentTracks = collectTracks(root);

    managedTracks.forEach((track) => {
      if (!currentTracks.has(track)) {
        cleanupTrack(track);
      }
    });

    currentTracks.forEach((track) => {
      syncTrack(track, reducedMotion);
    });
  };

  const scheduleSync = () => {
    if (disposed || rafId !== null) return;
    if (typeof requestAnimationFrame !== 'function') {
      syncAll();
      return;
    }
    rafId = requestAnimationFrame(() => {
      rafId = null;
      syncAll();
    });
  };

  const onReducedMotionChange = () => {
    if (media?.matches) {
      managedTracks.forEach((track) => {
        const state = states.get(track);
        if (state) state.pill.dataset.glide = 'false';
      });
    }
    scheduleSync();
  };

  const observeTarget =
    isElement(root) ? root : root.body ?? root.documentElement ?? root;

  const mutationObserver =
    typeof MutationObserver !== 'undefined'
      ? new MutationObserver((records) => {
          if (onlyPillMutations(records)) return;
          scheduleSync();
        })
      : null;

  mutationObserver?.observe(observeTarget, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['aria-pressed', 'aria-selected', 'data-active', 'aria-current', 'class'],
  });

  media?.addEventListener?.('change', onReducedMotionChange);
  syncAll();

  return () => {
    disposed = true;
    if (rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    mutationObserver?.disconnect();
    resizeObserver?.disconnect();
    media?.removeEventListener?.('change', onReducedMotionChange);
    Array.from(managedTracks).forEach(cleanupTrack);
  };
}
