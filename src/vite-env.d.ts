/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/react" />
declare const __APP_VERSION__: string;
/** one language's translations, English text → translation (scripts/vite-i18n-split.ts) */
declare module 'virtual:lang/*' {
  const dict: Record<string, string>;
  export default dict;
}
/** true in the store-app build (npm run build:app), false on the website */
declare const __NATIVE__: boolean;
