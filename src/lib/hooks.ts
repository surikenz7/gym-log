import { liveQuery } from 'dexie';
import { useMemo } from 'react';
import { create } from 'zustand';
import { db } from '../db/db';
import type { ExerciseType, WSet, Workout } from '../types';
import { exerciseRanks, STANDARDS } from './ranks';
import { exerciseBests, type Bests } from './stats';
import { useRankCtx } from './useProgress';

/*
 * The whole workout history, read from the database ONCE per change and shared by every screen.
 * (Each screen used to run its own query: a dozen full reads of every workout, photos included,
 * after each save, which froze the app with a long history.) Don't mutate the array or its items.
 */
const useWorkoutsStore = create<{ list?: Workout[] }>(() => ({}));
let watching = false;
function watch() {
  if (watching) return;
  watching = true;
  liveQuery(() => db.workouts.orderBy('start').reverse().toArray()).subscribe({
    next: (list) => useWorkoutsStore.setState({ list }),
    error: (e) => console.error('workouts query failed', e),
  });
}

/** Every saved workout, newest first (undefined while loading). */
export function useAllWorkouts(): Workout[] | undefined {
  watch();
  return useWorkoutsStore((s) => s.list);
}

/** Saved workouts that contain an exercise, newest first. */
function useWorkoutsWith(exerciseId: string, excludeId?: string) {
  const all = useAllWorkouts();
  return useMemo(() => all?.filter((w) => w.id !== excludeId && w.exerciseIds.includes(exerciseId)), [all, exerciseId, excludeId]);
}

/** Sets from the most recent workout containing `exerciseId` (excluding `excludeId`). */
export function usePreviousSets(exerciseId: string, excludeId?: string): WSet[] {
  const ws = useWorkoutsWith(exerciseId, excludeId);
  return useMemo(() => {
    const last = ws?.[0];
    return last ? last.exercises.filter((e) => e.exerciseId === exerciseId).flatMap((e) => e.sets) : [];
  }, [ws, exerciseId]);
}

export async function previousSets(exerciseId: string): Promise<WSet[]> {
  const ws = await db.workouts.where('exerciseIds').equals(exerciseId).toArray();
  const last = ws.sort((a, b) => b.start - a.start)[0];
  return last ? last.exercises.filter((e) => e.exerciseId === exerciseId).flatMap((e) => e.sets) : [];
}

/** All-time bests for an exercise from saved workouts (excluding the running one). */
export function useHistoryBests(exerciseId: string, type: ExerciseType, excludeId?: string): Bests | undefined {
  const ws = useWorkoutsWith(exerciseId, excludeId);
  return useMemo(() => (excludeId && ws ? exerciseBests(ws, exerciseId, type) : undefined), [ws, exerciseId, type, excludeId]);
}

/** Best rank score for an exercise from saved workouts (excluding the running one). */
export function useHistoryRank(exerciseId: string, excludeId?: string) {
  const ctx = useRankCtx();
  const ws = useWorkoutsWith(exerciseId, excludeId);
  const score = useMemo(() => {
    if (!ctx || !STANDARDS[exerciseId] || !ws) return ctx === undefined ? undefined : null;
    return exerciseRanks(ws, ctx).get(exerciseId)?.score ?? null;
  }, [ws, ctx, exerciseId]);
  return { ctx, score };
}
