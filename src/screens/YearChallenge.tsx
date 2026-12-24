import { format } from 'date-fns';
import { AnimatePresence, motion } from 'framer-motion';
import { Flame, Hand, Minus, Plus, Skull, Trophy, Undo2, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, Header, Page, Portal, Sheet } from '../components/ui';
import { todayOf, YC_DAY_XP } from '../components/YearBits';
import { t } from '../i18n';
import { haptic } from '../lib/haptics';
import { fanfare, beepTick } from '../lib/sound';
import { addPushUps, useYc } from '../lib/useYearChallenge';
import { setKeepAwake } from '../lib/wakelock';
import { dateOfDay, daysInYear, behindBy, joinYear, yearTotal, type DayInfo, type YcRule, type YcState } from '../lib/yearChallenge';
import { ask, confirmDialog, toast } from '../state/dialog';
import { useSettings } from '../state/settings';
import { useWorkout } from '../state/workout';

const STATUS_COLOR: Record<DayInfo['status'], string> = {
  done: 'rgb(var(--done))',
  caught: '#f59e0b',
  missed: '#ef4444',
  today: 'rgb(var(--accent))',
  future: 'rgb(var(--line))',
  off: 'transparent',
};

/* ------------------------------------------------------------------ join */

function Join() {
  const year = joinYear();
  const [rule, setRule] = useState<YcRule>('catchup');
  const join = async () => {
    const hard = rule === 'hardcore';
    if (!(await confirmDialog(t('Join the {y} challenge?', { y: year }), hard ? t('Hardcore: a missed day stays missed. You can’t change the rule later.') : t('Catch-up: you can finish missed days later. You can’t change the rule later.'), t('I’m in')))) return;
    useSettings.getState().update({ yearChallenge: { year, rule, joinedAt: Date.now(), manual: {} } });
    haptic('success');
    fanfare();
  };
  const rules: { id: YcRule; icon: JSX.Element; title: string; text: string }[] = [
    { id: 'catchup', icon: <Undo2 size={22} />, title: t('Catch-up'), text: t('Missed a day? Do those push-ups later and the day turns amber. Your streak still resets.') },
    { id: 'hardcore', icon: <Skull size={22} />, title: t('Hardcore'), text: t('Only push-ups done on the day count. A missed day stays red forever.') },
  ];
  return (
    <div className="space-y-4 px-4 pb-12">
      <div className="cut relative overflow-hidden bg-card p-5 text-center">
        <div className="pointer-events-none absolute inset-0 opacity-30" style={{ background: 'radial-gradient(circle at 50% 0%, rgb(var(--accent)), transparent 70%)' }} />
        <div className="relative">
          <div className="text-6xl">💪</div>
          <div className="mt-3 font-display text-3xl font-bold uppercase leading-none">{t('Push-up year {y}', { y: year })}</div>
          <div className="mt-2 text-sm text-white/80">{t('On day N of the year you do N push-ups. 1 January: one. 1 February: 32. 31 December: {n}.', { n: daysInYear(year) })}</div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            {[
              [daysInYear(year), t('days')],
              [yearTotal(year).toLocaleString(), t('push-ups')],
              [Math.round(yearTotal(year) / daysInYear(year)), t('a day on average')],
            ].map(([v, l]) => (
              <div key={String(l)} className="rounded-xl bg-black/25 py-2">
                <div className="font-display text-xl font-bold">{v}</div>
                <div className="text-[10px] uppercase tracking-wider text-muted">{l}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="label px-1">{t('Pick your rule (it can’t be changed later)')}</div>
      {rules.map((r) => (
        <button key={r.id} onClick={() => (setRule(r.id), haptic())} className={`press cut flex w-full items-start gap-3 bg-card p-4 text-left ring-2 transition-colors ${rule === r.id ? 'ring-accent' : 'ring-transparent'}`}>
          <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${rule === r.id ? 'grad' : 'bg-card2 text-muted'}`}>{r.icon}</div>
          <div>
            <div className="font-display text-lg font-bold uppercase">{r.title}</div>
            <div className="text-sm text-muted">{r.text}</div>
          </div>
        </button>
      ))}
      <div className="px-1 text-xs text-muted">{t('Push-ups from your logged workouts count automatically. Anything else you add here with a tap.')}</div>
      <Button className="w-full !py-4 text-lg" onClick={() => void join()}>
        {t('Join the {y} challenge', { y: year })}
      </Button>
    </div>
  );
}

/* ------------------------------------------------------------------ today */

function Ring({ done, target, finished }: { done: number; target: number; finished: boolean }) {
  const r = 92;
  const c = 2 * Math.PI * r;
  const pct = Math.min(1, done / Math.max(1, target));
  return (
    <div className="relative mx-auto h-[220px] w-[220px]">
      <svg viewBox="0 0 220 220" className="absolute inset-0 -rotate-90">
        <defs>
          <linearGradient id="yc-ring" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="rgb(var(--accent2))" />
            <stop offset="1" stopColor="rgb(var(--accent))" />
          </linearGradient>
        </defs>
        <circle cx="110" cy="110" r={r} fill="none" stroke="rgb(var(--line))" strokeWidth="16" />
        <motion.circle
          cx="110"
          cy="110"
          r={r}
          fill="none"
          stroke={finished ? 'rgb(var(--done))' : 'url(#yc-ring)'}
          strokeWidth="16"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={false}
          animate={{ strokeDashoffset: c * (1 - pct) }}
          transition={{ type: 'spring', stiffness: 120, damping: 22 }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <AnimatePresence mode="popLayout">
          <motion.div key={done} className="font-display text-6xl font-bold leading-none tabular-nums" initial={{ y: 12, opacity: 0, scale: 0.9 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: -12, opacity: 0 }} transition={{ duration: 0.18 }}>
            {done}
          </motion.div>
        </AnimatePresence>
        <div className="mt-1 font-display text-lg text-muted">/ {target}</div>
        <div className={`mt-1 text-sm font-semibold ${finished ? 'text-done' : 'text-white/80'}`}>{finished ? `✓ ${t('Done for today')}` : t('{n} to go', { n: target - done })}</div>
      </div>
    </div>
  );
}

/** Full-screen pad: every tap is one push-up (touch it with your chest or nose at the bottom of each rep). */
function TapMode({ day, start: initial, target, onClose }: { day: number; start: number; target: number; onClose: () => void }) {
  // the count when tap mode opened (the parent's count grows with every tap)
  const [start] = useState(initial);
  const [n, setN] = useState(0);
  const [pulse, setPulse] = useState(0);
  const last = useRef(0);
  useEffect(() => {
    setKeepAwake(true);
    // hand the screen back to whatever wanted it on before (an open workout)
    return () => setKeepAwake(!!useWorkout.getState().open && useSettings.getState().keepAwake);
  }, []);
  const tap = () => {
    const now = Date.now();
    if (now - last.current < 250) return; // a bounce, not a new rep
    last.current = now;
    if (!addPushUps(day, 1)) return;
    setN((x) => x + 1);
    setPulse((p) => p + 1);
    haptic();
    beepTick();
    if (start + n + 1 === target) {
      haptic('success');
      fanfare();
    }
  };
  const total = start + n;
  return (
    <Portal>
      <motion.div className="fixed inset-0 z-[65] flex select-none flex-col bg-black text-[#fff]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ touchAction: 'none' }}>
        <div className="flex items-center justify-between px-4" style={{ paddingTop: 'calc(var(--sat) + 10px)' }}>
          <div className="text-sm text-white/60">{t('Tap mode · day {n}', { n: day })}</div>
          <button onClick={onClose} className="press flex items-center gap-1 rounded-full bg-white/15 px-4 py-2 font-semibold">
            <X size={18} /> {t('Done')}
          </button>
        </div>
        <div className="relative flex flex-1 flex-col items-center justify-center" onPointerDown={tap}>
          <motion.div key={pulse} className="pointer-events-none absolute h-64 w-64 rounded-full" style={{ background: 'rgb(var(--accent) / 0.35)' }} initial={{ scale: 0.6, opacity: 0.9 }} animate={{ scale: 1.8, opacity: 0 }} transition={{ duration: 0.6 }} />
          <div className="pointer-events-none font-display text-[120px] font-bold leading-none tabular-nums">{total}</div>
          <div className="pointer-events-none mt-2 font-display text-2xl text-white/60">/ {target}</div>
          <div className="pointer-events-none mt-6 font-semibold" style={{ color: total >= target ? 'rgb(var(--done))' : undefined }}>
            {total >= target ? `✓ ${t('Done for today')}` : t('{n} to go', { n: target - total })}
          </div>
          <div className="pointer-events-none absolute bottom-0 px-8 text-center text-sm text-white/50" style={{ paddingBottom: 'calc(var(--sab) + 24px)' }}>
            {t('Put the phone on the floor under your chest and touch the screen with your chest or nose at the bottom of each push-up.')}
            {n > 0 && <div className="mt-2 text-white/70">{t('+{n} this session', { n })}</div>}
          </div>
        </div>
      </motion.div>
    </Portal>
  );
}

function Today({ s }: { s: YcState }) {
  const today = todayOf(s)!;
  const [undo, setUndo] = useState<number[]>([]);
  const [tapMode, setTapMode] = useState(false);
  const add = (n: number) => {
    if (!addPushUps(today.day, n)) return;
    haptic(today.done + n >= today.target && !today.finished ? 'success' : 'light');
    if (today.done < today.target && today.done + n >= today.target) fanfare();
    setUndo((u) => [...u.slice(-19), n]);
  };
  const custom = async () => {
    const v = window.prompt(t('How many push-ups?'), '');
    const n = Math.round(Number(v));
    if (n > 0 && n < 5000) add(n);
  };
  return (
    <div className="cut bg-card p-4">
      <div className="mb-1 flex items-center justify-between">
        <div className="label">{t('Day {n}', { n: today.day })} · {format(dateOfDay(s.year, today.day), 'EEE d MMM')}</div>
        <div className="text-xs text-muted">{today.pct}%</div>
      </div>
      <Ring done={today.done} target={today.target} finished={today.finished} />
      <div className="mt-4 grid grid-cols-4 gap-2">
        {[1, 5, 10, 25].map((n) => (
          <button key={n} onClick={() => add(n)} className={`press cut-sm py-4 font-display text-xl font-bold ${n === 10 ? 'grad' : 'bg-card2'}`}>
            +{n}
          </button>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-3 gap-2">
        <button onClick={() => void custom()} className="press cut-sm flex items-center justify-center gap-1.5 bg-card2 py-3 text-sm font-semibold">
          <Plus size={16} /> {t('Custom')}
        </button>
        <button onClick={() => setTapMode(true)} className="press cut-sm flex items-center justify-center gap-1.5 bg-card2 py-3 text-sm font-semibold">
          <Hand size={16} /> {t('Tap mode')}
        </button>
        <button
          disabled={!undo.length}
          onClick={() => {
            const n = undo[undo.length - 1];
            addPushUps(today.day, -n);
            setUndo((u) => u.slice(0, -1));
            haptic();
          }}
          className="press cut-sm flex items-center justify-center gap-1.5 bg-card2 py-3 text-sm font-semibold disabled:opacity-40"
        >
          <Undo2 size={16} /> {t('Undo')}
        </button>
      </div>
      <AnimatePresence>{tapMode && <TapMode day={today.day} start={today.done} target={today.target} onClose={() => setTapMode(false)} />}</AnimatePresence>
    </div>
  );
}

/* ------------------------------------------------------------------ stats + calendar */

function Stats({ s }: { s: YcState }) {
  const behind = behindBy(s);
  const tiles = [
    { icon: <Flame size={18} className="text-orange-400" />, v: s.streak, l: t('Day streak') },
    { icon: <Trophy size={18} className="text-yellow-400" />, v: s.best, l: t('Best streak') },
    { icon: '💪', v: s.total.toLocaleString(), l: t('of {n} push-ups', { n: s.goal.toLocaleString() }) },
    { icon: behind ? '⏳' : '✅', v: behind ? behind.toLocaleString() : t('On track'), l: behind ? (s.days.find((d) => d.status === 'missed') && useSettings.getState().yearChallenge?.rule === 'hardcore' ? t('push-ups missed') : t('push-ups to catch up')) : t('every day done so far') },
  ];
  return (
    <div className="grid grid-cols-2 gap-2">
      {tiles.map((x) => (
        <div key={x.l} className="cut-sm bg-card p-3">
          <div className="flex items-center gap-1.5 text-lg">{x.icon}</div>
          <div className="mt-1 font-display text-2xl font-bold leading-none">{x.v}</div>
          <div className="mt-1 text-[11px] text-muted">{x.l}</div>
        </div>
      ))}
      <div className="col-span-2 cut-sm bg-card p-3">
        <div className="flex justify-between text-xs text-muted">
          <span>{t('{n} days done', { n: s.completed })}</span>
          <span>{Math.round((s.total / Math.max(1, s.goal)) * 100)}% {t('of the year')}</span>
        </div>
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10">
          <div className="grad h-full rounded-full" style={{ width: `${(s.total / Math.max(1, s.goal)) * 100}%` }} />
        </div>
      </div>
    </div>
  );
}

function Month({ s, month, onDay }: { s: YcState; month: number; onDay: (d: DayInfo) => void }) {
  const first = new Date(s.year, month, 1);
  const len = new Date(s.year, month + 1, 0).getDate();
  const offset = (first.getDay() + 6) % 7; // Monday first
  const startDay = Math.round((+first - +new Date(s.year, 0, 1)) / 864e5) + 1;
  return (
    <div>
      <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-muted">{format(first, 'LLLL')}</div>
      <div className="grid grid-cols-7 gap-[3px]">
        {Array.from({ length: offset }, (_, i) => (
          <div key={`e${i}`} />
        ))}
        {Array.from({ length: len }, (_, i) => {
          const d = s.days[startDay + i - 1];
          const today = d.day === s.today;
          return (
            <button
              key={i}
              onClick={() => onDay(d)}
              className={`relative aspect-square rounded-[4px] ${today ? 'ring-2 ring-accent ring-offset-1 ring-offset-card' : ''}`}
              style={{ background: d.status === 'off' ? 'rgb(var(--line) / 0.35)' : STATUS_COLOR[d.status], opacity: d.status === 'future' ? 0.55 : 1 }}
              aria-label={format(dateOfDay(s.year, d.day), 'd MMM')}
            >
              {today && <span className="absolute inset-0 animate-ping rounded-[4px] bg-accent/40" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Calendar({ s, onDay }: { s: YcState; onDay: (d: DayInfo) => void }) {
  const legend: [DayInfo['status'], string][] = [
    ['done', t('Done')],
    ['caught', t('Caught up')],
    ['missed', t('Missed')],
    ['future', t('Coming')],
  ];
  return (
    <div className="cut bg-card p-4">
      <div className="label mb-3">{t('Your year')}</div>
      <div className="grid grid-cols-3 gap-x-3 gap-y-4">
        {Array.from({ length: 12 }, (_, m) => (
          <Month key={m} s={s} month={m} onDay={onDay} />
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted">
        {legend.map(([k, l]) => (
          <span key={k} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: STATUS_COLOR[k] }} /> {l}
          </span>
        ))}
      </div>
    </div>
  );
}

function DaySheet({ s, day, rule, onClose }: { s: YcState; day: DayInfo | null; rule: YcRule; onClose: () => void }) {
  const d = day ? s.days[day.day - 1] : null; // fresh numbers after adding
  const canCatchUp = !!d && rule === 'catchup' && (d.status === 'missed' || d.status === 'caught') && d.day < s.today;
  const left = d ? Math.max(0, d.target - d.onTime - d.late) : 0;
  const label: Record<DayInfo['status'], string> = {
    done: t('Done'),
    caught: t('Caught up'),
    missed: t('Missed'),
    today: t('Today'),
    future: t('Coming'),
    off: t('Before you joined'),
  };
  const add = (n: number) => {
    if (d && addPushUps(d.day, n)) haptic(n >= left ? 'success' : 'light');
  };
  return (
    <Sheet open={!!d} onClose={onClose} title={d ? `${t('Day {n}', { n: d.day })} · ${format(dateOfDay(s.year, d.day), 'EEEE d MMMM')}` : ''}>
      {d && (
        <div className="space-y-3 px-4 pb-4 pt-1">
          <div className="flex items-center justify-between rounded-xl bg-card2 px-4 py-3">
            <span className="font-semibold" style={{ color: d.status === 'future' || d.status === 'off' ? undefined : STATUS_COLOR[d.status] }}>
              {label[d.status]}
            </span>
            <span className="font-display text-lg font-bold">
              {Math.min(d.target, d.onTime + d.late)} / {d.target}
            </span>
          </div>
          {d.late > 0 && <div className="text-sm text-muted">{t('{n} of them added later (catch-up)', { n: d.late })}</div>}
          {canCatchUp && (
            <>
              <div className="text-sm text-muted">{left > 0 ? t('Do the {n} you missed and the day turns amber.', { n: left }) : t('Caught up. Nice save.')}</div>
              <div className="grid grid-cols-4 gap-2">
                <button onClick={() => add(-5)} className="press cut-sm flex items-center justify-center bg-card2 py-3">
                  <Minus size={18} />
                </button>
                {[10, 25].map((n) => (
                  <button key={n} onClick={() => add(n)} className="press cut-sm bg-card2 py-3 font-display text-lg font-bold">
                    +{n}
                  </button>
                ))}
                <button disabled={!left} onClick={() => add(left)} className="press cut-sm grad py-3 font-display text-sm font-bold disabled:opacity-40">
                  +{left}
                </button>
              </div>
            </>
          )}
          {d.status === 'missed' && rule === 'hardcore' && <div className="text-sm text-muted">{t('Hardcore rule: missed days can’t be made up.')}</div>}
        </div>
      )}
    </Sheet>
  );
}

/* ------------------------------------------------------------------ page */

export function YearChallengePage() {
  const s = useYc();
  const c = useSettings((st) => st.yearChallenge);
  const [day, setDay] = useState<DayInfo | null>(null);
  const today = s ? todayOf(s) : null;
  const leave = async () => {
    const r = await ask({
      title: t('Leave the challenge?'),
      message: t('Your progress in this challenge will be deleted. Push-ups in your workouts stay.'),
      actions: [
        { label: t('Leave'), value: 'leave', style: 'danger' },
        { label: t('Cancel'), value: 'cancel', style: 'cancel' },
      ],
    });
    if (r !== 'leave') return;
    useSettings.getState().update({ yearChallenge: null });
    toast(t('You left the challenge'));
  };
  const ruleText = useMemo(() => (c?.rule === 'hardcore' ? `💀 ${t('Hardcore')}` : `↺ ${t('Catch-up')}`), [c?.rule]);
  return (
    <Page pushed>
      <Header back title={t('Push-up year')} />
      {s === undefined ? null : !s || !c ? (
        <Join />
      ) : (
        <div className="space-y-3 px-4 pb-12">
          {s.startsIn > 0 ? (
            <div className="cut relative overflow-hidden bg-card p-5 text-center">
              <div className="pointer-events-none absolute inset-0 opacity-25" style={{ background: 'radial-gradient(circle at 50% 0%, rgb(var(--accent)), transparent 70%)' }} />
              <div className="relative">
                <div className="label">{t('Push-up year {y}', { y: s.year })}</div>
                <div className="mt-2 font-display text-6xl font-bold leading-none">{s.startsIn}</div>
                <div className="font-display text-lg uppercase text-muted">{s.startsIn === 1 ? t('day to go') : t('days to go')}</div>
                <div className="mt-3 text-sm text-white/80">{t('Day 1 is one push-up. Easy start — it adds up fast.')}</div>
              </div>
            </div>
          ) : today ? (
            <Today s={s} />
          ) : (
            <div className="cut bg-card p-5 text-center">
              <div className="text-5xl">🏁</div>
              <div className="mt-2 font-display text-2xl font-bold uppercase">{t('The {y} challenge is over', { y: s.year })}</div>
              <div className="mt-1 text-sm text-muted">{t('{n} days done', { n: s.completed })}</div>
            </div>
          )}
          <Stats s={s} />
          <Calendar s={s} onDay={setDay} />
          <div className="flex items-center justify-between px-1 text-xs text-muted">
            <span>
              {ruleText} · {t('+{n} XP for every day done', { n: YC_DAY_XP })}
            </span>
            <button onClick={() => void leave()} className="text-danger">
              {t('Leave')}
            </button>
          </div>
          <DaySheet s={s} day={day} rule={c.rule} onClose={() => setDay(null)} />
        </div>
      )}
    </Page>
  );
}
