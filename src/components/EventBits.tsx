import { useMemo } from 'react';
import { t } from '../i18n';
import { daysLeftIn, type HolidayEvent, type Particles } from '../lib/events';
import { decoById } from '../lib/decorations';
import { fmtNum, kgTo } from '../lib/units';
import { useEventProgress } from '../lib/useEvent';
import { useSettings } from '../state/settings';
import { DecorationArt, decoSrc } from './Decorations';

/** Holiday event card for Home / Compete: the three challenges and the limited decoration. */
export function EventCard() {
  const p = useEventProgress();
  const unit = useSettings((s) => s.weightUnit);
  if (!p) return null;
  const { ev } = p;
  const left = daysLeftIn(ev);
  const deco = decoById(ev.deco);
  const k = (n: number) => (n >= 1000 ? `${+(n / 1000).toFixed(n < 10000 ? 1 : 0)}k` : `${Math.round(n)}`);
  const fmt = (kind: string, v: number, last = false) => (kind === 'volume' ? `${k(kgTo(v, unit))}${last ? ` ${unit}` : ''}` : fmtNum(v));
  return (
    <div className="cut relative overflow-hidden bg-card p-4">
      <div className="pointer-events-none absolute inset-0 opacity-25" style={{ background: `linear-gradient(135deg, ${ev.colors[0]}, transparent 55%), linear-gradient(315deg, ${ev.colors[1]}, transparent 60%)` }} />
      <div className="relative flex items-center gap-3">
        <img src={decoSrc(ev.pic)} alt="" className="h-12 w-12 shrink-0 drop-shadow-[0_3px_6px_rgb(0_0_0/0.4)]" draggable={false} />
        <div className="min-w-0 flex-1">
          <div className="label !text-[10px]">
            {t('Holiday event')} · {left === 1 ? t('last day') : t('{n} days left', { n: left })}
          </div>
          <div className="font-display text-lg font-bold uppercase leading-tight">{t(ev.name)}</div>
        </div>
        <div className="shrink-0 font-display text-2xl font-bold">
          {p.done}
          <span className="text-base text-muted">/{p.rows.length}</span>
        </div>
      </div>
      <div className="relative mt-3 space-y-2.5">
        {p.rows.map(({ c, value, done }, i) => (
          <div key={i}>
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <span className={done ? 'text-done' : ''}>
                {done ? '✓ ' : ''}
                {t(c.title)}
              </span>
              <span className="shrink-0 text-[11px] font-semibold text-muted">
                {c.target > 1 && !done ? `${fmt(c.kind, Math.min(value, c.target))} / ${fmt(c.kind, c.target, true)} · ` : ''}+{c.xp} XP
              </span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${Math.min(100, (value / c.target) * 100)}%`, background: done ? 'rgb(var(--done))' : `linear-gradient(90deg, ${ev.colors[0]}, ${ev.colors[1]})` }} />
            </div>
          </div>
        ))}
      </div>
      {deco && (
        <div className="relative mt-4 flex items-center gap-3 rounded-xl bg-black/20 px-3 py-2.5">
          <div className="relative h-9 w-9 shrink-0">
            <div className="h-9 w-9 rounded-full bg-card2" />
            <DecorationArt id={deco.id} size={36} still />
          </div>
          <div className="min-w-0 flex-1 text-xs">
            <div className="font-semibold">
              {p.complete ? `✓ ${t('Unlocked')}: ` : ''}
              {t(deco.name)} <span className="ml-1 rounded bg-warn px-1 py-px text-[9px] font-bold uppercase text-black">{t('Limited')}</span>
            </div>
            <div className="text-muted">{p.complete ? t('Wear it from Settings → Decorations') : t('Finish all 3 for a limited decoration')}</div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- falling snow, hearts… ---------- */

/*
 * Every particle is a couple of nested elements moved by CSS animations (transform / opacity only),
 * which the browser runs on its compositor thread: they keep falling smoothly while you scroll or
 * swipe and take no time from the app itself.
 */

/** Six-fold snowflake, drawn as one arm repeated six times. Each design looks different. */
function flakeSvg(arm: string, stroke = 1.6) {
  const arms = [0, 60, 120, 180, 240, 300].map((r) => `<g transform="rotate(${r})">${arm}</g>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-24 -24 48 48"><g fill="none" stroke="#fff" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round">${arms}</g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
const FLAKES = [
  // dendrite: long arm with two pairs of side branches
  flakeSvg('<path d="M0 0V-21M0 -8l-5 -5M0 -8l5 -5M0 -14l-4 -4M0 -14l4 -4"/>'),
  // star plate: short arm ending in a little diamond
  flakeSvg('<path d="M0 0V-13M0 -13l-4 -4 4 -4 4 4z"/>', 1.4),
  // fern: many small branches
  flakeSvg('<path d="M0 0V-21M0 -6l-3 -3M0 -6l3 -3M0 -10l-3.5 -3.5M0 -10l3.5 -3.5M0 -14l-3 -3M0 -14l3 -3M0 -18l-2 -2M0 -18l2 -2"/>', 1.2),
  // hexagon plate with spikes
  flakeSvg('<path d="M0 -9L7.8 -4.5M0 -9V-20M0 -16l-3 -2.5M0 -16l3 -2.5"/>', 1.5),
  // simple six-point star with dots
  flakeSvg('<path d="M0 0V-19"/><circle cx="0" cy="-12" r="2"/>', 1.8),
  // needle cross: thin arms with a fork at the tip
  flakeSvg('<path d="M0 0V-20M0 -20l-3 3M0 -20l3 3M-3 -10h6"/>', 1.3),
];

type Bit = { left: number; size: number; dur: number; delay: number; sway: number; swayDur: number; spin: number; op: number; look: string; img?: string };
const COUNT: Record<Particles, number> = { snow: 32, hearts: 14, confetti: 28, petals: 20, sparks: 22, bats: 14 };
const CONFETTI = ['#f59e0b', '#a855f7', '#22d3ee', '#f43f5e', '#84cc16', '#fde047'];
const PETALS = ['#fbcfe8', '#fef08a', '#bbf7d0', '#bae6fd'];

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];

function makeBits(kind: Particles): Bit[] {
  return Array.from({ length: COUNT[kind] }, () => {
    const size = kind === 'snow' ? rnd(8, 22) : kind === 'hearts' ? rnd(12, 24) : kind === 'bats' ? rnd(6, 26) : kind === 'sparks' ? rnd(3, 7) : rnd(6, 12);
    // small ones fall slower and are fainter: they look further away
    const depth = kind === 'snow' ? (size - 8) / 14 : Math.random();
    const dur = kind === 'sparks' ? rnd(9, 16) : rnd(11, 20) - depth * 4;
    const b: Bit = {
      left: rnd(-2, 98),
      size,
      dur,
      delay: -rnd(0, dur), // negative: already mid-fall when the layer appears
      sway: rnd(8, 28) * (Math.random() < 0.5 ? -1 : 1),
      swayDur: rnd(3, 6),
      spin: rnd(6, 16) * (Math.random() < 0.5 ? -1 : 1),
      op: kind === 'snow' ? 0.35 + depth * 0.5 : rnd(0.55, 0.9),
      look: '',
    };
    if (kind === 'snow') b.look = pick(FLAKES);
    else if (kind === 'confetti') b.look = pick(CONFETTI);
    else if (kind === 'petals') b.look = pick(PETALS);
    else if (kind === 'hearts') b.img = decoSrc('heart');
    else if (kind === 'bats') {
      if (size > 14) b.img = decoSrc('bat');
      else b.look = pick(['#f97316', '#fb923c', '#c2410c']);
    }
    return b;
  });
}

function Bit({ b, kind }: { b: Bit; kind: Particles }) {
  const rising = kind === 'sparks';
  const inner: React.CSSProperties = {
    width: b.size,
    height: kind === 'confetti' ? b.size * 0.45 : kind === 'petals' ? b.size * 0.7 : b.size,
    opacity: b.op,
    ['--spin' as string]: `${b.spin * 30}deg`,
    animationDuration: `${b.swayDur}s, ${Math.abs(b.spin)}s`,
  };
  let look: React.ReactNode = null;
  if (b.img) look = <img src={b.img} alt="" draggable={false} className="h-full w-full" />;
  else if (kind === 'snow') inner.backgroundImage = b.look;
  else if (kind === 'sparks') inner.background = 'radial-gradient(circle, #fff7c2, #fbbf24 45%, transparent 70%)';
  else inner.background = b.look;
  return (
    <span
      className={`fx-fall ${rising ? 'fx-rise' : ''}`}
      style={{ left: `${b.left}%`, animationDuration: `${b.dur}s`, animationDelay: `${b.delay}s`, ['--sway' as string]: `${b.sway}px` }}
    >
      <span className={`fx-bit ${kind === 'confetti' ? 'fx-flip' : ''} ${kind === 'petals' || kind === 'confetti' ? 'rounded-[40%]' : kind === 'bats' && !b.img ? 'rounded-full' : ''}`} style={inner}>
        {look}
      </span>
    </span>
  );
}

/**
 * The event's particle layer (snow, hearts, confetti…). Off with Reduce motion or the
 * Appearance → Holiday effects switch (App.tsx decides whether to mount it).
 */
export function HolidayFx({ ev }: { ev: HolidayEvent }) {
  const bits = useMemo(() => makeBits(ev.particles), [ev.key, ev.particles]);
  return (
    <div className="holiday-fx pointer-events-none fixed inset-0 z-[15] overflow-hidden" aria-hidden>
      {bits.map((b, i) => (
        <Bit key={i} b={b} kind={ev.particles} />
      ))}
    </div>
  );
}
