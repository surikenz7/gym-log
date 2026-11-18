import { App } from '@capacitor/app';
import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { t } from '../i18n';
import { getExercise, useLibrary } from '../lib/exercises';
import { confirmDialog } from '../state/dialog';
import { useSettings } from '../state/settings';
import { useWorkout } from '../state/workout';
import type { ActiveWorkout } from '../types';

/*
 * Store app only: the running workout on the lock screen, like Hevy. Android shows a notification
 * with a live clock (counting up during the workout, down during rest; on Android 16 also a chip in
 * the status bar). While the app is in the background, an alarm alerts you when the rest is over.
 * Native side: android/app/src/main/java/io/github/surikenz7/gymlog/WorkoutLivePlugin.java
 */
interface WorkoutLive {
  requestNotifications(): Promise<{ granted: boolean }>;
  update(o: Record<string, string | number | boolean | undefined>): Promise<void>;
  cancelAlarm(): Promise<void>;
  clear(): Promise<void>;
  wasOpened(): Promise<{ opened: boolean }>;
  exactAlarms(): Promise<{ allowed: boolean }>;
  openExactAlarmSettings(): Promise<void>;
  addListener(event: 'open', fn: () => void): Promise<PluginListenerHandle>;
}
const Live = registerPlugin<WorkoutLive>('WorkoutLive');

/** Android 12+: may the rest alert ring on the second? (Settings shows it; the first workout asks once.) */
export const exactAlarmsAllowed = () => Live.exactAlarms().then((r) => r.allowed).catch(() => true);
export const openExactAlarmSettings = () => Live.openExactAlarmSettings();

const ASKED_EXACT = 'gymlog-asked-exact-alarms';
async function askExactAlarmsOnce() {
  try {
    if (localStorage.getItem(ASKED_EXACT) || (await exactAlarmsAllowed())) return;
    localStorage.setItem(ASKED_EXACT, '1');
  } catch {
    return;
  }
  const ok = await confirmDialog(
    t('Rest alerts on the second?'),
    t('So the rest timer can alert you right on time while the phone is locked, turn on “Alarms & reminders” for Gym Log on the next screen.'),
    t('Allow'),
  );
  if (ok) void Live.openExactAlarmSettings();
}

const nameOf = (id: string) => useLibrary.getState().map[id]?.name ?? getExercise(id).name;

/** What's next: the first exercise with a set left to do. */
function nextUp(w: ActiveWorkout['workout']) {
  for (const e of w.exercises) {
    const left = e.sets.findIndex((s) => !s.done);
    if (left >= 0) return `${nameOf(e.exerciseId)} · ${t('Set {n} of {m}', { n: left + 1, m: e.sets.length })}`;
  }
  const done = w.exercises.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0);
  return w.exercises.length ? t('{n} sets done', { n: done }) : t('Add Exercise');
}

let background = false;
let lastKey = '';
let lastRestEnd = 0;

function sync(force = false) {
  const a = useWorkout.getState().active;
  const s = useSettings.getState();
  if (!a || s.lockScreen === false) {
    if (lastKey) void Live.clear();
    lastKey = '';
    lastRestEnd = 0;
    return;
  }
  const w = a.workout;
  const rest = a.rest && a.rest.endAt > Date.now() ? a.rest : null;
  const up = nextUp(w);
  const text = rest ? `${t('Rest')} · ${t('Next: {name}', { name: up })}` : up;
  // the rest was cut short (skipped / shortened): drop its alarm
  if (lastRestEnd && (!rest || rest.endAt < lastRestEnd) && lastRestEnd > Date.now() + 500) void Live.cancelAlarm();
  lastRestEnd = rest?.endAt ?? 0;
  const key = [w.name, w.start, text, rest?.endAt, background, s.sound].join('|');
  if (key === lastKey && !force) return;
  lastKey = key;
  void Live.update({
    title: w.name,
    text,
    startAt: w.start,
    restEndAt: rest?.endAt ?? 0,
    // in the foreground the app beeps itself
    alarm: background && !!rest,
    doneTitle: t('Rest complete — next set! 💪'),
    doneText: up,
    afterText: up,
    sound: s.sound,
    chLive: t('Workout in progress'),
    chRest: t('Rest timer'),
    chRestSilent: t('Rest timer (silent)'),
  });
}

export function initLiveWorkout() {
  let had = !!useWorkout.getState().active;
  useWorkout.subscribe((st, prev) => {
    if (st.active === prev.active) return;
    // first workout: ask for notification permission (Android 13+)
    if (st.active && !had)
      void Live.requestNotifications().then((r) => {
        sync(true);
        if (r.granted && useSettings.getState().lockScreen !== false) void askExactAlarmsOnce();
      });
    had = !!st.active;
    sync();
  });
  useSettings.subscribe((st, prev) => (st.lockScreen !== prev.lockScreen || st.sound !== prev.sound) && sync());
  void App.addListener('appStateChange', ({ isActive }) => {
    background = !isActive;
    if (isActive) void Live.cancelAlarm();
    sync();
  });
  // tapping the notification opens the workout
  const open = () => useWorkout.getState().active && useWorkout.getState().setOpen(true);
  void Live.addListener('open', open);
  void Live.wasOpened().then((r) => r.opened && open());
  sync(true);
}
