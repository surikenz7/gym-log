import { useEffect, useRef } from 'react';
import { db, KV_SETTINGS } from '../db/db';
import { DECORATIONS, supporterTier } from '../lib/decorations';
import { fairness, leagueSummary, questStats } from '../lib/compete';
import { getExercise, typeOf } from '../lib/exercises';
import { useAllWorkouts } from '../lib/hooks';
import { levelFromXp, levelTitle, xpBetween, type Journey, type XpAward } from '../lib/progress';
import { addDays, addMonths, startOfMonth } from 'date-fns';
import { monthId, weekId, weekStart } from '../lib/compete';
import { useJourney, useLatestBodyweight, useRanks } from '../lib/useProgress';
import { useSettings } from '../state/settings';
import { computeYc, workoutPushUps } from '../lib/yearChallenge';
import { afterDedupe, initAccount, requestSync, useAccount } from './account';
import { dedupeLocal, dedupeTotal } from './dedupe';
import { trackChanges } from './sync';

let dirty: (() => void) | null = null;
let hooked = false;

/** Marks local data as changed whenever a synced table is written. */
function hookTables() {
  if (hooked) return;
  hooked = true;
  trackChanges();
  for (const t of [db.workouts, db.routines, db.folders, db.exercises, db.measures]) {
    t.hook('creating', () => void dirty?.());
    t.hook('updating', () => void dirty?.());
    t.hook('deleting', () => void dirty?.());
  }
  // of the key-value table only the settings are synced (not the running workout or sync state)
  db.kv.hook('creating', (key) => void (key === KV_SETTINGS && dirty?.()));
  db.kv.hook('updating', (_m, key) => void (key === KV_SETTINGS && dirty?.()));
}

/** XP earned this week and this month, as published on the profile. */
function xpPeriods(j: Journey, ws: Parameters<typeof xpBetween>[1], log: XpAward[], now = new Date()) {
  const w0 = weekStart(now);
  const m0 = startOfMonth(now);
  return {
    xpw: { id: weekId(w0), v: xpBetween(j, ws, log, +w0, +addDays(w0, 7)) },
    xpm: { id: monthId(m0), v: xpBetween(j, ws, log, +m0, +addMonths(m0, 1)) },
  };
}

/** Keeps the account restored and the cloud copy up to date (a few seconds after each change). */
export function CloudSync() {
  const status = useAccount((s) => s.status);
  const nick = useAccount((s) => s.nick);
  const journey = useJourney();
  const { data: ranks } = useRanks();
  const settings = useSettings();
  const workouts = useAllWorkouts();
  const bw = useLatestBodyweight();
  const profile = useRef<Record<string, unknown> | null>(null);

  useEffect(() => {
    void initAccount();
    // clean up copies left by an earlier merge (works offline / without an account too)
    void dedupeLocal().then((r) => {
      if (dedupeTotal(r)) void afterDedupe(r);
    });
  }, []);

  // public summary shown on your profile to people who follow you
  useEffect(() => {
    if (!journey || !nick) return;
    const lvl = levelFromXp(journey.xp).level;
    profile.current = {
      nick,
      nickLower: nick.toLowerCase(),
      avatar: settings.avatar ?? null,
      deco: settings.deco ?? null,
      theme: settings.theme,
      private: !!settings.privateProfile,
      level: lvl,
      title: levelTitle(lvl),
      overall: ranks?.overall ?? null,
      workouts: journey.totals.workouts,
      streak: journey.totals.streak,
      trophies: journey.unlocked.size,
      volume: Math.round(journey.totals.volume),
      decos: (settings.decos ?? []).filter((d) => DECORATIONS.some((x) => x.id === d)).length,
      decoIds: (settings.decos ?? []).filter((d) => DECORATIONS.some((x) => x.id === d)),
      supporter: supporterTier(settings.decos ?? []),
      // friend leagues: points are handicapped by bodyweight & sex (the bodyweight itself isn't published)
      ...leagueSummary(workouts ?? [], fairness(bw, settings.sex), typeOf),
      coef: fairness(bw, settings.sex),
      fair: !!(bw && settings.sex),
      golds: (settings.medals ?? []).filter((m) => m.place === 1).length,
      // Friends Quests: this week and an average week, so a partner can see progress and fair goals
      ...questStats(workouts ?? [], { typeOf, muscleOf: (id) => getExercise(id).muscle }),
      // XP this week / month (workouts + challenges, quests, battles): the league's XP table
      ...xpPeriods(journey, workouts ?? [], settings.xpLog ?? []),
      // year push-up challenge: days done and streak (shown on your profile)
      yc: settings.yearChallenge ? ycSummary(settings.yearChallenge, workouts ?? []) : null,
    };
  }, [journey, ranks?.overall, nick, settings.avatar, settings.deco, settings.theme, settings.decos, settings.privateProfile, workouts, bw, settings.sex, settings.medals, settings.xpLog, settings.yearChallenge]);

  useEffect(() => {
    if (status !== 'signedIn') return;
    hookTables();
    let timer = 0;
    const later = (ms: number) => {
      clearTimeout(timer);
      timer = window.setTimeout(() => requestSync(profile.current), ms);
    };
    dirty = () => later(4000);
    later(1500);
    const onVisible = () => document.visibilityState === 'visible' && later(800);
    document.addEventListener('visibilitychange', onVisible);
    addEventListener('online', onVisible);
    return () => {
      dirty = null;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
      removeEventListener('online', onVisible);
    };
  }, [status]);

  // republish the profile when level / rank / picture change
  useEffect(() => {
    if (status === 'signedIn' && profile.current) {
      const t = setTimeout(() => requestSync(profile.current), 3000);
      return () => clearTimeout(t);
    }
  }, [status, journey, ranks?.overall, settings.avatar, settings.deco]);

  return null;
}

function ycSummary(c: import('../lib/yearChallenge').YearChallenge, workouts: import('../types').Workout[]) {
  const s = computeYc(c, workoutPushUps(workouts, c.year, (id) => getExercise(id).name));
  return { year: c.year, days: s.completed, streak: s.streak };
}
