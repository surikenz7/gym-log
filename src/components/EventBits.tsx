import { useEffect, useRef } from 'react';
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

interface P {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  rot: number;
  vr: number;
  a: number;
  c: string;
  ph: number;
  img?: HTMLImageElement;
}
const COUNT: Record<Particles, number> = { snow: 36, hearts: 14, confetti: 30, petals: 22, sparks: 26, bats: 10 };
const COLORS: Record<Particles, string[]> = {
  snow: ['#ffffff'],
  hearts: ['#fb7185'],
  confetti: ['#f59e0b', '#a855f7', '#22d3ee', '#f43f5e', '#84cc16'],
  petals: ['#fbcfe8', '#fef08a', '#bbf7d0', '#bae6fd'],
  sparks: ['#fde68a', '#fbbf24'],
  bats: ['#f97316', '#fb923c'],
};

function spawn(kind: Particles, w: number, h: number, img: Record<string, HTMLImageElement>, anywhere: boolean): P {
  const c = COLORS[kind][Math.floor(Math.random() * COLORS[kind].length)];
  const rising = kind === 'sparks';
  const p: P = {
    x: Math.random() * w,
    y: anywhere ? Math.random() * h : rising ? h + 10 : -20,
    vx: (Math.random() - 0.5) * 0.3,
    vy: rising ? -(0.25 + Math.random() * 0.45) : 0.35 + Math.random() * 0.8,
    r: 1.2 + Math.random() * 2.2,
    rot: Math.random() * Math.PI * 2,
    vr: (Math.random() - 0.5) * 0.08,
    a: 0.3 + Math.random() * 0.4,
    c,
    ph: Math.random() * Math.PI * 2,
  };
  if (kind === 'hearts') Object.assign(p, { img: img.heart, r: 7 + Math.random() * 6, vy: 0.3 + Math.random() * 0.4 });
  if (kind === 'bats' && Math.random() < 0.45) Object.assign(p, { img: img.bat, r: 9 + Math.random() * 7, vy: 0.15 + Math.random() * 0.3, vx: (Math.random() < 0.5 ? -1 : 1) * (0.4 + Math.random() * 0.5) });
  if (kind === 'confetti') p.vy = 0.6 + Math.random() * 0.9;
  return p;
}

/**
 * A light particle layer while an event runs (one canvas, a few dozen shapes at 30 fps). It stops
 * while the page scrolls or the tabs swipe, when the app is in the background, and with Reduce motion.
 */
export function HolidayFx({ ev }: { ev: HolidayEvent }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const kind = ev.particles;
    const img: Record<string, HTMLImageElement> = {};
    for (const n of ['heart', 'bat']) {
      img[n] = new Image();
      img[n].src = decoSrc(n);
    }
    let w = 0, h = 0;
    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = window.innerWidth;
      h = window.innerHeight;
      cv.width = w * dpr;
      cv.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);
    const ps = Array.from({ length: COUNT[kind] }, () => spawn(kind, w, h, img, true));
    let raf = 0, last = 0, t = 0;
    const root = document.documentElement;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (now - last < 33 || document.hidden || root.classList.contains('is-moving')) return;
      const step = Math.min(3, (now - last) / 16.7);
      last = now;
      t += 0.016 * step;
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < ps.length; i++) {
        const p = ps[i];
        p.x += (p.vx + Math.sin(t * 1.3 + p.ph) * 0.25) * step;
        p.y += p.vy * step;
        p.rot += p.vr * step;
        if (p.y > h + 24 || p.y < -30 || p.x < -30 || p.x > w + 30) {
          ps[i] = spawn(kind, w, h, img, false);
          continue;
        }
        ctx.globalAlpha = kind === 'sparks' ? p.a * (0.55 + 0.45 * Math.sin(t * 3 + p.ph)) : p.a;
        if (p.img?.complete && p.img.naturalWidth) {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(Math.sin(t + p.ph) * 0.3);
          ctx.drawImage(p.img, -p.r, -p.r, p.r * 2, p.r * 2);
          ctx.restore();
        } else if (kind === 'confetti' || kind === 'petals') {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.c;
          if (kind === 'confetti') ctx.fillRect(-p.r, -p.r * 2, p.r * 2, p.r * 4 * Math.abs(Math.cos(p.rot * 2)) + 1);
          else {
            ctx.beginPath();
            ctx.ellipse(0, 0, p.r * 1.6, p.r, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        } else {
          ctx.fillStyle = p.c;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [ev.key, ev.particles]);
  return <canvas ref={ref} className="pointer-events-none fixed inset-0 z-[15] h-full w-full" aria-hidden />;
}
