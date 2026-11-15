import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo } from 'react';
import { create } from 'zustand';
import { db } from '../db/db';
import { useSettings } from '../state/settings';
import type { Workout } from '../types';
import { typeOf, useLibrary } from './exercises';
import { useAllWorkouts } from './hooks';
import { computeJourney, withBonusXp, type Journey } from './progress';
import { bodyweightTimeline, exerciseRanks, groupRanks, loadFactor, overallScore, type RankCtx } from './ranks';

/** undefined while loading, null when sex or bodyweight hasn't been set yet. */
export function useRankCtx(): RankCtx | null | undefined {
  const sex = useSettings((s) => s.sex);
  const measures = useLiveQuery(() => db.measures.toArray(), []);
  const lib = useLibrary((s) => s.map);
  return useMemo(() => {
    if (!measures) return undefined;
    // like Liftoff, every set is scored at your current bodyweight, so updating it re-ranks you
    const latest = bodyweightTimeline(measures)?.(Infinity);
    const factor = (id: string) => (lib[id] ? loadFactor(lib[id]) : 1);
    return sex && latest ? { sex, bwAt: () => latest, factor } : null;
  }, [sex, measures, lib]);
}

export function useLatestBodyweight(): number | null | undefined {
  return useLiveQuery(async () => {
    const all = await db.measures.orderBy('date').reverse().toArray();
    return all.find((m) => m.weight)?.weight ?? null;
  }, []);
}

export function computeRanks(workouts: Workout[], ctx: RankCtx) {
  const exercises = exerciseRanks(workouts, ctx);
  const groups = groupRanks(exercises);
  return { exercises, groups, overall: overallScore(groups) };
}

interface RankState {
  ctx: RankCtx | null | undefined;
  data: ReturnType<typeof computeRanks> | null;
  /** the workouts `data` was computed from */
  from: Workout[] | null;
  loading: boolean;
}

/** Ranks are computed once (by <RankSync/>) and shared, so any exercise name can show its rank cheaply. */
const useRankStore = create<RankState>(() => ({ ctx: undefined, data: null, from: null, loading: true }));

const useJourneyStore = create<{ journey: Journey | null }>(() => ({ journey: null }));

/** Computes ranks and XP/trophies once per data change and shares them with every screen. */
export function RankSync() {
  const ctx = useRankCtx();
  const workouts = useAllWorkouts();
  useEffect(() => {
    useRankStore.setState({ ctx, data: ctx && workouts ? computeRanks(workouts, ctx) : null, from: workouts ?? null, loading: ctx === undefined || !workouts });
  }, [ctx, workouts]);
  const base = useMemo(() => (workouts ? computeJourney(workouts, typeOf) : null), [workouts]);
  const xpLog = useSettings((s) => s.xpLog);
  useEffect(() => {
    if (base && workouts) useJourneyStore.setState({ journey: withBonusXp(base, workouts, xpLog ?? []) });
  }, [base, xpLog]);
  return null;
}

export function useRanks() {
  return useRankStore();
}

/** Best rank score of one exercise from saved workouts, or null. */
export function useExerciseScore(exerciseId: string) {
  return useRankStore((s) => s.data?.exercises.get(exerciseId)?.score ?? null);
}

export function useJourney() {
  return useJourneyStore((s) => s.journey);
}
