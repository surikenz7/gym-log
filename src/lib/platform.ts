/*
 * Web (GitHub Pages PWA) or the store app (Capacitor)?
 *
 * `__NATIVE__` is fixed at build time: `npm run build` (the website) sets it to false, so every
 * app-only branch is dropped from the web bundle; `npm run build:app` sets it to true.
 * Which phone the app runs on comes from the Capacitor bridge at runtime.
 */
declare const __NATIVE__: boolean;

export const IS_NATIVE: boolean = __NATIVE__;

type Bridge = { getPlatform?: () => string };
const platform = (): string => (IS_NATIVE ? ((globalThis as { Capacitor?: Bridge }).Capacitor?.getPlatform?.() ?? 'web') : 'web');

export const isIosApp = () => platform() === 'ios';
export const isAndroidApp = () => platform() === 'android';

/** Running as an installed app: the store app, or the web app added to the Home Screen. */
export const isStandalone = () =>
  IS_NATIVE || matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
