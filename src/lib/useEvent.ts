import { useMemo } from 'react';
import { getExercise, typeOf, useLibrary } from './exercises';
import { useAllWorkouts } from './hooks';
import { useNow } from '../components/ui';
import { activeEvent, completedEvents, eventProgress, previewEvent, type EventProgress, type HolidayEvent } from './events';

export const eventCtx = { typeOf, muscleOf: (id: string) => getExercise(id).muscle, nameOf: (id: string) => getExercise(id).name };

/** The running holiday event (checked every minute), or null. */
export function useActiveEvent(): HolidayEvent | null {
  const hour = Math.floor(useNow(60_000) / 3600e3);
  return useMemo(() => activeEvent(new Date(), previewEvent()), [hour]);
}

/** The running event with your progress on its challenges. */
export function useEventProgress(): EventProgress | null {
  const ev = useActiveEvent();
  const workouts = useAllWorkouts();
  const lib = useLibrary((s) => s.map);
  return useMemo(() => (ev && workouts ? eventProgress(ev, workouts, eventCtx) : null), [ev, workouts, lib]);
}

/** Every event challenge you've finished so far (for XP and limited decorations; previews never count). */
export function useCompletedEvents(): EventProgress[] {
  const workouts = useAllWorkouts();
  const lib = useLibrary((s) => s.map);
  const day = Math.floor(useNow(60_000) / 864e5);
  return useMemo(() => (workouts ? completedEvents(workouts, eventCtx) : []), [workouts, lib, day]);
}
