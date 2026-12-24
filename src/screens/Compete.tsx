import { addDays, addMonths, format, parse, startOfMonth, subMonths } from 'date-fns';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronRight, Info, MessageCircle, Scale, Shuffle, Swords, UserPlus, X, Zap } from 'lucide-react';
import { useEffect, useId, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAccount } from '../cloud/account';
import type { Duel, PublicProfile, Quest } from '../cloud/social';
import { useBadges, useSocial } from '../cloud/socialStore';
import { RankBadge, TierName } from '../components/RankBadge';
import { Avatar } from '../components/WorkoutFeed';
import { Header, Page, Sheet } from '../components/ui';
import { t } from '../i18n';
import { YearCard } from '../components/YearBits';
import { EventCard } from '../components/EventBits';
import {
  daysLeft,
  DUEL_KINDS,
  duelOutcome,
  duelScores,
  fairness,
  leagueSummary,
  monthId,
  monthlyBadges,
  monthlyChallenge,
  questMode,
  questOptions,
  questProgress,
  questStats,
  questValue,
  questWeekOf,
  statsOf,
  weekId,
  weeklyChallenges,
  weekStart,
  type Challenge,
  type DuelKind,
  type QuestKind,
  type QuestOption,
  type QuestWeek,
} from '../lib/compete';
import { getExercise, typeOf } from '../lib/exercises';
import { haptic } from '../lib/haptics';
import { useAllWorkouts } from '../lib/hooks';
import { fanfare } from '../lib/sound';
import { prCounts } from '../lib/stats';
import { compact, fmtDurationLong, kgTo } from '../lib/units';
import { useJourney, useLatestBodyweight, useRanks } from '../lib/useProgress';
import { levelFromXp, xpBetween, XP_REWARD } from '../lib/progress';
import { LevelBadge } from '../components/LevelBadge';
import { tierOf } from '../lib/ranks';
import { confirmDialog, toast } from '../state/dialog';
import { useSettings } from '../state/settings';
import type { Settings, Workout } from '../types';

const social = () => import('../cloud/social');
const muscleOf = (id: string) => getExercise(id).muscle;
const meRef = () => {
  const a = useAccount.getState();
  return { uid: a.uid!, nick: a.nick ?? '', avatar: useSettings.getState().avatar ?? null };
};
const vol = (kg: number, s: Settings) => `${compact(kgTo(kg, s.weightUnit))} ${s.weightUnit}`;

/* ------------------------------------------------------------------ medals */

const MEDAL = {
  gold: ['#fff3b0', '#f2b705', '#9a6200'],
  silver: ['#ffffff', '#b8c2cc', '#5b6672'],
  bronze: ['#ffd7b0', '#c27a3a', '#6e3a12'],
  quest: ['#c7d2fe', '#4f46e5', '#1e1b4b'],
} as const;
export type MedalKind = keyof typeof MEDAL;

/** Round medal on a ribbon with the month on it. */
export function MonthBadge({ m, kind, size = 64, locked }: { m: string; kind: MedalKind; size?: number; locked?: boolean }) {
  const id = useId().replace(/:/g, '');
  const [a, b, c] = MEDAL[kind];
  const d = parse(m, 'yyyy-MM', new Date());
  return (
    <svg width={size} height={size * 1.25} viewBox="0 0 80 100" style={locked ? { filter: 'grayscale(1)', opacity: 0.35 } : undefined}>
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={a} />
          <stop offset=".5" stopColor={b} />
          <stop offset="1" stopColor={c} />
        </linearGradient>
      </defs>
      <path d="M22 0 L36 34 L44 34 L30 0 Z" fill={kind === 'quest' ? '#4f46e5' : '#2563eb'} />
      <path d="M58 0 L44 34 L36 34 L50 0 Z" fill={kind === 'quest' ? '#a5b4fc' : '#e5262d'} />
      <circle cx="40" cy="62" r="32" fill={`url(#g${id})`} stroke={c} strokeWidth="2.5" />
      <circle cx="40" cy="62" r="25" fill="none" stroke="#ffffff70" strokeWidth="1.5" />
      <text x="40" y="61" textAnchor="middle" fontSize="15" fontWeight="900" fill={c} fontFamily="system-ui, sans-serif">
        {kind === 'gold' ? '1ST' : kind === 'silver' ? '2ND' : kind === 'bronze' ? '3RD' : '★'}
      </text>
      <text x="40" y="78" textAnchor="middle" fontSize="11" fontWeight="800" fill={c} fontFamily="system-ui, sans-serif">
        {format(d, 'MMM yy').toUpperCase()}
      </text>
    </svg>
  );
}

/* ------------------------------------------------------------------ challenges */

export function challengeText(c: Challenge, s: Settings) {
  switch (c.kind) {
    case 'sessions':
      return t('Train {n} times', { n: c.target });
    case 'volume':
      return t('Lift {v} in total', { v: vol(c.target, s) });
    case 'sets':
      return t('Complete {n} working sets', { n: c.target });
    case 'weekend':
      return t('Train on the weekend');
    case 'pr':
      return c.target === 1 ? t('Set a personal record') : t('Set {n} personal records', { n: c.target });
    case 'legs':
      return c.target === 1 ? t('Train legs') : t('Train legs {n} times', { n: c.target });
    case 'minutes':
      return t('Train for {n} minutes', { n: c.target });
    case 'exercises':
      return t('Do {n} different exercises', { n: c.target });
    case 'weeks':
      return t('Train every week of the month');
  }
}
export const ICON: Record<Challenge["kind"], string> = { sessions: '🏋️', volume: '🧱', sets: '🔁', weekend: '☀️', pr: '⚡', legs: '🦵', minutes: '⏱️', exercises: '🎯', weeks: '📅' };
const shown = (c: Challenge, s: Settings) => (c.kind === 'volume' ? `${vol(Math.min(c.value, c.target), s)} / ${vol(c.target, s)}` : `${Math.min(c.value, c.target)} / ${c.target}`);

/** Small "+100 XP" pill. */
export function XpChip({ xp, done, className = '' }: { xp: number; done?: boolean; className?: string }) {
  return (
    <span className={`inline-flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 font-display text-[10px] font-bold leading-none ${done ? 'bg-done/20 text-done' : 'bg-accent/15 text-accent'} ${className}`}>
      {done ? <Check size={10} strokeWidth={3.5} /> : <Zap size={10} fill="currentColor" />}+{xp} XP
    </span>
  );
}

function Bar({ value, target, color = 'grad' }: { value: number; target: number; color?: string }) {
  return (
    <div className="h-2 overflow-hidden rounded-full bg-white/10">
      <motion.div className={`h-full rounded-full ${color}`} initial={{ width: 0 }} animate={{ width: `${Math.min(100, (value / Math.max(1, target)) * 100)}%` }} transition={{ duration: 0.8, ease: 'easeOut' }} />
    </div>
  );
}

function ChallengeRow({ c, s, i }: { c: Challenge; s: Settings; i: number }) {
  const done = c.value >= c.target;
  return (
    <motion.div className="flex items-center gap-3" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.06 }}>
      <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-xl ${done ? 'grad' : 'bg-card2'}`}>{done ? <Check size={22} strokeWidth={3} /> : ICON[c.kind]}</div>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className={`truncate text-[15px] font-semibold ${done ? 'text-muted line-through' : ''}`}>{challengeText(c, s)}</span>
          <XpChip xp={XP_REWARD.challenge} done={done} />
        </div>
        <div className="mt-0.5 text-right font-display text-[11px] font-semibold text-muted">
          {shown(c, s)}
        </div>
        <div className="mt-1.5">
          <Bar value={c.value} target={c.target} />
        </div>
      </div>
    </motion.div>
  );
}

function SectionTitle({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <div className="label flex items-center gap-2">
        <span className="h-3 w-1 bg-accent" /> {children}
      </div>
      {right && <div className="text-xs text-muted">{right}</div>}
    </div>
  );
}

function WeeklyChallenges({ list, s }: { list: Challenge[]; s: Settings }) {
  const done = list.filter((c) => c.value >= c.target).length;
  const left = daysLeft('week');
  return (
    <div className="cut bg-card p-4">
      <SectionTitle right={t('{n} days left', { n: left })}>{t('Weekly challenges')}</SectionTitle>
      <div className="space-y-3.5">
        {list.map((c, i) => (
          <ChallengeRow key={c.kind} c={c} s={s} i={i} />
        ))}
      </div>
      <div className={`mt-4 rounded-xl px-3 py-2 text-center text-sm font-semibold ${done === list.length ? 'grad' : 'bg-card2 text-muted'}`}>
        {done === list.length ? t('All done this week — beast! 🔥') : t('{done} of {n} done', { done, n: list.length })}
        <span className="ml-1.5 opacity-80">· {done === list.length ? t('bonus earned') : t('all 3:')} +{XP_REWARD.allChallenges} XP</span>
      </div>
    </div>
  );
}

function MonthlyCard({ c, s }: { c: Challenge; s: Settings }) {
  const done = c.value >= c.target;
  return (
    <div className="cut relative overflow-hidden bg-card p-4">
      <div className="absolute inset-0 opacity-20" style={{ background: 'radial-gradient(circle at 85% 30%, #6366f1, transparent 60%)' }} />
      <div className="relative">
        <SectionTitle right={t('{n} days left', { n: daysLeft('month') })}>{t('Monthly challenge')}</SectionTitle>
        <div className="flex items-center gap-4">
          <motion.div animate={done ? { rotate: [0, -8, 8, 0] } : {}} transition={{ duration: 0.8 }}>
            <MonthBadge m={monthId(new Date())} kind="quest" size={64} locked={!done} />
          </motion.div>
          <div className="min-w-0 flex-1">
            <div className="font-display text-xl font-bold uppercase leading-tight">{challengeText(c, s)}</div>
            <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
              {done ? t('Badge earned!') : t('Finish it to earn this month’s badge')} <XpChip xp={XP_REWARD.monthly} done={done} />
            </div>
            <div className="mt-2">
              <Bar value={c.value} target={c.target} color="bg-indigo-500" />
            </div>
            <div className="mt-1 text-right font-display text-xs text-muted">{shown(c, s)}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ friends */

/** Profiles of everyone you follow or who follows you, refreshed whenever this tab is opened. */
function useLeagueFriends(active: boolean) {
  const uid = useAccount((a) => a.uid);
  const following = useAccount((a) => a.following);
  const followers = useSocial((s) => s.followers);
  const [list, setList] = useState<PublicProfile[] | null>(null);
  const ids = [...new Set([...following, ...followers.filter((f) => f.status === 'accepted').map((f) => f.uid)])].filter((x) => x !== uid);
  const key = ids.sort().join();
  useEffect(() => {
    if (!uid || !active) return;
    void social().then((s) => s.getProfiles(ids).then(setList));
  }, [uid, key, active]);
  return list;
}

export const QUEST_EMOJI: Record<QuestKind, string> = {
  sessions: '🏋️', sets: '🔁', volume: '⚖️', reps: '🔢', minutes: '⏱️', prs: '🏆',
  legs: '🦵', back: '🦅', chest: '🦍', shoulders: '🥥', arms: '💪', core: '🧱',
  both: '👯', weekend: '🌅', sameday: '📅', tagteam: '🏃',
};

export function questText(kind: QuestKind, goal: number, s: Settings) {
  const n = { n: goal };
  switch (kind) {
    case 'sessions': return t('Train {n} times between you', n);
    case 'sets': return t('Do {n} sets between you', n);
    case 'volume': return t('Lift {v} between you', { v: vol(goal, s) });
    case 'reps': return t('Do {n} reps between you', n);
    case 'minutes': return t('Train for {d} between you', { d: fmtDurationLong(goal * 60) });
    case 'prs': return t('Set {n} PRs between you', n);
    case 'legs': return t('Do {n} leg sets between you', n);
    case 'back': return t('Do {n} back sets between you', n);
    case 'chest': return t('Do {n} chest sets between you', n);
    case 'shoulders': return t('Do {n} shoulder sets between you', n);
    case 'arms': return t('Do {n} arm sets between you', n);
    case 'core': return t('Do {n} core sets between you', n);
    case 'both': return t('Each of you trains {n} times', n);
    case 'weekend': return t('Both of you train this weekend');
    case 'sameday': return goal === 1 ? t('Train on the same day') : t('Train on the same day {n} times', n);
    case 'tagteam': return t('Train on {n} different days between you', n);
    default: return t('Friends Quest');
  }
}

function questHint(kind: QuestKind, goal: number) {
  switch (questMode(kind)) {
    case 'sum': return t('Your numbers add up: every workout either of you logs counts.');
    case 'each': return kind === 'weekend' ? t('Each of you needs a workout on Saturday or Sunday.') : t('Each of you needs {n} workouts this week.', { n: goal });
    default: return kind === 'sameday' ? t("You both log a workout on the same date. You don't have to be in the same gym.") : t('Tag team: a day counts when at least one of you trains.');
  }
}

/** Mon–Sun strip: which days each of you trained. */
function WeekStrip({ a, b }: { a: number; b: number }) {
  const w0 = weekStart(new Date());
  return (
    <div className="mt-3 grid grid-cols-7 gap-1.5">
      {Array.from({ length: 7 }, (_, i) => {
        const me = (a >> i) & 1;
        const them = (b >> i) & 1;
        return (
          <div key={i} className="flex flex-col items-center gap-1">
            <div className="flex h-8 w-full overflow-hidden rounded-lg bg-white/10">
              <div className={`flex-1 ${me ? 'grad' : ''}`} />
              <div className={`flex-1 ${them ? 'bg-sky-400' : ''}`} />
            </div>
            <div className="text-[10px] uppercase text-muted">{format(addDays(w0, i), 'EEEEE')}</div>
          </div>
        );
      })}
    </div>
  );
}

function FriendsQuest({ friends, workouts, prs, s }: { friends: PublicProfile[] | null; workouts: Workout[]; prs: Map<string, number>; s: Settings }) {
  const uid = useAccount((a) => a.uid)!;
  const week = weekId(new Date());
  const quest = useSocial((st) => st.quests.find((q) => q.week === week));
  const mine = useMemo(() => questStats(workouts, { typeOf, muscleOf }, new Date(), prs), [workouts, prs]);
  const [picker, setPicker] = useState(false);
  const [partner, setPartner] = useState<PublicProfile | null>(null);
  const [round, setRound] = useState(0);
  const nav = useNavigate();
  const options = useMemo(
    () => (partner ? questOptions({ cur: mine.qw, avg: mine.qa }, { cur: questWeekOf(partner, week), avg: partner.qa }, new Date(), `${partner.uid}|${round}`) : []),
    [partner, round, mine],
  );

  const start = async (p: PublicProfile, o: QuestOption) => {
    setPartner(null);
    try {
      await (await social()).startQuest(meRef(), p, week, o.kind, o.goal);
      haptic('success');
      toast(t('Quest started with @{nick}', { nick: p.nick }));
    } catch {
      toast(t('No internet connection'));
    }
  };

  if (quest) return <ActiveQuest q={quest} uid={uid} friends={friends} mine={mine.qw} s={s} />;
  return (
    <div className="cut relative overflow-hidden bg-card p-4">
      <div className="absolute inset-0 opacity-25" style={{ background: 'radial-gradient(circle at 15% 20%, #38bdf8, transparent 55%), radial-gradient(circle at 90% 90%, #f97316, transparent 55%)' }} />
      <div className="relative">
        <SectionTitle>{t('Friends Quest')}</SectionTitle>
        <div className="flex items-center gap-4">
          <div className="text-5xl">🤝</div>
          <div className="text-sm text-white/85">
            {t('Team up with a friend: one shared goal for the week. Finish it together to earn the Dynamic Duo decoration.')} <XpChip xp={XP_REWARD.quest} className="align-middle" />
          </div>
        </div>
        <button onClick={() => (friends?.length ? setPicker(true) : nav('/social?tab=friends'))} className="press cut-sm grad mt-4 w-full py-3 font-display font-bold uppercase tracking-wider">
          {friends?.length ? t('Start a quest') : t('Find friends first')}
        </button>
      </div>
      <Sheet open={picker} onClose={() => setPicker(false)} title={t('Pick your partner')}>
        <div className="space-y-1.5 px-4 pt-2">
          {(friends ?? []).map((p) => (
            <button
              key={p.uid}
              onClick={() => {
                setPicker(false);
                setRound(0);
                setPartner(p);
              }}
              className="press cut-sm flex w-full items-center gap-3 bg-card2 p-2.5 text-left"
            >
              <div className="p-1">
                <Avatar size={40} src={p.avatar ?? null} initial={p.nick} deco={p.deco ?? null} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold">@{p.nick}</div>
                <div className="text-xs text-muted">{t('{n} sessions this week', { n: statsOf(p, week)?.n ?? 0 })}</div>
              </div>
              <ChevronRight size={18} className="text-muted" />
            </button>
          ))}
        </div>
      </Sheet>
      <Sheet open={!!partner} onClose={() => setPartner(null)} title={partner ? t('Quest with @{nick}', { nick: partner.nick }) : ''}>
        <div className="space-y-2 px-4 pt-2">
          <div className="text-sm text-muted">{t('Pick a goal for this week. They are based on how you both usually train.')}</div>
          <AnimatePresence mode="popLayout" initial={false}>
            {options.map((o, i) => (
              <motion.button
                key={`${round}-${o.kind}`}
                initial={{ opacity: 0, x: 30 }}
                animate={{ opacity: 1, x: 0, transition: { delay: i * 0.05 } }}
                exit={{ opacity: 0, x: -30 }}
                onClick={() => partner && void start(partner, o)}
                className="press cut-sm flex w-full items-center gap-3 bg-card2 p-3 text-left"
              >
                <div className="w-10 shrink-0 text-center text-3xl">{QUEST_EMOJI[o.kind]}</div>
                <div className="min-w-0 flex-1">
                  <div className="font-display text-lg font-bold uppercase leading-tight">{questText(o.kind, o.goal, s)}</div>
                  <div className="mt-0.5 text-xs text-muted">{questHint(o.kind, o.goal)}</div>
                </div>
                <ChevronRight size={18} className="shrink-0 text-muted" />
              </motion.button>
            ))}
          </AnimatePresence>
          <button onClick={() => (haptic(), setRound((r) => r + 1))} className="press flex w-full items-center justify-center gap-2 py-3 text-sm font-semibold text-accent">
            <Shuffle size={16} /> {t('Show other ideas')}
          </button>
        </div>
      </Sheet>
    </div>
  );
}

function ActiveQuest({ q, uid, friends, mine, s }: { q: Quest; uid: string; friends: PublicProfile[] | null; mine: QuestWeek; s: Settings }) {
  const other = q.members.find((m) => m !== uid)!;
  const p = friends?.find((f) => f.uid === other);
  const theirs = p ? questWeekOf(p, q.week) : null;
  const mode = questMode(q.kind);
  const a = questValue(q.kind, mine);
  const b = questValue(q.kind, theirs);
  const total = questProgress(q.kind, mine, theirs);
  const done = total >= q.goal;
  useEffect(() => {
    if (done && !q.done && p) {
      void social().then((so) => so.finishQuest(q.id));
      haptic('success');
      fanfare();
    }
  }, [done, q.done, !!p]);
  const fmt = (x: number) => (q.kind === 'volume' ? vol(x, s) : q.kind === 'minutes' ? fmtDurationLong(x * 60) : String(x));
  const pct = (x: number) => Math.min(100, (x / q.goal) * 100);
  const leave = async () => {
    if (await confirmDialog(t('Leave the quest?'), t('You can start a new one with someone else.'), t('Leave'), true)) await (await social()).leaveQuest(q.id);
  };
  const members = [
    { u: uid, nick: t('You'), avatar: useSettings.getState().avatar, v: a, c: 'grad' },
    { u: other, nick: '@' + q.nicks[other], avatar: p?.avatar ?? q.avatars?.[other] ?? null, v: b, c: 'bg-sky-400' },
  ];
  return (
    <div className="cut relative overflow-hidden bg-card p-4">
      <div className="absolute inset-0 opacity-25" style={{ background: 'radial-gradient(circle at 10% 10%, rgb(var(--accent)), transparent 55%), radial-gradient(circle at 95% 95%, #38bdf8, transparent 55%)' }} />
      <div className="relative">
        <SectionTitle
          right={
            !done ? (
              <button onClick={leave} className="flex items-center gap-1">
                {t('{n} days left', { n: daysLeft('week') })} <X size={14} />
              </button>
            ) : undefined
          }
        >
          {t('Friends Quest')}
        </SectionTitle>
        <div className="flex items-start gap-3">
          <div className="text-4xl leading-none">{QUEST_EMOJI[q.kind] ?? '🤝'}</div>
          <div className="min-w-0">
            <div className="font-display text-xl font-bold uppercase leading-tight">{questText(q.kind, q.goal, s)}</div>
            <div className="mt-0.5 text-xs text-muted">{questHint(q.kind, q.goal)}</div>
          </div>
        </div>

        {mode === 'sum' && (
          <div className="mt-3 flex h-4 overflow-hidden rounded-full bg-white/10">
            <motion.div className="grad h-full" initial={{ width: 0 }} animate={{ width: `${pct(a)}%` }} transition={{ duration: 0.8 }} />
            <motion.div className="h-full bg-sky-400" initial={{ width: 0 }} animate={{ width: `${Math.min(100 - pct(a), pct(b))}%` }} transition={{ duration: 0.8, delay: 0.2 }} />
          </div>
        )}
        {mode === 'each' &&
          members.map((m, i) => (
            <div key={m.u} className="mt-2.5 flex items-center gap-2">
              <div className="w-24 truncate text-xs font-semibold">{m.nick}</div>
              <div className="h-3 flex-1 overflow-hidden rounded-full bg-white/10">
                <motion.div className={`h-full ${m.c}`} initial={{ width: 0 }} animate={{ width: `${pct(m.v)}%` }} transition={{ duration: 0.8, delay: i * 0.2 }} />
              </div>
              <div className="w-10 text-right font-display text-xs text-muted">
                {Math.min(m.v, q.goal)}/{q.goal}
              </div>
            </div>
          ))}
        {mode === 'days' && (
          <div className="mt-3 h-4 overflow-hidden rounded-full bg-white/10">
            <motion.div className="h-full bg-gradient-to-r from-[rgb(var(--accent))] to-sky-400" initial={{ width: 0 }} animate={{ width: `${pct(total)}%` }} transition={{ duration: 0.8 }} />
          </div>
        )}
        {mode !== 'each' && (
          <div className="mt-1 text-right font-display text-xs text-muted">
            {fmt(Math.min(total, q.goal))} / {fmt(q.goal)}
          </div>
        )}
        {(mode === 'days' || q.kind === 'both' || q.kind === 'weekend') && <WeekStrip a={mine.d} b={theirs?.d ?? 0} />}

        <div className="mt-3 grid grid-cols-2 gap-2">
          {members.map((m) => (
            <div key={m.u} className="flex items-center gap-2 rounded-xl bg-card2 p-2">
              {m.u === uid ? <Avatar size={34} deco={null} /> : <Avatar size={34} src={m.avatar ?? null} initial={m.nick.replace('@', '')} deco={null} />}
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold">{m.nick}</div>
                <div className="flex items-center gap-1 text-xs text-muted">
                  <span className={`h-2 w-2 rounded-full ${m.c}`} /> {mode === 'days' ? t('{n} days', { n: m.v }) : fmt(m.v)}
                </div>
              </div>
            </div>
          ))}
        </div>
        {done && (
          <motion.div className="mt-3 rounded-xl bg-done/15 px-3 py-2 text-center text-sm font-semibold text-done" initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
            {t('Quest complete! 🎉 Great teamwork.')} +{XP_REWARD.quest} XP
          </motion.div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ battles */

export const DUEL_INFO: Record<DuelKind, { icon: string; title: string; hint: string }> = {
  pts: { icon: '⚡', title: 'Most league points', hint: 'Balanced for bodyweight and sex: a fair fight against anyone.' },
  n: { icon: '🏋️', title: 'Most workouts', hint: 'Every session you log counts.' },
  s: { icon: '🔁', title: 'Most working sets', hint: 'Warm-up sets don’t count.' },
  v: { icon: '🧱', title: 'Most volume', hint: 'Total weight lifted. Fairest between lifters of a similar size.' },
};

const duelFmt = (kind: DuelKind, v: number, s: Settings) => (kind === 'v' ? vol(v, s) : kind === 'pts' ? `${v.toLocaleString('en-US')} ${t('pts')}` : String(v));

/** 1-on-1 battles: challenge a friend to beat you at something until Sunday night. */
function Battles({ friends, cur, s }: { friends: PublicProfile[] | null; cur: ReturnType<typeof leagueSummary>; s: Settings }) {
  const uid = useAccount((a) => a.uid)!;
  const duels = useSocial((st) => st.duels);
  const loc = useLocation();
  const nav = useNavigate();
  const week = cur.wk.id;
  const [picker, setPicker] = useState(false);
  const [rival, setRival] = useState<PublicProfile | null>(null);
  const now = Date.now();
  // this week's battles, plus results of last week's for a few days
  const shown = duels
    .filter((d) => d.week === week || (now < d.end + 3 * 864e5 && d.status === 'on'))
    .sort((a, b) => rankOf(a) - rankOf(b) || b.at - a.at);
  function rankOf(d: Duel) {
    if (d.status === 'pending' && d.from !== uid) return 0;
    if (now >= d.end) return 3;
    return d.status === 'on' ? 1 : 2;
  }
  const busy = new Set(duels.filter((d) => d.week === week).flatMap((d) => d.members));
  const free = (friends ?? []).filter((f) => !busy.has(f.uid));

  // a friend's profile can open this with ?duel=<uid>
  useEffect(() => {
    const want = new URLSearchParams(loc.search).get('duel');
    if (!want || !friends) return;
    const p = friends.find((f) => f.uid === want);
    nav('/compete', { replace: true });
    if (!p) return;
    if (busy.has(p.uid)) toast(t('You already have a battle with @{nick} this week', { nick: p.nick }));
    else setRival(p);
  }, [loc.search, friends]);

  const start = async (p: PublicProfile, kind: DuelKind) => {
    setRival(null);
    try {
      const end = +addDays(weekStart(new Date()), 7);
      await (await social()).startDuel(meRef(), p, week, end, kind, { [uid]: cur.wk[kind], [p.uid]: statsOf(p, week)?.[kind] ?? 0 });
      haptic('success');
      toast(t('Battle sent to @{nick} ⚔️', { nick: p.nick }));
    } catch {
      toast(t('No internet connection'));
    }
  };

  return (
    <div className="cut relative overflow-hidden bg-card p-4">
      <div className="absolute inset-0 opacity-25" style={{ background: 'radial-gradient(circle at 0% 0%, rgb(var(--accent)), transparent 50%), radial-gradient(circle at 100% 100%, #38bdf8, transparent 50%)' }} />
      <div className="relative">
        <SectionTitle right={t('{n} days left', { n: daysLeft('week') })}>{t('Battles')}</SectionTitle>
        {shown.length === 0 && (
          <div className="flex items-center gap-4">
            <div className="text-5xl">⚔️</div>
            <div className="text-sm text-white/85">
              {t('Challenge a friend to a 1-on-1 until Sunday night. Only what you both do from now on counts.')}
              <div className="mt-1.5 flex flex-wrap gap-1">
                <XpChip xp={XP_REWARD.duelWin} /> <span className="text-[11px] text-muted">{t('for the winner')}</span>
              </div>
            </div>
          </div>
        )}
        <div className="space-y-2.5">
          <AnimatePresence initial={false}>
            {shown.map((d) => (
              <motion.div key={d.id} layout initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }}>
                <DuelCard d={d} uid={uid} friends={friends} cur={cur} s={s} onRematch={(p) => setRival(p)} canRematch={(id) => !busy.has(id)} />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
        <button
          onClick={() => (friends?.length ? (free.length ? setPicker(true) : toast(t('You’re already battling all your friends this week'))) : nav('/social?tab=friends'))}
          className="press cut-sm grad mt-4 flex w-full items-center justify-center gap-2 py-3 font-display font-bold uppercase tracking-wider"
        >
          <Swords size={18} /> {friends?.length ? t('Challenge a friend') : t('Find friends first')}
        </button>
      </div>

      <Sheet open={picker} onClose={() => setPicker(false)} title={t('Who do you want to battle?')}>
        <div className="space-y-1.5 px-4 pt-2">
          {free.map((p) => (
            <button key={p.uid} onClick={() => (setPicker(false), setRival(p))} className="press cut-sm flex w-full items-center gap-3 bg-card2 p-2.5 text-left">
              <div className="p-1">
                <Avatar size={40} src={p.avatar ?? null} initial={p.nick} deco={p.deco ?? null} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold">@{p.nick}</div>
                <div className="text-xs text-muted">
                  {t('Level {n}', { n: p.level ?? 1 })} · {t('{n} sessions this week', { n: statsOf(p, week)?.n ?? 0 })}
                </div>
              </div>
              <Swords size={18} className="text-accent" />
            </button>
          ))}
        </div>
      </Sheet>
      <Sheet open={!!rival} onClose={() => setRival(null)} title={rival ? t('Battle @{nick}', { nick: rival.nick }) : ''}>
        <div className="space-y-2 px-4 pt-2">
          <div className="text-sm text-muted">{t('Pick what you fight over. It runs until Sunday night ({n} days).', { n: daysLeft('week') })}</div>
          {DUEL_KINDS.map((k, i) => (
            <motion.button
              key={k}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0, transition: { delay: i * 0.04 } }}
              onClick={() => rival && void start(rival, k)}
              className="press cut-sm flex w-full items-center gap-3 bg-card2 p-3 text-left"
            >
              <div className="w-10 shrink-0 text-center text-3xl">{DUEL_INFO[k].icon}</div>
              <div className="min-w-0 flex-1">
                <div className="font-display text-lg font-bold uppercase leading-tight">{t(DUEL_INFO[k].title)}</div>
                <div className="mt-0.5 text-xs text-muted">{t(DUEL_INFO[k].hint)}</div>
              </div>
              <ChevronRight size={18} className="shrink-0 text-muted" />
            </motion.button>
          ))}
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 pt-2 text-xs text-muted">
            <span>
              {t('Win')} <b className="text-accent">+{XP_REWARD.duelWin} XP</b>
            </span>
            <span>
              {t('Tie')} <b className="text-white">+{XP_REWARD.duelDraw} XP</b>
            </span>
            <span>
              {t('Lose but show up')} <b className="text-white">+{XP_REWARD.duelLoss} XP</b>
            </span>
          </div>
        </div>
      </Sheet>
    </div>
  );
}

function DuelCard({ d, uid, friends, cur, s, onRematch, canRematch }: { d: Duel; uid: string; friends: PublicProfile[] | null; cur: ReturnType<typeof leagueSummary>; s: Settings; onRematch: (p: PublicProfile) => void; canRematch: (uid: string) => boolean }) {
  const other = d.members.find((m) => m !== uid)!;
  const p = friends?.find((f) => f.uid === other);
  const nick = d.nicks[other] ?? '';
  const over = Date.now() >= d.end;
  const mineNow = cur.wk.id === d.week ? cur.wk : cur.pw.id === d.week ? cur.pw : null;
  const sc = duelScores(d, { [uid]: mineNow, [other]: p ? statsOf(p, d.week) : null });
  const a = sc[uid] ?? 0;
  const b = sc[other] ?? 0;
  const share = a + b ? a / (a + b) : 0.5;
  const result = d.final ? duelOutcome(sc, uid, other) : null;
  const incoming = d.status === 'pending' && d.from !== uid;
  const waiting = d.status === 'pending' && d.from === uid;
  const fmt = (v: number) => duelFmt(d.kind, v, s);
  const so = social;

  const accept = async () => {
    haptic('success');
    await (await so()).acceptDuel(meRef(), d).catch(() => toast(t('No internet connection')));
  };
  const drop = async (ask: string) => {
    if (await confirmDialog(ask, t('@{nick} will see that it’s off.', { nick }), t('Yes'), true)) await (await so()).dropDuel(d.id);
  };

  const side = (who: 'me' | 'them') => (
    <div className={`flex min-w-0 flex-1 flex-col items-center gap-1 ${who === 'them' ? 'order-3' : ''}`}>
      {who === 'me' ? <Avatar size={44} /> : <Avatar size={44} src={p?.avatar ?? d.avatars?.[other] ?? null} initial={nick} deco={p?.deco ?? null} />}
      <div className="max-w-full truncate text-xs font-semibold">{who === 'me' ? t('You') : '@' + nick}</div>
      <div className={`font-display text-xl font-bold leading-none ${who === 'me' ? 'text-accent' : 'text-sky-400'}`}>{fmt(who === 'me' ? a : b)}</div>
    </div>
  );

  return (
    <div className={`rounded-2xl bg-card2/90 p-3 ${incoming ? 'ring-2 ring-accent' : ''}`}>
      <div className="mb-2 flex items-center justify-between gap-2 text-xs">
        <span className="flex min-w-0 items-center gap-1.5 font-semibold">
          <span className="text-base leading-none">{DUEL_INFO[d.kind].icon}</span>
          <span className="truncate">{t(DUEL_INFO[d.kind].title)}</span>
        </span>
        {!over && !incoming && (
          <button onClick={() => void drop(waiting ? t('Cancel this battle?') : t('Give up this battle?'))} className="flex shrink-0 items-center text-muted" aria-label={t('Cancel')}>
            <X size={15} />
          </button>
        )}
      </div>
      <div className="flex items-center gap-2">
        {side('me')}
        <div className="order-2 flex shrink-0 flex-col items-center">
          <motion.div animate={d.status === 'on' && !over ? { rotate: [0, -12, 12, 0] } : {}} transition={{ duration: 0.6, repeat: 2, repeatDelay: 2.5 }}>
            <Swords size={26} className="text-white/80" />
          </motion.div>
          <span className="font-display text-[11px] font-bold tracking-widest text-muted">VS</span>
        </div>
        {side('them')}
      </div>
      {d.status === 'on' && (
        <div className="relative mt-3 h-2.5 overflow-hidden rounded-full bg-sky-400">
          <motion.div className="grad absolute inset-y-0 left-0" initial={{ width: '50%' }} animate={{ width: `${share * 100}%` }} transition={{ type: 'spring', stiffness: 90, damping: 16 }} />
          <div className="absolute inset-y-0 left-1/2 w-[2px] -translate-x-1/2 bg-bg/60" />
        </div>
      )}
      <div className="mt-2.5 text-center text-sm">
        {incoming ? (
          <>
            <div className="text-white/85">{t('@{nick} challenged you!', { nick })}</div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button onClick={() => void drop(t('Decline the battle?'))} className="press rounded-xl bg-white/10 py-2.5 font-semibold">
                {t('Decline')}
              </button>
              <button onClick={() => void accept()} className="press grad rounded-xl py-2.5 font-display font-bold uppercase tracking-wider">
                {t('Accept')}
              </button>
            </div>
          </>
        ) : waiting ? (
          <span className="text-muted">{t('Waiting for @{nick} to accept…', { nick })}</span>
        ) : result ? (
          <div className="space-y-2">
            <motion.div
              className={`rounded-xl px-3 py-2 font-display text-lg font-bold uppercase ${result === 'win' ? 'grad' : result === 'draw' ? 'bg-white/10' : 'bg-sky-400/20 text-sky-300'}`}
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 260, damping: 14 }}
            >
              {result === 'win'
                ? `🏆 ${t('Victory!')} +${XP_REWARD.duelWin} XP`
                : result === 'draw'
                  ? `🤝 ${t('Tie')} +${XP_REWARD.duelDraw} XP`
                  : `${t('@{nick} won', { nick })}${a > 0 ? ` · +${XP_REWARD.duelLoss} XP` : ''}`}
            </motion.div>
            {p && canRematch(p.uid) && (
              <button onClick={() => onRematch(p)} className="press w-full py-1 text-sm font-semibold text-accent">
                {t('Rematch this week')}
              </button>
            )}
          </div>
        ) : over ? (
          <span className="text-muted">{t('Time’s up! Counting the results…')}</span>
        ) : (
          <span className={a === b ? 'text-muted' : a > b ? 'font-semibold text-accent' : 'font-semibold text-sky-300'}>
            {a === b ? t('All square. Next workout takes the lead!') : a > b ? t('You lead by {v}', { v: fmt(a - b) }) : t('@{nick} leads by {v}. Time to train!', { nick, v: fmt(b - a) })}
          </span>
        )}
      </div>
    </div>
  );
}

/** Level, XP this week and strength rank: what all of this is for. */
function StatusCard({ ws }: { ws: Workout[] }) {
  const nav = useNavigate();
  const journey = useJourney();
  const { ctx, data: ranks } = useRanks();
  const xpLog = useSettings((s) => s.xpLog);
  const lvl = levelFromXp(journey?.xp ?? 0);
  const w0 = +weekStart(new Date());
  const weekXp = journey ? xpBetween(journey, ws, xpLog ?? [], w0, w0 + 7 * 864e5) : 0;
  const overall = ranks?.overall ?? null;
  return (
    <div className="grid grid-cols-2 gap-3">
      <button onClick={() => nav('/levels')} className="press cut relative flex items-center gap-2.5 overflow-hidden bg-card p-3 text-left">
        <LevelBadge level={lvl.level} size={46} />
        <div className="min-w-0 flex-1">
          <div className="label !text-[9px]">{t('Level {n}', { n: lvl.level })}</div>
          <div className="font-display text-lg font-bold leading-tight text-accent">+{weekXp.toLocaleString()} XP</div>
          <div className="text-[10px] text-muted">{t('this week')}</div>
          <div className="mt-1 h-1 overflow-hidden rounded-full bg-white/10">
            <motion.div className="grad h-full" initial={{ width: 0 }} animate={{ width: `${(lvl.into / lvl.need) * 100}%` }} transition={{ duration: 0.9 }} />
          </div>
        </div>
      </button>
      <button onClick={() => nav('/ranks')} className="press cut relative flex items-center gap-2.5 overflow-hidden bg-card p-3 text-left">
        {overall != null && <div className="absolute inset-0 opacity-25" style={{ background: `radial-gradient(circle at 15% 50%, ${tierOf(overall).c[1]}, transparent 65%)` }} />}
        <RankBadge score={ctx === null ? null : overall} size={46} />
        <div className="relative min-w-0 flex-1">
          <div className="label !text-[9px]">{t('Strength rank')}</div>
          {ctx === null ? <div className="text-xs text-white/80">{t('Tap to unlock')}</div> : <TierName score={overall} className="block truncate text-lg leading-tight" />}
          {overall != null && <div className="font-display text-xs text-muted">{overall} pts</div>}
        </div>
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ league */

type Metric = 'pts' | 'xp' | 'n' | 'v';

function League({ friends, cur, s, coefSet, myXp }: { friends: PublicProfile[] | null; cur: ReturnType<typeof leagueSummary>; s: Settings; coefSet: boolean; myXp: { wk: number; mo: number } }) {
  const uid = useAccount((a) => a.uid)!;
  const nav = useNavigate();
  const [period, setPeriod] = useState<'week' | 'month'>('month');
  const [metric, setMetric] = useState<Metric>('pts');
  const [info, setInfo] = useState(false);
  const id = period === 'week' ? cur.wk.id : cur.mo.id;
  const mine = period === 'week' ? cur.wk : cur.mo;
  const rows = [
    { uid, nick: t('You'), avatar: useSettings.getState().avatar ?? null, deco: s.deco ?? null, st: mine, fair: coefSet, me: true, xp: period === 'week' ? myXp.wk : myXp.mo },
    ...(friends ?? []).map((p) => {
      const x = period === 'week' ? p.xpw : p.xpm;
      return { uid: p.uid, nick: '@' + p.nick, avatar: p.avatar ?? null, deco: p.deco ?? null, st: statsOf(p, id), fair: !!p.fair, me: false, xp: x?.id === id ? x.v : 0 };
    }),
  ]
    .map((r) => ({ ...r, val: metric === 'xp' ? r.xp : r.st ? r.st[metric] : 0 }))
    .sort((a, b) => b.val - a.val || (a.me ? -1 : 1));
  const top = rows[0]?.val ?? 0;
  const lm = monthId(subMonths(new Date(), 1));
  const last = (s.medals ?? []).find((m) => m.m === lm);
  const fmt = (v: number) => (metric === 'v' ? vol(v, s) : metric === 'pts' ? `${v.toLocaleString('en-US')} ${t('pts')}` : metric === 'xp' ? `${v.toLocaleString('en-US')} XP` : String(v));

  return (
    <div className="cut bg-card p-4">
      <SectionTitle
        right={
          <button onClick={() => setInfo(true)} className="flex items-center gap-1">
            <Info size={14} /> {t('How it works')}
          </button>
        }
      >
        {t('Friends league')}
      </SectionTitle>
      <div className="mb-2 grid grid-cols-2 rounded-xl bg-card2 p-1">
        {(['week', 'month'] as const).map((p) => (
          <button key={p} onClick={() => setPeriod(p)} className={`relative z-10 py-1.5 text-sm font-semibold ${period === p ? 'text-ink' : 'text-white/70'}`}>
            {period === p && <motion.span layoutId="league-period" className="absolute inset-0 -z-10 rounded-lg bg-accent" />}
            {p === 'week' ? t('This week') : t('This month')}
          </button>
        ))}
      </div>
      <div className="mb-3 flex gap-1.5">
        {(
          [
            ['pts', t('Points')],
            ['xp', 'XP'],
            ['n', t('Sessions')],
            ['v', t('Volume')],
          ] as [Metric, string][]
        ).map(([m, label]) => (
          <button key={m} onClick={() => setMetric(m)} className={`rounded-full px-3 py-1 text-xs font-semibold ${metric === m ? 'bg-accent text-ink' : 'bg-card2 text-white/70'}`}>
            {label}
          </button>
        ))}
      </div>
      {!coefSet && (
        <button onClick={() => nav('/ranks')} className="press mb-3 flex w-full items-center gap-2 rounded-xl bg-warn/15 px-3 py-2 text-left text-xs text-warn">
          <Scale size={16} className="shrink-0" /> {t('Set your sex and bodyweight so your points are balanced fairly.')}
        </button>
      )}
      {friends === null && <div className="py-4 text-center text-sm text-muted">{t('Loading…')}</div>}
      <div className="space-y-1.5">
        <AnimatePresence initial={false}>
          {rows.map((r, i) => (
            <motion.button
              layout
              key={r.uid}
              onClick={() => !r.me && nav(`/u/${r.uid}`)}
              className={`flex w-full items-center gap-3 rounded-xl p-2 text-left ${r.me ? 'bg-accent/15 ring-1 ring-accent/50' : 'bg-card2'}`}
            >
              <div className="w-7 shrink-0 text-center font-display text-lg font-bold">{r.val > 0 && i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</div>
              <Avatar size={36} src={r.avatar} initial={r.nick.replace('@', '')} deco={null} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1 truncate text-sm font-semibold">
                  {r.nick}
                  {!r.fair && metric === 'pts' && <Scale size={12} className="shrink-0 text-muted" aria-label={t('Not balanced')} />}
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <motion.div className={`h-full rounded-full ${r.me ? 'grad' : 'bg-sky-400'}`} initial={{ width: 0 }} animate={{ width: `${top ? (r.val / top) * 100 : 0}%` }} transition={{ duration: 0.7 }} />
                </div>
              </div>
              <div className="shrink-0 text-right font-display text-sm font-bold">{fmt(r.val)}</div>
            </motion.button>
          ))}
        </AnimatePresence>
      </div>
      {friends?.length === 0 && (
        <button onClick={() => nav('/social?tab=friends')} className="press mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-card2 py-3 text-sm font-semibold text-accent">
          <UserPlus size={16} /> {t('Add friends to compete')}
        </button>
      )}
      <div className="mt-3 text-center text-xs text-muted">
        {period === 'month' ? t('Ends in {n} days · top 3 win a medal, #1 the Monthly Champion decoration', { n: daysLeft('month') }) : t('Resets in {n} days', { n: daysLeft('week') })}
      </div>
      {last && last.place > 0 && (
        <div className="mt-2 text-center text-xs font-semibold">
          {t('Last month: #{n} of {of}', { n: last.place, of: last.of })} {['🥇', '🥈', '🥉'][last.place - 1] ?? ''}
        </div>
      )}
      <Sheet open={info} onClose={() => setInfo(false)} title={t('Friends league')}>
        <div className="space-y-3 px-5 pb-4 pt-2 text-sm text-white/85">
          <p>{t('Everyone you follow and everyone who follows you is in your league. It runs every week and every month.')}</p>
          <p>
            <b>{t('Points')}</b>: {t('1 point for every 100 kg you lift + 20 points for every session.')}
          </p>
          <p>{t('To keep it fair, lifted weight is adjusted for bodyweight and sex with the DOTS formula used in powerlifting — a lighter lifter or a woman gets more points for the same weight. Your bodyweight itself is not shown to anyone.')}</p>
          <p>{t('At the end of each month the top 3 get a medal for their trophy cabinet. The winner also unlocks the Monthly Champion decoration.')}</p>
          <p>
            <b>XP</b>: {t('everything you earn from workouts, challenges, Friends Quests and battles. Medals pay out too: 1st +{a} XP, 2nd +{b} XP, 3rd +{c} XP.', { a: XP_REWARD.league[0], b: XP_REWARD.league[1], c: XP_REWARD.league[2] })}
          </p>
        </div>
      </Sheet>
    </div>
  );
}

/* ------------------------------------------------------------------ trophy cabinet */

function Cabinet({ badges, medals }: { badges: string[]; medals: NonNullable<Settings['medals']> }) {
  const items = [
    ...medals.filter((m) => m.place >= 1 && m.place <= 3).map((m) => ({ m: m.m, kind: (['gold', 'silver', 'bronze'] as const)[m.place - 1] as MedalKind })),
    ...badges.filter((m) => m !== monthId(new Date())).map((m) => ({ m, kind: 'quest' as MedalKind })),
  ].sort((a, b) => b.m.localeCompare(a.m));
  return (
    <div className="cut bg-card p-4">
      <SectionTitle right={items.length ? String(items.length) : undefined}>{t('Trophy cabinet')}</SectionTitle>
      {items.length === 0 ? (
        <div className="text-sm text-muted">{t('League medals and monthly challenge badges collect here.')}</div>
      ) : (
        <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1" data-no-swipe>
          {items.map((x, i) => (
            <motion.div key={x.m + x.kind} className="shrink-0" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: Math.min(i, 8) * 0.05, type: 'spring' }}>
              <MonthBadge m={x.m} kind={x.kind} size={58} />
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ screen */

export function Compete() {
  const nav = useNavigate();
  const loc = useLocation();
  const status = useAccount((a) => a.status);
  const signedIn = status === 'signedIn';
  const settings = useSettings();
  const workouts = useAllWorkouts();
  const bw = useLatestBodyweight();
  const badges = useBadges();
  const friends = useLeagueFriends(signedIn && loc.pathname === '/compete');
  const ws = workouts ?? [];
  const coef = fairness(bw, settings.sex);
  const cx = { typeOf, muscleOf };
  const prs = useMemo(() => prCounts(ws, typeOf), [workouts]);
  const weekly = useMemo(() => weeklyChallenges(ws, cx, new Date(), prs), [workouts, prs]);
  const monthly = useMemo(() => monthlyChallenge(ws, cx, new Date(), prs), [workouts, prs]);
  const monthBadges = useMemo(() => monthlyBadges(ws, cx), [workouts]);
  const cur = useMemo(() => leagueSummary(ws, coef, typeOf), [workouts, coef]);
  const journey = useJourney();
  const xpLog = settings.xpLog;
  const myXp = useMemo(() => {
    if (!journey) return { wk: 0, mo: 0 };
    const w0 = +weekStart(new Date());
    const m0 = startOfMonth(new Date());
    return { wk: xpBetween(journey, ws, xpLog ?? [], w0, w0 + 7 * 864e5), mo: xpBetween(journey, ws, xpLog ?? [], +m0, +addMonths(m0, 1)) };
  }, [journey, workouts, xpLog]);

  return (
    <Page>
      <Header
        large
        title={t('Compete')}
        right={
          <>
            <button onClick={() => nav('/social?tab=friends')} className="press text-white" aria-label={t('Friends')}>
              <UserPlus size={22} />
            </button>
            <button onClick={() => nav('/social?tab=messages')} className="press relative text-white" aria-label={t('Messages')}>
              <MessageCircle size={22} />
              {badges.total > 0 && <span className="absolute -right-1.5 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-[#fff]">{badges.total}</span>}
            </button>
          </>
        }
      />
      <div className="space-y-3 px-4 pb-10">
        <StatusCard ws={ws} />
        <EventCard />
        <YearCard wide />

        {signedIn && <Battles friends={friends} cur={cur} s={settings} />}

        <WeeklyChallenges list={weekly} s={settings} />

        {signedIn ? (
          <>
            <FriendsQuest friends={friends} workouts={ws} prs={prs} s={settings} />
            <League friends={friends} cur={cur} s={settings} coefSet={!!(bw && settings.sex)} myXp={myXp} />
          </>
        ) : (
          <div className="cut bg-card p-5 text-center">
            <div className="text-4xl">🏆</div>
            <div className="mt-2 font-display text-xl font-bold uppercase">{t('Compete with friends')}</div>
            <div className="mt-1 text-sm text-muted">{t('Create an account to battle friends 1-on-1, join weekly and monthly leagues and team up in Friends Quests.')}</div>
            <button onClick={() => nav('/settings')} className="press cut-sm grad mt-4 w-full py-3 font-display font-bold uppercase tracking-wider">
              {t('Create account')}
            </button>
          </div>
        )}

        <MonthlyCard c={monthly} s={settings} />
        <Cabinet badges={monthBadges} medals={settings.medals ?? []} />
      </div>
    </Page>
  );
}

/** Home-screen card: this week's challenges and your current battle, a tap away from Compete. */
export function CompeteTeaser() {
  const nav = useNavigate();
  const workouts = useAllWorkouts();
  const uid = useAccount((a) => (a.status === 'signedIn' ? a.uid : null));
  const duels = useSocial((st) => st.duels);
  const ws = workouts ?? [];
  const weekly = useMemo(() => weeklyChallenges(ws, { typeOf, muscleOf }, new Date(), prCounts(ws, typeOf)), [workouts]);
  const done = weekly.filter((c) => c.value >= c.target).length;
  const week = weekId(new Date());
  const live = uid ? duels.filter((d) => d.week === week) : [];
  const incoming = live.find((d) => d.status === 'pending' && d.from !== uid);
  const on = live.filter((d) => d.status === 'on');
  return (
    <button onClick={() => nav('/compete')} className={`press cut relative overflow-hidden bg-card p-3 text-left ${incoming ? 'ring-2 ring-accent' : ''}`}>
      <div className="label !text-[9px]">{incoming ? t('New battle!') : t('Weekly challenges')}</div>
      {incoming ? (
        <div className="truncate font-display text-lg font-bold uppercase leading-tight">⚔️ @{incoming.nicks[incoming.from]}</div>
      ) : (
        <div className="font-display text-lg font-bold uppercase leading-tight">
          {done}/{weekly.length} <span className="text-sm text-muted">{t('done')}</span>
        </div>
      )}
      <div className="mt-2 flex gap-1">
        {weekly.map((c) => (
          <div key={c.kind} className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
            <div className="grad h-full" style={{ width: `${Math.min(100, (c.value / Math.max(1, c.target)) * 100)}%` }} />
          </div>
        ))}
      </div>
      <div className="mt-1 truncate text-[10px] text-muted">
        {on.length ? t('{n} battles on · tap to check', { n: on.length }) : done < weekly.length ? t('+{n} XP waiting', { n: (weekly.length - done) * XP_REWARD.challenge + XP_REWARD.allChallenges }) : t('All done. Battle a friend?')}
      </div>
    </button>
  );
}
