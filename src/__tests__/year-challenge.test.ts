import { describe, expect, it } from 'vitest';
import type { Workout } from '../types';
import { addManual, behindBy, computeYc, firstDay, isPushUp, joinYear, mergeYc, workoutPushUps, yearTotal, type YearChallenge } from '../lib/yearChallenge';

const yc = (rule: YearChallenge['rule'] = 'catchup', joinedAt = +new Date(2026, 11, 20)): YearChallenge => ({ year: 2027, rule, joinedAt, manual: {} });
const at = (m: number, d: number, h = 12) => new Date(2027, m, d, h);

describe('year push-up challenge', () => {
  it('knows the year total and who joins which year', () => {
    expect(yearTotal(2027)).toBe(66795);
    expect(yearTotal(2028)).toBe(67161);
    expect(joinYear(new Date(2026, 11, 24))).toBe(2027);
    expect(joinYear(new Date(2027, 2, 3))).toBe(2027);
    expect(firstDay(yc())).toBe(1);
    expect(firstDay(yc('catchup', +at(1, 1)))).toBe(32);
  });

  it('recognises push-up exercises', () => {
    for (const n of ['Push Up', 'Push-Up Wide', 'Pushups (Close and Wide Hand Positions)', 'Decline Push-Up', 'Kliky']) expect(isPushUp(n), n).toBe(true);
    for (const n of ['Push Press', 'Bench Press', 'Pull Up']) expect(isPushUp(n), n).toBe(false);
  });

  it('counts finished push-up sets from workouts on their day', () => {
    const w = {
      id: 'w',
      start: +at(0, 2),
      exercises: [
        { exerciseId: 'Pushups', sets: [{ id: 'a', done: true, reps: 2 }, { id: 'b', done: false, reps: 50 }, { id: 'c', done: true, reps: 9, type: 'warmup' }] },
        { exerciseId: 'Bench', sets: [{ id: 'd', done: true, reps: 10 }] },
      ],
    } as unknown as Workout;
    const m = workoutPushUps([w], 2027, (id) => (id === 'Pushups' ? 'Push Up' : 'Bench Press'));
    expect(m.get(2)).toBe(2);
  });

  it('marks days done, missed, caught up and keeps the streak', () => {
    let c = yc();
    const now = at(0, 5);
    // day 1 and 2 on time, day 3 missed, day 4 caught up later, day 5 (today) half done
    c = { ...c, manual: { 1: { n: 1 }, 2: { n: 2 }, 4: { n: 1, l: 3 }, 5: { n: 3 } } };
    const s = computeYc(c, new Map(), now);
    expect(s.days.slice(0, 5).map((d) => d.status)).toEqual(['done', 'done', 'missed', 'caught', 'today']);
    expect(s.streak).toBe(0);
    expect(s.best).toBe(2);
    expect(s.total).toBe(1 + 2 + 4 + 3);
    expect(s.days[5].status).toBe('future');
    expect(behindBy(s)).toBe(3); // day 3; today doesn't count yet

    const hard = computeYc({ ...c, rule: 'hardcore' }, new Map(), now);
    expect(hard.days[3].status).toBe('missed');
  });

  it('only allows catch-up with the catch-up rule', () => {
    const now = at(0, 5);
    expect(addManual(yc(), 3, 3, now)?.manual[3]).toEqual({ l: 3 });
    expect(addManual(yc(), 5, 4, now)?.manual[5]).toEqual({ n: 4 });
    expect(addManual(yc('hardcore'), 3, 3, now)).toBeNull();
    expect(addManual(yc(), 6, 1, now)).toBeNull();
    expect(addManual(yc(), 5, -10, now)?.manual[5]).toEqual({ n: 0 });
  });

  it('days before joining are not missed, and the streak counts up to today', () => {
    const c = { ...yc('catchup', +at(0, 3)), manual: { 3: { n: 3 }, 4: { n: 4 } } };
    const s = computeYc(c, new Map([[5, 5]]), at(0, 5));
    expect(s.days[0].status).toBe('off');
    expect(s.streak).toBe(3);
    expect(s.missed).toBe(0);
    expect(computeYc(yc(), new Map(), new Date(2026, 11, 24)).startsIn).toBe(8);
  });

  it('merges two devices by keeping the higher count', () => {
    const a = { ...yc(), manual: { 1: { n: 1 }, 2: { n: 1 } } };
    const b = { ...yc(), manual: { 2: { n: 2 }, 3: { l: 3 } } };
    expect(mergeYc(a, b)?.manual).toEqual({ 1: { n: 1 }, 2: { n: 2, l: 0 }, 3: { n: 0, l: 3 } });
  });
});
