import { useEffect, type RefObject } from 'react';

/*
 * Animated SVGs (SMIL: avatar decorations, rank-badge shine) are redrawn on the main thread every
 * frame, which made scrolling stutter on iPhone with a feed full of them. Each one registers here
 * and is paused while anything scrolls or the tab pager moves, and whenever it is off screen.
 */
const live = new Set<SVGSVGElement>();
const onScreen = new WeakMap<Element, boolean>();
let busy = false;
let timer = 0;
let io: IntersectionObserver | null = null;

function apply(el: SVGSVGElement) {
  const run = !busy && onScreen.get(el) !== false && document.visibilityState === 'visible';
  try {
    if (run) el.unpauseAnimations();
    else el.pauseAnimations();
  } catch {
    /* not supported */
  }
}
const applyAll = () => live.forEach(apply);

/** Marks the page as moving (scroll / swipe); animations resume a moment after it stops. */
export function setMoving() {
  if (!busy) {
    busy = true;
    document.documentElement.classList.add('is-moving');
    applyAll();
  }
  clearTimeout(timer);
  timer = window.setTimeout(() => {
    busy = false;
    document.documentElement.classList.remove('is-moving');
    applyAll();
  }, 200);
}

function init() {
  if (io) return;
  io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      onScreen.set(e.target, e.isIntersecting);
      apply(e.target as SVGSVGElement);
    }
  });
  // scroll events don't bubble, but a capturing listener on the document sees every scroller
  document.addEventListener('scroll', setMoving, { capture: true, passive: true });
  document.addEventListener('visibilitychange', applyAll);
}

/** Pauses this SVG's animations while scrolling / off screen. */
export function usePausable(ref: RefObject<SVGSVGElement | null>, active = true) {
  useEffect(() => {
    const el = ref.current;
    if (!el || !active) return;
    init();
    live.add(el);
    io!.observe(el);
    apply(el);
    return () => {
      live.delete(el);
      io?.unobserve(el);
    };
  }, [active]);
}
