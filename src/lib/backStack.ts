import { useEffect, useRef } from 'react';

/*
 * Things that the Android back button should close first (open sheets), newest on top.
 * On the website nothing reads this; it's a few bytes of bookkeeping.
 */
const stack: (() => void)[] = [];

/** While `open`, the back button calls `close` instead of leaving the page. */
export function useBackClose(open: boolean, close: () => void) {
  const ref = useRef(close);
  ref.current = close;
  useEffect(() => {
    if (!open) return;
    const f = () => ref.current();
    stack.push(f);
    return () => {
      const i = stack.lastIndexOf(f);
      if (i >= 0) stack.splice(i, 1);
    };
  }, [open]);
}

/** Closes the newest open sheet. Returns false if there was none. */
export function closeTopSheet(): boolean {
  const f = stack.pop();
  if (!f) return false;
  f();
  return true;
}
