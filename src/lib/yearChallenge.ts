import { getDayOfYear, isLeapYear } from 'date-fns';
import type { Workout } from '../types';

/*
 * Year push-up challenge: on day N of the year you do N push-ups (1 Jan = 1, 31 Dec = 365 or 366).
 *
 * Push-ups count from two places:
 *   - finished sets of any push-up exercise in a workout, on the day of the workout (derived, never stored)
 *   - counts added by hand on the challenge screen (settings.yearChallenge.manual, synced with the settings)
 *
 * The rule is picked when joining and can't be changed afterwards:
 *   catchup   a missed day can still be finished later; it then shows as "caught up" (but breaks the streak)
 *   hardcore  only push-ups done on the day itself count
 */

export type YcRule = 'catchup' | 'hardcore';

export interface YearChallenge {
  year: number;
  rule: YcRule;
  joinedAt: number;
  /** day of year → { n: added on that day, l: added later (catch-up) } */
  manual: Record<string, { n?: number; l?: number }>;
}

export type DayStatus = 'off' | 'future' | 'today' | 'done' | 'caught' | 'missed';

export const daysInYear = (year: number) => (isLeapYear(new Date(year, 0, 1)) ? 366 : 365);
export const targetOf = (day: number) => day;
export const yearTotal = (year: number) => {
  const n = daysInYear(year);
  return (n * (n + 1)) / 2;
};
export const dateOfDay = (year: number, day: number) => new Date(year, 0, day);

/** Exercises whose sets count: every push-up variation, also custom ones named like that. */
export const isPushUp = (name: string) => /push[\s-]?ups?\b|pushups?\b|klik/i.test(name) && !/press/i.test(name);

/** The year someone joining now signs up for: the coming year from 15 December, otherwise this one. */
export function joinYear(now = new Date()) {
  return now.getMonth() === 11 && now.getDate() >= 15 ? now.getFullYear() + 1 : now.getFullYear();
}

/** First day that counts: 1 Jan if you joined before the year started, else the day you joined. */
export function firstDay(c: YearChallenge) {
  const j = new Date(c.joinedAt);
  if (j.getFullYear() < c.year) return 1;
  if (j.getFullYear() > c.year) return daysInYear(c.year) + 1;
  return getDayOfYear(j);
}

/** Push-ups from finished workout sets, per day of the challenge year. */
export function workoutPushUps(workouts: Workout[], year: number, nameOf: (id: string) => string): Map<number, number> {
  const out = new Map<number, number>();
  for (const w of workouts) {
    const d = new Date(w.start);
    if (d.getFullYear() !== year) continue;
    let n = 0;
    for (const e of w.exercises) {
      if (!isPushUp(nameOf(e.exerciseId))) continue;
      for (const s of e.sets) if (s.done && s.type !== 'warmup') n += Math.max(0, s.reps ?? 0);
    }
    if (n) {
      const day = getDayOfYear(d);
      out.set(day, (out.get(day) ?? 0) + n);
    }
  }
  return out;
}

export interface DayInfo {
  day: number;
  target: number;
  /** push-ups done on the day itself */
  onTime: number;
  /** added after the day (catch-up rule only) */
  late: number;
  status: DayStatus;
}

export interface YcState {
  year: number;
  /** today's day of the challenge year; 0 before the year starts, > days after it ends */
  today: number;
  days: DayInfo[];
  /** consecutive days done on time, up to today (today only once it's done) */
  streak: number;
  best: number;
  /** push-ups done in the challenge (on time + catch-up) */
  total: number;
  /** the whole year's push-ups */
  goal: number;
  completed: number;
  missed: number;
  /** days until the year starts, when it hasn't yet */
  startsIn: number;
  /** first day that counts (the day you joined, or 1) */
  first: number;
}

export function computeYc(c: YearChallenge, fromWorkouts: Map<number, number>, now = new Date()): YcState {
  const n = daysInYear(c.year);
  const y = now.getFullYear();
  const today = y < c.year ? 0 : y > c.year ? n + 1 : getDayOfYear(now);
  const first = firstDay(c);
  const days: DayInfo[] = [];
  let total = 0;
  let completed = 0;
  let missed = 0;
  for (let day = 1; day <= n; day++) {
    const m = c.manual[day] ?? {};
    const onTime = (fromWorkouts.get(day) ?? 0) + (m.n ?? 0);
    const late = c.rule === 'catchup' ? (m.l ?? 0) : 0;
    const target = targetOf(day);
    let status: DayStatus;
    if (day < first) status = 'off';
    else if (day > today) status = 'future';
    else if (onTime >= target) status = 'done';
    else if (day === today) status = 'today';
    else if (onTime + late >= target) status = 'caught';
    else status = 'missed';
    if (status !== 'off' && status !== 'future') total += Math.min(target, onTime + late);
    if (status === 'done' || status === 'caught') completed++;
    if (status === 'missed') missed++;
    days.push({ day, target, onTime, late, status });
  }
  let best = 0;
  let run = 0;
  for (const d of days) {
    if (d.status === 'done') best = Math.max(best, ++run);
    else if (d.status !== 'today' && d.status !== 'future') run = 0;
  }
  // current streak: count back from today (an unfinished today doesn't break it yet)
  let streak = 0;
  for (let day = Math.min(today, n); day >= 1; day--) {
    const s = days[day - 1].status;
    if (s === 'done') streak++;
    else if (s === 'today') continue;
    else break;
  }
  const startsIn = today === 0 ? Math.ceil((+new Date(c.year, 0, 1) - +now) / 864e5) : 0;
  return { year: c.year, today, days, streak, best, total, goal: yearTotal(c.year) - ((first - 1) * first) / 2, completed, missed, startsIn, first };
}

/**
 * Adds (or with a negative n takes back) push-ups by hand. Adding to today counts on time; adding to
 * an earlier day is catch-up and only allowed with the catch-up rule. Returns null if not allowed.
 */
export function addManual(c: YearChallenge, day: number, n: number, now = new Date()): YearChallenge | null {
  const today = now.getFullYear() === c.year ? getDayOfYear(now) : now.getFullYear() > c.year ? daysInYear(c.year) + 1 : 0;
  if (day < firstDay(c) || day > today || day > daysInYear(c.year)) return null;
  const key = day === today ? 'n' : 'l';
  if (key === 'l' && c.rule !== 'catchup') return null;
  const cur = c.manual[day] ?? {};
  const v = Math.max(0, (cur[key] ?? 0) + n);
  return { ...c, manual: { ...c.manual, [day]: { ...cur, [key]: v } } };
}

/** Two devices' copies of the same challenge: keep the higher count of each day. */
export function mergeYc(a: YearChallenge | null | undefined, b: YearChallenge | null | undefined): YearChallenge | null | undefined {
  // the other phone left the challenge (null) or joined another year: its copy wins
  if (!a || !b || a.year !== b.year) return b === undefined ? a : b;
  const manual: YearChallenge['manual'] = { ...a.manual };
  for (const [d, v] of Object.entries(b.manual)) {
    const cur = manual[d] ?? {};
    manual[d] = { n: Math.max(cur.n ?? 0, v.n ?? 0), l: Math.max(cur.l ?? 0, v.l ?? 0) };
  }
  return { ...b, joinedAt: Math.min(a.joinedAt, b.joinedAt), manual };
}

/**
 * How far behind the plan you are: push-ups every counted day up to yesterday should have had, minus
 * what was done on them (0 = on track). Today doesn't count until it's over.
 */
export function behindBy(s: YcState): number {
  let owed = 0;
  for (const d of s.days) {
    if (d.day >= s.today) break;
    if (d.status === 'off') continue;
    owed += Math.max(0, d.target - d.onTime - d.late);
  }
  return owed;
}
