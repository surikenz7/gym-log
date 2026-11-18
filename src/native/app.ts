import { SystemBars, SystemBarsStyle } from '@capacitor/core';
import { App } from '@capacitor/app';
import { useStoryUI } from '../cloud/storyStore';
import { DOCK_TABS } from '../components/Dock';
import { closeTopSheet } from '../lib/backStack';
import { useDialog } from '../state/dialog';
import { useSettings } from '../state/settings';
import { useWorkout } from '../state/workout';
import { initAutoBackup } from './backup';
import { initLiveWorkout } from './live';

/*
 * Store-app only (loaded from main.tsx when IS_NATIVE; never part of the website bundle):
 * status bar colours that follow the theme, the Android back button, the workout on the lock
 * screen and automatic backups.
 */

function syncStatusBar() {
  const apply = (mode: string | undefined) =>
    void SystemBars.setStyle({ style: mode === 'light' ? SystemBarsStyle.Light : SystemBarsStyle.Dark }).catch(() => {});
  apply(useSettings.getState().mode);
  useSettings.subscribe((s, prev) => s.mode !== prev.mode && apply(s.mode));
}

const path = () => location.hash.replace(/^#/, '').split('?')[0] || '/';

/** Back closes whatever is on top: a dialog, a sheet, a story, the open workout, then the page. */
function backButton() {
  void App.addListener('backButton', () => {
    const dialog = useDialog.getState();
    if (dialog.current) return dialog.close(null);
    if (closeTopSheet()) return;
    const story = useStoryUI.getState();
    if (story.viewer || story.editor) return useStoryUI.setState({ viewer: null, editor: false });
    const w = useWorkout.getState();
    if (w.open) return w.setOpen(false);
    const p = path();
    if (!DOCK_TABS.some((t) => t.to === p)) return history.back();
    if (p !== '/') return void (location.hash = '/');
    void App.minimizeApp();
  });
}

export function initNative() {
  syncStatusBar();
  backButton();
  initLiveWorkout();
  initAutoBackup();
}
