import { Check, Lock } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { create } from 'zustand';
import { t } from '../i18n';
import { decoSteps, DECORATIONS, decoById, decoProgress, decoRoute, fmtPct, rarityOf } from '../lib/decorations';
import { haptic } from '../lib/haptics';
import { levelFromXp } from '../lib/progress';
import { fmtNum, kgTo } from '../lib/units';
import { useEventProgress } from '../lib/useEvent';
import { useJourney, useRanks } from '../lib/useProgress';
import { useYc } from '../lib/useYearChallenge';
import { daysInYear } from '../lib/yearChallenge';
import { useSettings } from '../state/settings';
import { openTips } from './TipSheet';
import { Sheet } from './ui';
import { Avatar } from './WorkoutFeed';

export const useDecoSheet = create<{ id: string | null }>(() => ({ id: null }));
/** Opens the detail sheet for a decoration (how to get it, your progress, wear it). */
export const openDeco = (id: string) => useDecoSheet.setState({ id });

const UNIT: Record<string, string> = { workouts: 'workouts', PRs: 'PRs', weeks: 'weeks', level: 'level', pts: 'points', days: 'days', challenges: 'challenges' };

function DecoDetail({ id, close }: { id: string; close: () => void }) {
  const d = decoById(id)!;
  const nav = useNavigate();
  const owned = useSettings((s) => (s.decos ?? []).includes(id));
  const worn = useSettings((s) => s.deco === id);
  const unit = useSettings((s) => s.weightUnit);
  const journey = useJourney();
  const ranks = useRanks();
  const yc = useYc();
  const ev = useEventProgress();
  const [reveal, setReveal] = useState(false);
  const r = rarityOf(d.pct);
  const secret = d.kind === 'egg' || d.kind === 'code';
  const hidden = secret && !owned && !reveal;

  const prog = owned
    ? null
    : decoProgress(id, {
        totals: journey?.totals,
        level: journey ? levelFromXp(journey.xp).level : undefined,
        overall: ranks.data?.overall ?? null,
        ycDays: yc?.completed,
        ycYearDays: yc ? daysInYear(yc.year) : undefined,
        event: ev ? { id: ev.ev.id, done: ev.done, of: ev.rows.length } : null,
      });
  const show = (v: number) => (prog?.unit === 'kg' ? `${fmtNum(Math.round(kgTo(v, unit)))} ${unit}` : fmtNum(v));
  const route = decoRoute(id);

  return (
    <div className="flex flex-col items-center px-5 pb-5 pt-6 text-center">
      <div className={owned ? '' : 'opacity-60 grayscale-[0.6]'}>
        <Avatar size={120} deco={id} />
      </div>
      <div className="mt-8 flex items-center gap-2 font-display text-2xl font-bold">
        {hidden ? '???' : d.name}
        {owned ? <Check size={20} className="text-done" /> : <Lock size={16} className="text-muted" />}
      </div>
      <div className="mt-0.5 text-xs font-bold" style={{ color: r.color }}>
        {t(r.label)} · {t('{p} of lifters', { p: fmtPct(d.pct) })}
        {d.kind === 'event' && <span className="ml-1.5 rounded bg-warn px-1 py-px text-[9px] uppercase text-black">{t('Limited')}</span>}
      </div>

      <div className="cut-sm mt-5 w-full bg-card2 p-4 text-left">
        <div className="label mb-1.5">{owned ? t('How you got it') : t('How to get it')}</div>
        {hidden ? (
          <>
            {d.kind === 'code' ? (
              <p className="text-sm text-white/85">{t('Redeem a secret code at the top of the Decorations screen. Codes are shared by the app’s creator.')}</p>
            ) : (
              <>
                <p className="text-sm text-white/85">
                  {t('Hint')}: <i>{t(d.hint ?? '')}</i>
                </p>
                <button onClick={() => (haptic(), setReveal(true))} className="press mt-3 rounded-full bg-card px-3 py-1.5 text-xs font-semibold text-accent">
                  {t('Reveal how')}
                </button>
              </>
            )}
          </>
        ) : (
          <>
            <p className="text-sm font-semibold">{t(d.how)}</p>
            {decoSteps(id, t).map((line, i) => (
              <p key={i} className="mt-1.5 text-sm text-white/75">
                {line}
              </p>
            ))}
          </>
        )}
        {prog && !hidden && (
          <div className="mt-3">
            <div className="flex justify-between text-xs text-muted">
              <span>{t('Your progress')}</span>
              <span className="font-semibold text-white">
                {show(Math.min(prog.value, prog.goal))} / {show(prog.goal)} {prog.unit !== 'kg' ? t(UNIT[prog.unit]) : ''}
              </span>
            </div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/10">
              <div className="grad h-full rounded-full" style={{ width: `${Math.min(100, (prog.value / Math.max(1, prog.goal)) * 100)}%` }} />
            </div>
          </div>
        )}
      </div>

      {owned ? (
        <button
          onClick={() => {
            haptic();
            useSettings.getState().update({ deco: worn ? null : id });
            close();
          }}
          className="press cut-sm grad mt-5 w-full py-3 font-display text-lg font-bold tracking-wider"
        >
          {worn ? t('Take off') : t('Wear it')}
        </button>
      ) : (
        route &&
        !hidden && (
          <button
            onClick={() => {
              close();
              if (route === 'tip') openTips();
              else nav(route);
            }}
            className="press cut-sm mt-5 w-full bg-card2 py-3 font-display text-lg font-bold tracking-wider"
          >
            {route === 'tip' ? t('Support the app') : t('Go there')}
          </button>
        )
      )}
    </div>
  );
}

/** Mounted once in App. */
export function DecoSheetHost() {
  const id = useDecoSheet((s) => s.id);
  const close = () => useDecoSheet.setState({ id: null });
  return (
    <Sheet open={!!id && !!decoById(id)} onClose={close}>
      {id && decoById(id) && <DecoDetail id={id} close={close} />}
    </Sheet>
  );
}

/** The rarest decorations someone owns, as a row of small avatars (profile pages). */
export function DecoCollection({ ids, max = 6 }: { ids: string[]; max?: number }) {
  const owned = DECORATIONS.filter((d) => ids.includes(d.id)).sort((a, b) => a.pct - b.pct);
  if (!owned.length) return null;
  return (
    <div className="w-full">
      <div className="label mb-2 text-left">
        {t('Decorations')} · {owned.length}
      </div>
      <div className="flex items-center gap-3">
        {owned.slice(0, max).map((d) => (
          <button key={d.id} onClick={() => openDeco(d.id)} className="press relative h-11 w-11 shrink-0" aria-label={d.name}>
            <Avatar size={44} src={null} initial=" " deco={d.id} />
          </button>
        ))}
        {owned.length > max && <span className="text-sm font-semibold text-muted">+{owned.length - max}</span>}
      </div>
    </div>
  );
}
