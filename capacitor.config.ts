import type { CapacitorConfig } from '@capacitor/cli';

/*
 * The store apps (Android now, iOS later). They ship the bundle from `npm run build:app` (dist-app/);
 * the website is built separately with `npm run build`. See MOBILE.md.
 */
const config: CapacitorConfig = {
  appId: 'io.github.surikenz7.gymlog',
  appName: 'Gym Log',
  webDir: 'dist-app',
  backgroundColor: '#090909',
  plugins: {
    SplashScreen: {
      launchShowDuration: 0,
      backgroundColor: '#090909',
    },
    SystemBars: {
      // edge-to-edge like the iPhone app; insets come in as --safe-area-inset-* (see index.css)
      insetsHandling: 'css',
      initialViewportFitValueHint: 'cover',
      style: 'DARK',
    },
  },
};

export default config;
