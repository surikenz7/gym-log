import { describe, expect, it } from 'vitest';
import { activeEvent, completedEvents, easterSunday, eventProgress, eventsOf } from '../lib/events';
import type { Workout } from '../types';

const cx = { typeOf: () => 'weight_reps' as never, muscleOf: (id: string) => (id === 'Barbell_Squat' ? 'Quadriceps' : 'Chest'), nameOf: (id: string) => (id === 'Pushups' ? 'Push-Ups' : id) };
let n = 0;
const w = (d: Date, ex = 'Barbell_Squat', weight = 100, reps = 10): Workout => ({
  id: 'w' + ++n,
  name: 'W',
  start: d.getTime(),
  end: d.getTime() + 3600e3,
  exerciseIds: [ex],
  exercises: [{ id: 'e' + n, exerciseId: ex, sets: [{ id: 's' + n, type: 'normal', weight, reps, done: true }] }],
});

describe('holiday events', () => {
  it('computes Easter', () => {
    expect(easterSunday(2026).toDateString()).toBe(new Date(2026, 3, 5).toDateString());
    expect(easterSunday(2027).toDateString()).toBe(new Date(2027, 2, 28).toDateString());
  });

  it('finds the running event, including New Year across the year change', () => {
    expect(activeEvent(new Date(2026, 11, 24, 12))?.key).toBe('christmas-2026');
    expect(activeEvent(new Date(2026, 11, 27, 12))).toBeNull();
    expect(activeEvent(new Date(2026, 11, 31, 12))?.key).toBe('newyear-2027');
    expect(activeEvent(new Date(2027, 0, 7, 23))?.key).toBe('newyear-2027');
    expect(activeEvent(new Date(2027, 0, 8, 1))).toBeNull();
    expect(activeEvent(new Date(2027, 2, 29, 12))?.id).toBe('easter');
    expect(activeEvent(new Date(2027, 5, 1), 'halloween')?.id).toBe('halloween');
  });

  it('counts challenges only inside the event', () => {
    const xmas = eventsOf(2026).find((e) => e.id === 'christmas')!;
    const ws = [w(new Date(2026, 10, 30)), ...Array.from({ length: 11 }, (_, i) => w(new Date(2026, 11, 2 + i))), w(new Date(2026, 11, 25, 9))];
    const p = eventProgress(xmas, ws, cx);
    expect(p.rows.map((r) => r.value)).toEqual([12, 12000, 1]);
    expect(p.done).toBe(2);
    expect(p.complete).toBe(false);

    const ny = eventsOf(2027).find((e) => e.id === 'newyear')!;
    const q = eventProgress(ny, [w(new Date(2027, 0, 1, 10), 'Pushups', 0, 150), w(new Date(2027, 0, 3), 'Pushups', 0, 150), w(new Date(2026, 11, 31, 18))], cx);
    expect(q.rows.map((r) => r.value)).toEqual([1, 3, 300]);
    expect(q.complete).toBe(true);
    expect(completedEvents([...ws], cx, new Date(2027, 1, 1)).map((x) => x.ev.key)).toEqual(['christmas-2026']);
  });
});
