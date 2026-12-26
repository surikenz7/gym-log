import type { Workout } from '../types';
import { levelFromXp, type Journey } from './progress';
import { tierIndex, TIERS } from './ranks';

export type DecoKind = 'achievement' | 'rank' | 'egg' | 'code' | 'event' | 'support';

export interface Decoration {
  id: string;
  name: string;
  kind: DecoKind;
  /** shown once unlocked (and for non-secret ones while locked) */
  how: string;
  /** shown instead of `how` while a secret is still locked */
  hint?: string;
  /** estimated share of lifters who unlock it, in % */
  pct: number;
}

/**
 * Rarity is an estimate of how many lifters would earn each one (from typical training habits and
 * strength-standard percentiles) — the app has no server, so it can't count real players.
 */
export const DECORATIONS: Decoration[] = [
  { id: 'iron_ring', name: 'Iron Ring', kind: 'achievement', how: 'Finish your first workout', pct: 95 },
  { id: 'tag', name: 'Name Tag', kind: 'achievement', how: 'Set your name in Settings', pct: 90 },
  { id: 'spark', name: 'First Spark', kind: 'achievement', how: 'Set your first personal record', pct: 88 },
  { id: 'hearts', name: 'Heart Orbit', kind: 'achievement', how: 'Finish 5 workouts', pct: 82 },
  { id: 'bubble', name: 'Bubbles', kind: 'achievement', how: 'Add a profile picture', pct: 72 },
  { id: 'blueprint', name: 'Blueprint', kind: 'achievement', how: 'Create a routine', pct: 70 },
  { id: 'sun', name: 'Weekend Sun', kind: 'achievement', how: 'Train on a Saturday or Sunday', pct: 66 },
  { id: 'tape', name: 'Measuring Tape', kind: 'achievement', how: 'Log a body measurement', pct: 60 },
  { id: 'ranked', name: 'Rank Spectrum', kind: 'rank', how: 'Unlock strength ranks (sex & bodyweight)', pct: 55 },
  { id: 'clouds', name: 'Cloud Nine', kind: 'achievement', how: 'Create an account', pct: 40 },
  { id: 'squad', name: 'Squad', kind: 'achievement', how: 'Follow a friend', pct: 30 },
  { id: 'plane', name: 'Paper Plane', kind: 'achievement', how: 'Share a routine with someone', pct: 25 },
  { id: 'sweatband', name: 'Sweatband', kind: 'achievement', how: 'Finish 10 workouts', pct: 72 },
  { id: 'stars', name: 'Orbiting Stars', kind: 'achievement', how: 'Set 10 personal records', pct: 48 },
  { id: 'cap', name: 'Gym Cap', kind: 'achievement', how: 'Finish 25 workouts', pct: 52 },
  { id: 'headphones', name: 'Headphones', kind: 'achievement', how: 'Train 4 weeks in a row', pct: 40 },
  { id: 'laurel', name: 'Laurel Wreath', kind: 'achievement', how: 'Finish 50 workouts', pct: 31 },
  { id: 'plates', name: 'Plate Orbit', kind: 'achievement', how: 'Lift 100,000 kg in total', pct: 28 },
  { id: 'crown', name: 'Gold Crown', kind: 'rank', how: 'Reach an overall Gold rank', pct: 30 },
  { id: 'lightning', name: 'Lightning', kind: 'achievement', how: 'Set 50 personal records', pct: 15 },
  { id: 'viking', name: 'Viking Helmet', kind: 'achievement', how: 'Finish 100 workouts', pct: 14 },
  { id: 'flames', name: 'Ring of Fire', kind: 'achievement', how: 'Train 12 weeks in a row', pct: 12 },
  { id: 'overhead', name: 'Thousand Pound Club', kind: 'achievement', how: 'Bench + squat + deadlift ≥ 454 kg', pct: 6 },
  { id: 'diamond', name: 'Diamond Ring', kind: 'rank', how: 'Reach an overall Diamond rank', pct: 6 },
  { id: 'sunburst', name: 'Golden Era', kind: 'achievement', how: 'Reach level 50', pct: 4 },
  { id: 'gold_1m', name: 'Million Kilo Ring', kind: 'achievement', how: 'Lift 1,000,000 kg in total', pct: 2.5 },
  { id: 'belt', name: 'Champion Belt', kind: 'rank', how: 'Reach an overall Master rank', pct: 1.5 },
  { id: 'year_ring', name: 'Year of Iron', kind: 'achievement', how: 'Train 52 weeks in a row', pct: 1 },
  { id: 'pillars', name: 'Temple of Iron', kind: 'achievement', how: 'Finish 500 workouts', pct: 0.8 },
  { id: 'aura', name: 'Colossus Aura', kind: 'rank', how: 'Reach an overall Colossus rank', pct: 0.4 },
  { id: 'olympus', name: 'Wings of Olympus', kind: 'rank', how: 'Reach an overall Apex rank', pct: 0.05 },
  { id: 'quest', name: 'Quest Master', kind: 'achievement', how: 'Complete a monthly challenge', pct: 35 },
  { id: 'duo', name: 'Dynamic Duo', kind: 'achievement', how: 'Complete a Friends Quest', pct: 20 },
  { id: 'podium', name: 'Podium Finish', kind: 'achievement', how: 'Finish top 3 in a monthly friends league', pct: 12 },
  { id: 'champion', name: 'Monthly Champion', kind: 'achievement', how: 'Win a monthly friends league', pct: 5 },
  { id: 'yc_jan', name: 'Frosty Start', kind: 'achievement', how: 'Push-up year: finish every day of January', pct: 6 },
  { id: 'yc_100', name: 'Hundred Days', kind: 'achievement', how: 'Push-up year: finish 100 days', pct: 3 },
  { id: 'yc_200', name: 'Iron Will', kind: 'achievement', how: 'Push-up year: finish 200 days', pct: 1 },
  { id: 'yc_year', name: 'Push-up Legend', kind: 'achievement', how: 'Push-up year: finish every single day', pct: 0.1 },
  // limited: only during a holiday event (finish all three of its challenges)
  { id: 'ev_christmas', name: 'Christmas Spirit', kind: 'event', how: 'Christmas event (1–26 Dec): finish all 3 challenges', pct: 4 },
  { id: 'ev_newyear', name: 'Fireworks', kind: 'event', how: 'New Year event (31 Dec – 7 Jan): finish all 3 challenges', pct: 5 },
  { id: 'ev_valentine', name: 'Cupid’s Arrow', kind: 'event', how: 'Valentine’s event (10–16 Feb): finish all 3 challenges', pct: 5 },
  { id: 'ev_easter', name: 'Easter Bunny', kind: 'event', how: 'Easter event: finish all 3 challenges', pct: 5 },
  { id: 'ev_summer', name: 'Summer Sun', kind: 'event', how: 'Summer event (21 Jun – 5 Jul): finish all 3 challenges', pct: 4 },
  { id: 'ev_halloween', name: 'Haunted', kind: 'event', how: 'Halloween event (25 Oct – 1 Nov): finish all 3 challenges', pct: 4 },
  // a thank-you for tipping the app (Settings → Support the app)
  { id: 'sup_1', name: 'Supporter', kind: 'support', how: 'Send any tip to support the app', pct: 2 },
  { id: 'sup_2', name: 'Golden Supporter', kind: 'support', how: 'Send a tip of €5 or more', pct: 0.8 },
  { id: 'sup_3', name: 'Legend Supporter', kind: 'support', how: 'Send the €10 Legend tip', pct: 0.3 },
  { id: 'halo', name: 'Halo', kind: 'egg', how: 'Start a workout before 6:00', hint: 'The early bird gets the gains', pct: 18 },
  { id: 'horns', name: 'Devil Horns', kind: 'egg', how: 'Start a workout after 22:00', hint: 'Some lift when others sleep', pct: 22 },
  { id: 'santa', name: 'Santa Hat', kind: 'egg', how: 'Train between 24 and 26 December', hint: 'Ho ho ho…', pct: 9 },
  { id: 'party', name: 'Party Hat', kind: 'egg', how: 'Train on 1 January', hint: 'New year, new PR', pct: 7 },
  { id: 'pumpkin', name: 'Spooky Pumpkin', kind: 'egg', how: 'Train on 31 October', hint: 'Spooky season', pct: 7 },
  { id: 'moon', name: 'Midnight Moon', kind: 'egg', how: 'Start a workout between 0:00 and 0:59', hint: 'When the clock strikes twelve…', pct: 3 },
  { id: 'glitch', name: 'Glitch', kind: 'egg', how: 'Tap the version number in Settings 7 times', hint: 'Some numbers like to be tapped', pct: 3 },
  { id: 'chain', name: 'Yeah Buddy Chain', kind: 'egg', how: 'Name a workout “Light weight baby”', hint: 'Yeah buddy! Name it like the 8× Mr. Olympia', pct: 2 },
  { id: 'clover', name: 'Lucky Clover', kind: 'egg', how: 'Train on 29 February', hint: 'Comes around once in four years', pct: 0.7 },
  { id: 'neon', name: 'Neon Ring', kind: 'code', how: 'Secret code', hint: 'Redeem a secret code', pct: 1 },
  { id: 'thorns', name: 'Crown of Thorns', kind: 'code', how: 'Secret code', hint: 'Redeem a secret code', pct: 0.5 },
];

export const decoById = (id: string) => DECORATIONS.find((d) => d.id === id);

/** Decorations that depend only on workout history (counts, volume, streaks, PRs) — these can be taken back if history shrinks. */
/** Overall-rank decorations and the tier index each needs (Gold, Diamond, Master, Colossus, Apex). */
export const RANK_DECOS: Record<string, number> = { crown: 3, diamond: 5, belt: 6, aura: 7, olympus: 8 };

export const HISTORY_BASED = new Set(['iron_ring', 'hearts', 'sweatband', 'cap', 'laurel', 'viking', 'pillars', 'headphones', 'flames', 'year_ring', 'stars', 'spark', 'lightning', 'plates', 'gold_1m', 'overhead', 'sunburst']);

export function rarityOf(pct: number) {
  if (pct >= 40) return { label: 'Common', color: '#9ca3af' };
  if (pct >= 15) return { label: 'Uncommon', color: '#22c55e' };
  if (pct >= 5) return { label: 'Rare', color: '#3b82f6' };
  if (pct >= 1) return { label: 'Epic', color: '#a855f7' };
  if (pct >= 0.1) return { label: 'Legendary', color: '#f59e0b' };
  return { label: 'Mythic', color: '#ef4444' };
}

export const fmtPct = (p: number) => (p >= 10 ? `${Math.round(p)}%` : p >= 1 ? `${p.toFixed(1).replace(/\.0$/, '')}%` : `${p}%`);

/** Decorations earned from history and ranks (secret codes / taps are stored when they happen). */
/** Things outside workout history that some decorations look at. */
export interface DecoExtras {
  name?: boolean;
  avatar?: boolean;
  routines?: number;
  measures?: number;
  ranked?: boolean;
  account?: boolean;
  following?: number;
  shared?: boolean;
  /** best monthly league place so far (0 = none) */
  bestPlace?: number;
  duos?: number;
  monthBadges?: number;
  /** year push-up challenge: days finished, all of January, every day of the year */
  ycDays?: number;
  ycJan?: boolean;
  ycYear?: boolean;
  /** holiday events with every challenge finished (event ids, any year) */
  events?: string[];
}

export function earnedDecorations(j: Journey, workouts: Workout[], overall: number | null, x: DecoExtras = {}): string[] {
  const has = (a: string) => j.unlocked.has(a);
  const out: string[] = [];
  const add = (id: string, ok: boolean) => ok && out.push(id);
  add('iron_ring', has('w1'));
  add('spark', j.totals.prs >= 1);
  add('hearts', j.totals.workouts >= 5);
  add('tag', !!x.name);
  add('bubble', !!x.avatar);
  add('blueprint', (x.routines ?? 0) > 0);
  add('tape', (x.measures ?? 0) > 0);
  add('ranked', !!x.ranked);
  add('clouds', !!x.account);
  add('squad', (x.following ?? 0) > 0);
  add('plane', !!x.shared);
  add('quest', (x.monthBadges ?? 0) > 0);
  add('duo', (x.duos ?? 0) > 0);
  add('podium', (x.bestPlace ?? 0) >= 1 && x.bestPlace! <= 3);
  add('champion', x.bestPlace === 1);
  add('yc_jan', !!x.ycJan);
  add('yc_100', (x.ycDays ?? 0) >= 100);
  add('yc_200', (x.ycDays ?? 0) >= 200);
  add('yc_year', !!x.ycYear);
  for (const e of new Set(x.events ?? [])) add(`ev_${e}`, true);
  add('sun', workouts.some((w) => [0, 6].includes(new Date(w.start).getDay())));
  add('sweatband', has('w10'));
  add('cap', has('w25'));
  add('laurel', has('w50'));
  add('viking', has('w100'));
  add('pillars', has('w500'));
  add('headphones', has('s4'));
  add('flames', has('s12'));
  add('year_ring', has('s52'));
  add('stars', has('pr10'));
  add('lightning', has('pr50'));
  add('plates', has('v100'));
  add('gold_1m', has('v1000'));
  add('overhead', has('c1000'));
  add('halo', has('early'));
  add('horns', has('night'));
  add('sunburst', levelFromXp(j.xp).level >= 50);
  if (overall != null) {
    const t = tierIndex(overall);
    for (const [id, tier] of Object.entries(RANK_DECOS)) add(id, t >= tier);
  }
  let santa = false;
  let party = false;
  let pumpkin = false;
  let moon = false;
  let clover = false;
  let chain = false;
  for (const w of workouts) {
    const d = new Date(w.start);
    const m = d.getMonth();
    const day = d.getDate();
    if (m === 11 && day >= 24 && day <= 26) santa = true;
    if (m === 0 && day === 1) party = true;
    if (m === 9 && day === 31) pumpkin = true;
    if (m === 1 && day === 29) clover = true;
    if (d.getHours() === 0) moon = true;
    if (/light\s*weight,?\s*baby|yeah\s*buddy/i.test(w.name)) chain = true;
  }
  add('santa', santa);
  add('party', party);
  add('pumpkin', pumpkin);
  add('moon', moon);
  add('clover', clover);
  add('chain', chain);
  return out;
}

/** SHA-256 of the normalised code → decoration. Codes aren't stored in plain text. */
const CODES: Record<string, string> = {
  '85bfb50daf54dab11a3884afc71182b2bd4561d66e6d1a846c0ee9d7feb458d7': 'neon',
  '4484fde3c78f929cef30748cf9cdf9600e67882ac77b666fa096219903663983': 'thorns',
};

export async function redeemCode(input: string): Promise<string | null> {
  const norm = input.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!norm) return null;
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(norm));
  const hex = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  return CODES[hex] ?? null;
}

/** Supporter level from owned decorations: 0 none, 1 supporter, 2 golden, 3 legend. */
export function supporterTier(owned: string[]): number {
  return owned.includes('sup_3') ? 3 : owned.includes('sup_2') ? 2 : owned.includes('sup_1') ? 1 : 0;
}

/*
 * Exact how-to for the decoration detail sheet (the short `how` is the card text). Secret ones keep
 * their exact requirement in `how`, shown behind "Reveal how".
 */
/** One paragraph of steps: plain English text, or a text with {placeholders} and its values. */
export type Step = string | [string, Record<string, string | number>];
const W = (n: number): Step[] => [['Finish {n} workouts (any kind, any length). The big button in the middle of the tab bar starts one.', { n }]];
const STREAK = (n: number): Step[] => [['Do at least one workout every calendar week (Monday–Sunday) for {n} weeks in a row. Missing a whole week starts the count again.', { n }]];
const RANK = (tier: string): Step[] => [['Raise your overall rank to {tier}.', { tier }], 'It’s the average of your ranked muscle groups (Profile → Ranks), so log heavy sets on lifts for every body part.'];
const YC = (goal: string): Step[] => ['Join the push-up year (Home → Push-up year card), then hit each day’s target: day N of the year is N push-ups. Push-ups in logged workouts count automatically.', goal];
const EVENT: Step[] = ['While the event runs, its card appears on Home and in Compete. Finish all 3 of its challenges before the event ends.'];
export const DECO_STEPS: Record<string, Step | Step[]> = {
  iron_ring: 'Start any workout with the big button in the tab bar, log at least one set and tap Finish.',
  tag: 'Settings → Profile → type your name.',
  spark: 'Beat your best weight or reps on any exercise. The app marks a personal record automatically when you finish the workout.',
  hearts: W(5),
  bubble: 'Profile → tap your picture → choose a photo.',
  blueprint: 'Routines tab → New routine → add exercises → Save.',
  sun: 'Finish a workout on a Saturday or a Sunday.',
  tape: 'Profile → Measures → add your bodyweight or any other measurement.',
  ranked: 'Settings → Sex, age & bodyweight → fill it in and tap Save.',
  clouds: 'Settings → Account → create an account with your email.',
  squad: 'Compete → Social → search a friend’s nickname → Follow.',
  plane: 'Routines → open one of your routines → Share → send the link to someone.',
  sweatband: W(10),
  stars: [['Set {n} personal records in total (any exercises).', { n: 10 }]],
  cap: W(25),
  headphones: STREAK(4),
  laurel: W(50),
  plates: [['Lift {n} kg in total: weight × reps of every working set you’ve ever logged, added up.', { n: '100,000' }]],
  crown: RANK('Gold'),
  lightning: [['Set {n} personal records in total (any exercises).', { n: 50 }]],
  viking: W(100),
  flames: STREAK(12),
  overhead: 'Your best bench press + squat + deadlift (estimated one-rep maxes from your logged sets) add up to 454 kg (1,000 lb).',
  diamond: RANK('Diamond'),
  sunburst: 'Reach level 50. XP comes from workouts, personal records, challenges, quests and battles.',
  gold_1m: [['Lift {n} kg in total: weight × reps of every working set you’ve ever logged, added up.', { n: '1,000,000' }]],
  belt: RANK('Master'),
  year_ring: STREAK(52),
  pillars: W(500),
  aura: RANK('Colossus'),
  olympus: RANK('Apex'),
  quest: 'Compete → Monthly challenge → reach its goal before the month ends.',
  duo: 'Compete → start a Friends Quest with a friend and reach the goal together that week.',
  podium: 'Compete → Friends league → finish a month in the top 3 (follow at least two friends).',
  champion: 'Compete → Friends league → finish a month in 1st place.',
  yc_jan: YC('Complete every day from 1 to 31 January.'),
  yc_100: YC('Complete 100 days in total.'),
  yc_200: YC('Complete 200 days in total.'),
  yc_year: YC('Complete every single day of the year.'),
  ev_christmas: EVENT,
  ev_newyear: EVENT,
  ev_valentine: EVENT,
  ev_easter: EVENT,
  ev_summer: EVENT,
  ev_halloween: EVENT,
  sup_1: 'Settings → Support the app → send any tip. Thank you!',
  sup_2: 'Settings → Support the app → send the €5 or €10 tip.',
  sup_3: 'Settings → Support the app → send the €10 Legend tip.',
};

/** The steps as paragraphs, each translated (tier names are translated too). */
export function decoSteps(id: string, tr: (s: string, v?: Record<string, string | number>) => string): string[] {
  const v = DECO_STEPS[id];
  if (!v) return [];
  const list: Step[] = typeof v === 'string' || (Array.isArray(v) && typeof v[1] === 'object' && !Array.isArray(v[1]) && typeof v[0] === 'string') ? [v as Step] : (v as Step[]);
  return list.map((p) => (typeof p === 'string' ? tr(p) : tr(p[0], Object.fromEntries(Object.entries(p[1]).map(([k, x]) => [k, typeof x === 'string' && k === 'tier' ? tr(x) : x])))));
}

/** Where "Go there" in the detail sheet leads ('tip' opens the tip sheet). */
export function decoRoute(id: string): string | null {
  if (['tag', 'ranked', 'clouds', 'glitch'].includes(id)) return '/settings';
  if (id === 'bubble') return '/profile';
  if (id === 'tape') return '/measures';
  if (id === 'squad') return '/social';
  if (['blueprint', 'plane'].includes(id)) return '/workout';
  if (id in RANK_DECOS) return '/ranks';
  if (['quest', 'duo', 'podium', 'champion'].includes(id)) return '/compete';
  if (id.startsWith('yc_')) return '/year';
  if (id.startsWith('sup_')) return 'tip';
  if (id.startsWith('ev_')) return '/';
  return null;
}

export interface DecoProgressCtx {
  totals?: { workouts: number; prs: number; streak: number; volume: number; big3: number } | null;
  level?: number;
  overall?: number | null;
  ycDays?: number;
  ycYearDays?: number;
  /** finished challenges of the running event, if it's this decoration's event */
  event?: { id: string; done: number; of: number } | null;
}
export interface DecoProgress {
  value: number;
  goal: number;
  unit: 'workouts' | 'PRs' | 'weeks' | 'kg' | 'level' | 'pts' | 'days' | 'challenges';
}

/** How far you are towards a decoration, when it can be measured. */
export function decoProgress(id: string, c: DecoProgressCtx): DecoProgress | null {
  const t = c.totals;
  const W: Record<string, number> = { iron_ring: 1, hearts: 5, sweatband: 10, cap: 25, laurel: 50, viking: 100, pillars: 500 };
  const P: Record<string, number> = { spark: 1, stars: 10, lightning: 50 };
  const S: Record<string, number> = { headphones: 4, flames: 12, year_ring: 52 };
  if (t && id in W) return { value: t.workouts, goal: W[id], unit: 'workouts' };
  if (t && id in P) return { value: t.prs, goal: P[id], unit: 'PRs' };
  if (t && id in S) return { value: t.streak, goal: S[id], unit: 'weeks' };
  if (t && id === 'plates') return { value: Math.round(t.volume), goal: 100_000, unit: 'kg' };
  if (t && id === 'gold_1m') return { value: Math.round(t.volume), goal: 1_000_000, unit: 'kg' };
  if (t && id === 'overhead') return { value: Math.round(t.big3), goal: 454, unit: 'kg' };
  if (id === 'sunburst' && c.level != null) return { value: c.level, goal: 50, unit: 'level' };
  if (id in RANK_DECOS && c.overall != null) return { value: Math.round(c.overall), goal: TIERS[RANK_DECOS[id]].min, unit: 'pts' };
  if (id === 'yc_100' || id === 'yc_200') return { value: c.ycDays ?? 0, goal: id === 'yc_100' ? 100 : 200, unit: 'days' };
  if (id === 'yc_year' && c.ycYearDays) return { value: c.ycDays ?? 0, goal: c.ycYearDays, unit: 'days' };
  if (id.startsWith('ev_') && c.event && `ev_${c.event.id}` === id) return { value: c.event.done, goal: c.event.of, unit: 'challenges' };
  return null;
}
