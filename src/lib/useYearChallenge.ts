import { useMemo } from 'react';
import { useSettings } from '../state/settings';
import { getExercise, useLibrary } from './exercises';
import { useAllWorkouts } from './hooks';
import { addManual, computeYc, workoutPushUps, type YcState } from './yearChallenge';
import { useNow } from '../components/ui';

/** Today's state of the year push-up challenge, or null when not enrolled (undefined while loading). */
export function useYc(): YcState | null | undefined {
  const c = useSettings((s) => s.yearChallenge);
  const workouts = useAllWorkouts();
  const lib = useLibrary((s) => s.map);
  // re-check every minute so the day rolls over at midnight
  const minute = Math.floor(useNow(60_000) / 60_000);
  const day = new Date(minute * 60_000).toDateString();
  return useMemo(() => {
    if (!c) return null;
    if (!workouts) return undefined;
    return computeYc(c, workoutPushUps(workouts, c.year, (id) => getExercise(id).name));
  }, [c, workouts, lib, day]);
}

/** Adds push-ups by hand to a day (negative = take back). False if the rule doesn't allow it. */
export function addPushUps(day: number, n: number): boolean {
  const s = useSettings.getState();
  if (!s.yearChallenge) return false;
  const next = addManual(s.yearChallenge, day, n);
  if (!next) return false;
  s.update({ yearChallenge: next });
  return true;
}
