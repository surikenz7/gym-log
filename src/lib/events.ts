import type { ExerciseType, Workout } from '../types';
import { workoutVolume } from './stats';
import { isPushUp } from './yearChallenge';

/*
 * Holiday events: a few days around real holidays when the app gets a seasonal look (falling snow,
 * hearts…), three themed challenges and a limited decoration for finishing all three.
 *
 * Everything is computed from your workouts inside the event's dates, like the weekly challenges,
 * so it needs no server and works offline. Dates are local days; `end` is exclusive.
 */

export type EventId = 'newyear' | 'valentine' | 'easter' | 'summer' | 'halloween' | 'christmas';
export type Particles = 'snow' | 'hearts' | 'confetti' | 'petals' | 'sparks' | 'bats';
export type EventKind = 'sessions' | 'volume' | 'day' | 'late' | 'early' | 'pushups' | 'legs' | 'minutes';

export interface EventChallenge {
  kind: EventKind;
  /** English title, translated where it's shown */
  title: string;
  target: number;
  /** for 'day': which day of the event counts (month 0-11, day) */
  on?: [number, number];
  xp: number;
}

export interface HolidayEvent {
  id: EventId;
  /** id + year the event ends in, e.g. christmas-2026, newyear-2027 */
  key: string;
  year: number;
  name: string;
  /** picture in public/decos */
  pic: string;
  start: number;
  end: number;
  particles: Particles;
  /** limited decoration for finishing all challenges */
  deco: string;
  /** gradient for the event card */
  colors: [string, string];
  challenges: EventChallenge[];
}

/** Easter Sunday (Gregorian, anonymous algorithm). */
export function easterSunday(y: number): Date {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31) - 1;
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(y, month, day);
}

const day = (y: number, m: number, d: number) => new Date(y, m, d).getTime();

/** Every event that ends in year `y`. */
export function eventsOf(y: number): HolidayEvent[] {
  const easter = easterSunday(y);
  const ey = easter.getFullYear(), em = easter.getMonth(), ed = easter.getDate();
  const ev = (e: Omit<HolidayEvent, 'key' | 'year'>): HolidayEvent => ({ ...e, key: `${e.id}-${y}`, year: y });
  return [
    ev({
      id: 'newyear', name: 'New Year Kick-off', pic: 'fireworks', particles: 'confetti', deco: 'ev_newyear', colors: ['#f59e0b', '#7c3aed'],
      start: day(y - 1, 11, 31), end: day(y, 0, 8),
      challenges: [
        { kind: 'day', title: 'Train on 1 January', target: 1, on: [0, 1], xp: 150 },
        { kind: 'sessions', title: '3 workouts in the first week', target: 3, xp: 150 },
        { kind: 'pushups', title: '300 push-ups', target: 300, xp: 150 },
      ],
    }),
    ev({
      id: 'valentine', name: 'Valentine’s Week', pic: 'heart_arrow', particles: 'hearts', deco: 'ev_valentine', colors: ['#f43f5e', '#9d174d'],
      start: day(y, 1, 10), end: day(y, 1, 17),
      challenges: [
        { kind: 'sessions', title: 'Self-love: 3 workouts', target: 3, xp: 150 },
        { kind: 'day', title: 'Train on Valentine’s Day', target: 1, on: [1, 14], xp: 150 },
        { kind: 'minutes', title: 'Heart pumping: 150 minutes', target: 150, xp: 150 },
      ],
    }),
    ev({
      id: 'easter', name: 'Easter Egg Hunt', pic: 'egg', particles: 'petals', deco: 'ev_easter', colors: ['#a3e635', '#0ea5e9'],
      start: day(ey, em, ed - 2), end: day(ey, em, ed + 5),
      challenges: [
        { kind: 'sessions', title: 'Find 3 eggs: 3 workouts', target: 3, xp: 150 },
        { kind: 'legs', title: 'Bunny hops: 2 leg workouts', target: 2, xp: 150 },
        { kind: 'day', title: 'Train on Easter Monday', target: 1, on: [new Date(ey, em, ed + 1).getMonth(), new Date(ey, em, ed + 1).getDate()], xp: 150 },
      ],
    }),
    ev({
      id: 'summer', name: 'Summer Solstice', pic: 'sun_face', particles: 'sparks', deco: 'ev_summer', colors: ['#facc15', '#f97316'],
      start: day(y, 5, 21), end: day(y, 6, 6),
      challenges: [
        { kind: 'sessions', title: 'Beach season: 6 workouts', target: 6, xp: 150 },
        { kind: 'early', title: 'Sunrise session: start before 8:00', target: 1, xp: 150 },
        { kind: 'volume', title: 'Heatwave: lift 40,000 kg', target: 40000, xp: 150 },
      ],
    }),
    ev({
      id: 'halloween', name: 'Halloween Nights', pic: 'pumpkin', particles: 'bats', deco: 'ev_halloween', colors: ['#f97316', '#581c87'],
      start: day(y, 9, 25), end: day(y, 10, 2),
      challenges: [
        { kind: 'late', title: 'Night shift: start after 20:00', target: 1, xp: 150 },
        { kind: 'sessions', title: 'Monster week: 4 workouts', target: 4, xp: 150 },
        { kind: 'day', title: 'Train on 31 October', target: 1, on: [9, 31], xp: 150 },
      ],
    }),
    ev({
      id: 'christmas', name: 'Christmas Countdown', pic: 'xmas_tree', particles: 'snow', deco: 'ev_christmas', colors: ['#22c55e', '#b91c1c'],
      start: day(y, 11, 1), end: day(y, 11, 27),
      challenges: [
        { kind: 'sessions', title: 'Advent grind: 12 workouts', target: 12, xp: 150 },
        { kind: 'volume', title: 'Santa’s sleigh: lift 25,000 kg', target: 25000, xp: 150 },
        { kind: 'day', title: 'Train between 24 and 26 December', target: 1, on: [11, 24], xp: 150 },
      ],
    }),
  ];
}

/** The event running at `now` (or the one being previewed). */
export function activeEvent(now = new Date(), preview?: EventId | null): HolidayEvent | null {
  const t = now.getTime();
  const all = [...eventsOf(now.getFullYear()), ...eventsOf(now.getFullYear() + 1)];
  if (preview) {
    const e = eventsOf(now.getFullYear()).find((x) => x.id === preview)!;
    // shift the preview so it's running now and ends in 3 days
    return { ...e, start: t - 4 * 864e5, end: t + 3 * 864e5 };
  }
  return all.find((e) => t >= e.start && t < e.end) ?? null;
}

type Ctx = { typeOf: (id: string) => ExerciseType; muscleOf: (id: string) => string; nameOf: (id: string) => string };
const LEGS = new Set(['Quadriceps', 'Hamstrings', 'Glutes', 'Calves', 'Adductors', 'Abductors']);

/** Progress on one challenge from the workouts inside the event. */
export function challengeValue(c: EventChallenge, ws: Workout[], cx: Ctx): number {
  switch (c.kind) {
    case 'sessions':
      return ws.length;
    case 'volume':
      return Math.round(ws.reduce((n, w) => n + workoutVolume(w, cx.typeOf), 0));
    case 'minutes':
      return Math.round(ws.reduce((n, w) => n + (w.end - w.start) / 60000, 0));
    case 'legs':
      return ws.filter((w) => w.exercises.some((e) => LEGS.has(cx.muscleOf(e.exerciseId)))).length;
    case 'late':
      return ws.some((w) => new Date(w.start).getHours() >= 20) ? 1 : 0;
    case 'early':
      return ws.some((w) => new Date(w.start).getHours() < 8) ? 1 : 0;
    case 'day': {
      // Christmas counts 24–26 December; other 'day' challenges are a single day
      const [m, d] = c.on!;
      const span = m === 11 && d === 24 ? 3 : 1;
      return ws.some((w) => {
        const x = new Date(w.start);
        return x.getMonth() === m && x.getDate() >= d && x.getDate() < d + span;
      })
        ? 1
        : 0;
    }
    case 'pushups':
      return ws.reduce(
        (n, w) => n + w.exercises.filter((e) => isPushUp(cx.nameOf(e.exerciseId))).reduce((k, e) => k + e.sets.filter((s) => s.done && s.type !== 'warmup').reduce((r, s) => r + (s.reps ?? 0), 0), 0),
        0,
      );
  }
}

export interface EventProgress {
  ev: HolidayEvent;
  rows: { c: EventChallenge; value: number; done: boolean }[];
  done: number;
  complete: boolean;
}

export function eventProgress(ev: HolidayEvent, all: Workout[], cx: Ctx): EventProgress {
  const ws = all.filter((w) => w.start >= ev.start && w.start < ev.end);
  const rows = ev.challenges.map((c) => {
    const value = challengeValue(c, ws, cx);
    return { c, value, done: value >= c.target };
  });
  const done = rows.filter((r) => r.done).length;
  return { ev, rows, done, complete: done === rows.length };
}

/**
 * Every event you've fully completed, for limited decorations and XP. Looks at the years your
 * workouts cover, so a decoration earned at Christmas 2026 stays yours.
 */
export function completedEvents(all: Workout[], cx: Ctx, now = new Date()): EventProgress[] {
  if (!all.length) return [];
  const first = new Date(Math.min(...all.map((w) => w.start))).getFullYear();
  const out: EventProgress[] = [];
  for (let y = first; y <= now.getFullYear() + 1; y++)
    for (const ev of eventsOf(y)) {
      if (ev.start > now.getTime()) continue;
      const p = eventProgress(ev, all, cx);
      if (p.done) out.push(p);
    }
  return out;
}

export const daysLeftIn = (ev: HolidayEvent, now = new Date()) => Math.max(0, Math.ceil((ev.end - now.getTime()) / 864e5));

const PREVIEW_KEY = 'gym-log:event-preview';
/** Testing aid: open the app with ?event=halloween (or ?event=off) to preview an event. */
export function previewEvent(): EventId | null {
  try {
    return (sessionStorage.getItem(PREVIEW_KEY) as EventId | null) || null;
  } catch {
    return null;
  }
}
export function setPreviewEvent(id: string | null) {
  try {
    if (id && id !== 'off' && eventsOf(2000).some((e) => e.id === id)) sessionStorage.setItem(PREVIEW_KEY, id);
    else sessionStorage.removeItem(PREVIEW_KEY);
  } catch {
    /* storage blocked */
  }
}
