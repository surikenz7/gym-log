import { describe, expect, it } from 'vitest';
import { duelOutcome, duelScores, type PeriodStats } from '../lib/compete';
import { computeJourney, withBonusXp, xpBetween } from '../lib/progress';
import type { Workout } from '../types';

const st = (n: number, pts: number): PeriodStats => ({ id: '2026-W46', n, v: pts * 50, s: n * 15, pts });

describe('battles', () => {
  const d = { members: ['a', 'b'], kind: 'pts' as const, base: { a: 100, b: 40 } };
  it('counts only what each did after the challenge', () => {
    expect(duelScores(d, { a: st(3, 160), b: st(2, 140) })).toEqual({ a: 60, b: 100 });
    expect(duelScores(d, { a: null, b: st(1, 20) })).toEqual({ a: 0, b: 0 });
  });
  it('uses the final numbers once settled', () => {
    expect(duelScores({ ...d, final: { a: 5, b: 9 } }, { a: st(9, 999), b: null })).toEqual({ a: 5, b: 9 });
  });
  it('decides win, loss and draw', () => {
    expect(duelOutcome({ a: 3, b: 1 }, 'a', 'b')).toBe('win');
    expect(duelOutcome({ a: 3, b: 1 }, 'b', 'a')).toBe('loss');
    expect(duelOutcome({ a: 2, b: 2 }, 'a', 'b')).toBe('draw');
  });
});

describe('bonus XP', () => {
  const w = (id: string, start: number): Workout => ({ id, name: id, start, end: start + 3600e3, exerciseIds: [], exercises: [] });
  const ws = [w('w1', 1000), w('w2', 5000)];
  const j = computeJourney(ws, () => 'weight_reps');
  it('adds awards to the total and to later workouts’ starting XP', () => {
    const b = withBonusXp(j, ws, [{ id: 'wc:x', xp: 100, label: 'x', at: 2000 }]);
    expect(b.xp).toBe(j.xp + 100);
    expect(b.bonusXp).toBe(100);
    expect(b.byWorkout.get('w1')!.xpBefore).toBe(j.byWorkout.get('w1')!.xpBefore);
    expect(b.byWorkout.get('w2')!.xpBefore).toBe(j.byWorkout.get('w2')!.xpBefore + 100);
  });
  it('sums XP in a period', () => {
    const log = [{ id: 'a', xp: 100, label: 'x', at: 2000 }, { id: 'b', xp: 50, label: 'x', at: 9000 }];
    expect(xpBetween(j, ws, log, 0, 6000)).toBe(j.byWorkout.get('w1')!.xp + j.byWorkout.get('w2')!.xp + 100);
    expect(xpBetween(j, ws, log, 6000, 10000)).toBe(50);
  });
});
