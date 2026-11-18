import { useState } from 'react';
import { IS_NATIVE } from './platform';

/*
 * Exercise pictures offline in the store app. The website's service worker caches them; the app
 * has no service worker, so every picture that loads once is copied into the same Cache Storage
 * ("Download all exercise images" in Settings fills it too), and when the network fails the
 * picture comes from there. On the website this does nothing.
 */
const CACHE = 'exercise-images-v2';
const usable = () => IS_NATIVE && 'caches' in globalThis;

function remember(url: string) {
  if (!usable()) return;
  void (async () => {
    const cache = await caches.open(CACHE);
    if (await cache.match(url)) return;
    // served from the WebView's HTTP cache: no second download
    const res = await fetch(url, { mode: 'cors' });
    if (res.ok) await cache.put(url, res);
  })().catch(() => {});
}

async function fromCache(url: string): Promise<string | null> {
  if (!usable()) return null;
  const res = await (await caches.open(CACHE)).match(url).catch(() => undefined);
  return res ? URL.createObjectURL(await res.blob()) : null;
}

/** `<img {...useCachedImg(url, onFail)} />`: src + onLoad/onError that fall back to the offline copy. */
export function useCachedImg(url: string, onFail?: () => void) {
  const [src, setSrc] = useState(url);
  const [tried, setTried] = useState(false);
  const [prev, setPrev] = useState(url);
  if (prev !== url) {
    setPrev(url);
    setSrc(url);
    setTried(false);
  }
  return {
    src,
    onLoad: () => src === url && remember(url),
    onError: () => {
      if (tried || !usable()) return onFail?.();
      setTried(true);
      void fromCache(url).then((u) => (u ? setSrc(u) : onFail?.()));
    },
  };
}
