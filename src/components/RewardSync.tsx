import { addDays, format, startOfMonth, subMonths, subWeeks } from 'date-fns';
import { useEffect } from 'react';
import { useAccount } from '../cloud/account';
import { useSocial } from '../cloud/socialStore';
import { t } from '../i18n';
import { duelOutcome, duelScores, fairness, monthId, monthlyChallenge, periodStats, statsOf, weekId, weeklyChallenges, weekStart } from '../lib/compete';
import { getExercise, typeOf } from '../lib/exercises';
import { useAllWorkouts } from '../lib/hooks';
import { XP_REWARD, type XpAward } from '../lib/progress';
import { fanfare } from '../lib/sound';
import { computeYc, workoutPushUps } from '../lib/yearChallenge';
import { completedEvents } from '../lib/events';
import { eventCtx } from '../lib/useEvent';
import { YC_DAY_XP, YC_LATE_XP } from './YearBits';
import { prCounts } from '../lib/stats';
import { useLatestBodyweight } from '../lib/useProgress';
import { toast } from '../state/dialog';
import { useSettings } from '../state/settings';

const muscleOf = (id: string) => getExercise(id).muscle;
const social = () => import('../cloud/social');

/** Translated text of an XP award. */
export const awardText = (a: Pick<XpAward, 'label' | 'vars'>) => t(a.label, a.vars);

/*
 * Hands out bonus XP (settings.xpLog) for finished weekly / monthly challenges, Friends Quests,
 * battles and league medals, and settles battles whose week is over. Every award has an id, so
 * nothing is paid twice, also across devices (the log syncs with the settings).
 */
export function RewardSync() {
  const workouts = useAllWorkouts();
  const quests = useSocial((s) => s.quests);
  const duels = useSocial((s) => s.duels);
  const uid = useAccount((a) => (a.status === 'signedIn' ? a.uid : null));
  const medals = useSettings((s) => s.medals);
  const sex = useSettings((s) => s.sex);
  const bw = useLatestBodyweight();
  const yc = useSettings((s) => s.yearChallenge);

  useEffect(() => {
    if (!workouts) return;
    const s = useSettings.getState();
    const log = s.xpLog ?? [];
    const have = new Set(log.map((a) => a.id));
    const fresh: XpAward[] = [];
    const add = (id: string, xp: number, label: string, vars?: XpAward['vars']) => {
      if (have.has(id)) return;
      have.add(id);
      fresh.push({ id, xp, label, ...(vars ? { vars } : {}), at: Date.now() });
    };
    const cx = { typeOf, muscleOf };
    const prs = prCounts(workouts, typeOf);
    const now = new Date();

    // this week and last week (in case it was finished late on Sunday)
    for (const when of [now, subWeeks(now, 1)]) {
      const wk = weekId(when);
      const list = weeklyChallenges(workouts, cx, when, prs);
      let done = 0;
      for (const c of list)
        if (c.value >= c.target) {
          done++;
          add(`wc:${wk}:${c.kind}`, XP_REWARD.challenge, 'Weekly challenge done');
        }
      if (list.length && done === list.length) add(`wca:${wk}`, XP_REWARD.allChallenges, 'All weekly challenges done');
    }
    for (const when of [now, subMonths(now, 1)]) {
      const c = monthlyChallenge(workouts, cx, when, prs);
      if (c.value >= c.target) add(`mc:${monthId(when)}`, XP_REWARD.monthly, 'Monthly challenge done');
    }
    for (const md of medals ?? [])
      if (md.place >= 1 && md.place <= 3)
        add(`lg:${md.m}`, XP_REWARD.league[md.place - 1], 'Friends league: #{n} in {month}', { n: md.place, month: format(new Date(`${md.m}-01T12:00:00`), 'MMMM') });

    // year push-up challenge: every finished day (less for days caught up later)
    if (yc) {
      const st = computeYc(yc, workoutPushUps(workouts, yc.year, (id) => getExercise(id).name));
      for (const d of st.days) {
        if (d.status === 'done') add(`yc:${yc.year}:${d.day}`, YC_DAY_XP, 'Push-up year: day {n}', { n: d.day });
        else if (d.status === 'caught') add(`yc:${yc.year}:${d.day}`, YC_LATE_XP, 'Push-up year: day {n} caught up', { n: d.day });
      }
    }

    // holiday events: every finished challenge (only recent events: the log forgets after a year)
    for (const p of completedEvents(workouts, eventCtx, now))
      if (p.ev.end > now.getTime() - 60 * 864e5)
        p.rows.forEach((r, i) => r.done && add(`ev:${p.ev.key}:${i}`, r.c.xp, 'Event challenge: {name}', { name: t(r.c.title) }));

    if (uid) {
      for (const q of quests) if (q.done) add(`q:${q.id}`, XP_REWARD.quest, 'Friends Quest with @{nick}', { nick: q.nicks[q.members.find((m) => m !== uid)!] ?? '' });
      for (const d of duels) {
        if (!d.final) continue;
        const other = d.members.find((m) => m !== uid)!;
        const sc = duelScores(d, {});
        const nick = d.nicks[other] ?? '';
        const res = duelOutcome(sc, uid, other);
        if (res === 'win') add(`d:${d.id}`, XP_REWARD.duelWin, 'Won the battle vs @{nick}', { nick });
        else if (res === 'draw') add(`d:${d.id}`, XP_REWARD.duelDraw, 'Battle vs @{nick}: draw', { nick });
        else if ((sc[uid] ?? 0) > 0) add(`d:${d.id}`, XP_REWARD.duelLoss, 'Fought @{nick} in a battle', { nick });
      }
    }

    if (!fresh.length) return;
    const latest = useSettings.getState();
    const ids = new Set((latest.xpLog ?? []).map((a) => a.id));
    const add2 = fresh.filter((a) => !ids.has(a.id));
    if (!add2.length) return;
    // keep a year of history
    const keepFrom = Date.now() - 400 * 864e5;
    latest.update({ xpLog: [...(latest.xpLog ?? []).filter((a) => a.at >= keepFrom || a.id.startsWith('lg:') || a.id.startsWith('yc:')), ...add2] });
    const total = add2.reduce((n, a) => n + a.xp, 0);
    toast(add2.length === 1 ? `+${total} XP · ${awardText(add2[0])}` : t('+{n} XP from challenges and battles', { n: total }));
    if (latest.celebrations !== false) fanfare();
  }, [workouts, quests, duels, uid, medals, yc]);

  // battles: settle the ones whose week is over, drop unanswered or long-finished ones
  useEffect(() => {
    if (!uid || !workouts || !duels.length) return;
    const coef = fairness(bw, sex);
    const now = Date.now();
    for (const d of duels) {
      if (now < d.end) continue;
      // never accepted: the invitation simply runs out
      if (d.status !== 'on') {
        void social().then((so) => so.dropDuel(d.id));
        continue;
      }
      if (d.final) {
        // settled weeks ago (both have had their XP by now)
        if (now > d.end + 21 * 864e5) void social().then((so) => so.dropDuel(d.id));
        continue;
      }
      const other = d.members.find((m) => m !== uid)!;
      // one of the two settles it (the other steps in a day later if that one never shows up)
      if (uid !== d.members[0] && now < d.end + 864e5) continue;
      const from = +weekStart(d.end - 864e5);
      const mine = periodStats(workouts, d.week, from, +addDays(from, 7), coef, typeOf);
      void social().then(async (so) => {
        const p = await so.getProfile(other).catch(() => null);
        const theirs = p ? statsOf(p, d.week) : null;
        const final = duelScores({ ...d, final: undefined }, { [uid]: mine, [other]: theirs });
        await so.finalizeDuel(d.id, final);
      });
    }
  }, [uid, workouts, duels, bw, sex]);

  return null;
}

/** Sum of bonus XP given in a period. */
export function bonusBetween(log: XpAward[] | undefined, from: number, to: number) {
  return (log ?? []).reduce((n, a) => (a.at >= from && a.at < to ? n + a.xp : n), 0);
}

export const thisMonthStart = () => +startOfMonth(new Date());
