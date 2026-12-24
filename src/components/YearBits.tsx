import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { t } from '../i18n';
import { decoSrc } from './Decorations';
import { useYc } from '../lib/useYearChallenge';
import { joinYear, yearTotal, type YcState } from '../lib/yearChallenge';

export const YC_DAY_XP = 20;
export const YC_LATE_XP = 10;

/** What today looks like: done / target / % (null before the year starts or after it ends). */
export function todayOf(s: YcState) {
  const d = s.days[s.today - 1];
  if (!d || d.status === 'off') return null;
  const done = Math.min(d.target, d.onTime);
  return { day: d.day, done, target: d.target, pct: Math.round((done / d.target) * 100), finished: d.status === 'done' };
}

/** Shows the top bar while today's push-ups aren't done; flashes "done" for a moment when they get done. */
export function useYearBarVisible() {
  const s = useYc();
  const today = s ? todayOf(s) : null;
  const [flash, setFlash] = useState(false);
  const was = useRef<boolean | null>(null);
  useEffect(() => {
    if (!today) return;
    if (was.current === false && today.finished) {
      setFlash(true);
      const id = setTimeout(() => setFlash(false), 3500);
      was.current = true;
      return () => clearTimeout(id);
    }
    was.current = today.finished;
  }, [today?.finished, today?.day]);
  return { s, today, visible: !!today && (!today.finished || flash) };
}

/** Thin progress bar at the top of the tab pages: today's push-ups and %. Tap to open the challenge. */
export function YearBar({ today, visible }: ReturnType<typeof useYearBarVisible>) {
  const nav = useNavigate();
  return (
    <AnimatePresence>
      {visible && today && (
        <motion.button
          key="yc-bar"
          onClick={() => nav('/year')}
          className="press absolute inset-x-3 z-[16] block h-[30px] overflow-hidden rounded-full bg-card2 text-left shadow-lg ring-1 ring-line"
          style={{ top: 'calc(var(--safe-area-inset-top, env(safe-area-inset-top)) + 4px)' }}
          initial={{ y: -40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -40, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 420, damping: 34 }}
          aria-label={t('Year push-up challenge')}
        >
          <motion.div
            className={`absolute inset-y-0 left-0 ${today.finished ? 'bg-done' : 'grad'}`}
            initial={false}
            animate={{ width: `${Math.max(4, today.pct)}%` }}
            transition={{ type: 'spring', stiffness: 160, damping: 26 }}
          />
          <div className="relative flex h-full items-center gap-2 px-3 font-display text-[12px] font-bold uppercase tracking-wide text-[#fff] [text-shadow:0_1px_2px_rgb(0_0_0/0.45)]">
            {today.finished ? (
              <>
                <Check size={14} strokeWidth={3.5} /> {t('Day {n} done', { n: today.day })} · +{YC_DAY_XP} XP
              </>
            ) : (
              <>
                <span>💪</span>
                <span className="truncate">
                  {t('Push-ups')} {today.done} / {today.target}
                </span>
                <span className="ml-auto">{today.pct}%</span>
                <ChevronRight size={14} className="-mr-1" />
              </>
            )}
          </div>
        </motion.button>
      )}
    </AnimatePresence>
  );
}

/** Card for Home / Compete: join the challenge, the countdown, or today's progress. */
export function YearCard({ wide }: { wide?: boolean }) {
  const nav = useNavigate();
  const s = useYc();
  if (s === undefined) return null;
  const today = s ? todayOf(s) : null;
  const year = s?.year ?? joinYear();
  return (
    <button onClick={() => nav('/year')} className={`press cut relative overflow-hidden bg-card p-4 text-left ${wide ? 'w-full' : ''}`}>
      <div className="pointer-events-none absolute -right-6 -top-10 h-36 w-36 rounded-full opacity-30 blur-2xl" style={{ background: 'rgb(var(--accent))' }} />
      <div className="relative flex items-center gap-4">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-card2">
          <img src={decoSrc('biceps')} alt="" className="h-10 w-10" draggable={false} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="label !text-[10px]">{t('Push-up year {y}', { y: year })}</div>
          {!s ? (
            <>
              <div className="font-display text-lg font-bold uppercase leading-tight">{t('Day N = N push-ups')}</div>
              <div className="mt-0.5 text-xs text-muted">{t('{n} push-ups in a year. Are you in?', { n: yearTotal(year).toLocaleString() })}</div>
            </>
          ) : s.startsIn > 0 ? (
            <>
              <div className="font-display text-lg font-bold uppercase leading-tight">{t('Starts in {n} days', { n: s.startsIn })}</div>
              <div className="mt-0.5 text-xs text-muted">{t('You’re in. Day 1: one push-up.')}</div>
            </>
          ) : today ? (
            <>
              <div className="font-display text-lg font-bold uppercase leading-tight">
                {today.finished ? `✓ ${t('Day {n} done', { n: today.day })}` : `${today.done} / ${today.target}`}
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div className={`h-full rounded-full ${today.finished ? 'bg-done' : 'grad'}`} style={{ width: `${today.pct}%` }} />
              </div>
              <div className="mt-1 text-[11px] text-muted">
                🔥 {t('{n}-day streak', { n: s.streak })} · {t('{n} days done', { n: s.completed })}
              </div>
            </>
          ) : (
            <div className="font-display text-lg font-bold uppercase leading-tight">{t('{n} days done', { n: s.completed })}</div>
          )}
        </div>
        <ChevronRight size={20} className="shrink-0 text-muted" />
      </div>
    </button>
  );
}
