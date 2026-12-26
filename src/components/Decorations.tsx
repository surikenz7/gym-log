import type { CSSProperties } from 'react';

/*
 * Avatar decorations (Discord-style), drawn with 3D illustrations (Microsoft Fluent Emoji, MIT,
 * made into public/decos/*.webp by scripts/deco-art.mjs) placed around the avatar.
 *
 * Each decoration is a layout: which pictures, where on the circle (angle from the top, clockwise),
 * how far out (1 = the avatar's edge) and how big (share of the avatar's width), plus an optional
 * glowing ring. Motion is CSS only (transform / opacity, run off the main thread), is paused while
 * the page scrolls (index.css .is-moving) and is left out on small avatars in lists.
 */

type Anim = 'float' | 'pulse' | 'sway' | 'spin';
interface Item {
  /** picture in public/decos */
  src: string;
  /** degrees from the top, clockwise */
  a: number;
  /** distance from the centre, 1 = on the edge of the photo */
  r?: number;
  /** width as a share of the avatar's width */
  s?: number;
  rot?: number;
  flip?: boolean;
  anim?: Anim;
  /** animation delay, s */
  d?: number;
}
export interface DecoSpec {
  /** gradient ring hugging the photo: [light, dark] */
  ring?: [string, string];
  /** soft coloured glow behind the photo */
  glow?: string;
  /** golden halo floating above the head */
  halo?: boolean;
  items?: Item[];
  /** pictures that circle the avatar */
  orbit?: { dur: number; items: Item[] };
}

const GOLD: [string, string] = ['#fff1a8', '#c88a00'];
const STEEL: [string, string] = ['#d1d5db', '#4b5563'];

export const DECO_3D: Record<string, DecoSpec> = {
  iron_ring: { ring: STEEL, items: [{ src: 'nut', a: 135, s: 0.34, rot: -15 }, { src: 'nut', a: -140, s: 0.26, rot: 40 }] },
  tag: { items: [{ src: 'label', a: 140, r: 0.95, s: 0.42, rot: -20, anim: 'sway' }] },
  spark: { orbit: { dur: 14, items: [0, 120, 240].map((a, i) => ({ src: 'sparkles', a, r: 1.05, s: 0.3 - i * 0.04, anim: 'pulse' as const, d: i * 0.5 })) } },
  hearts: {
    orbit: { dur: 16, items: [{ src: 'heart', a: 0, s: 0.28, anim: 'pulse' }, { src: 'heart', a: 120, s: 0.22, anim: 'pulse', d: 0.6 }, { src: 'hearts2', a: 240, s: 0.32 }] },
  },
  bubble: { items: [{ src: 'bubbles', a: -130, s: 0.4, anim: 'float' }, { src: 'bubbles', a: 45, s: 0.26, anim: 'float', d: 1.2 }, { src: 'bubbles', a: 150, s: 0.2, anim: 'float', d: 0.6 }] },
  blueprint: { ring: ['#93c5fd', '#1e3a8a'], items: [{ src: 'ruler_tri', a: 135, s: 0.42, rot: -10 }, { src: 'memo', a: -140, s: 0.36, rot: 12, anim: 'sway' }] },
  sun: { glow: '#fbbf24', items: [{ src: 'sun', a: 40, s: 0.52, anim: 'spin' }, { src: 'sparkles', a: -60, s: 0.2, anim: 'pulse' }] },
  tape: { items: [{ src: 'ruler', a: 150, r: 0.95, s: 0.52, rot: 30 }, { src: 'sparkles', a: -140, s: 0.22, anim: 'pulse' }] },
  ranked: { items: [{ src: 'rainbow', a: 0, r: 1.0, s: 0.78, anim: 'float' }] },
  clouds: { items: [{ src: 'cloud', a: 150, s: 0.44, anim: 'float' }, { src: 'cloud', a: -150, s: 0.36, anim: 'float', d: 1 }, { src: 'cloud', a: 180, r: 1.08, s: 0.3, anim: 'float', d: 0.5 }] },
  squad: { items: [{ src: 'handshake', a: 140, s: 0.44 }, { src: 'sparkles', a: -140, s: 0.2, anim: 'pulse' }] },
  plane: { orbit: { dur: 10, items: [{ src: 'airplane', a: 90, r: 1.08, s: 0.34, rot: 135 }] } },
  sweatband: { ring: ['#fca5a5', '#b91c1c'], items: [{ src: 'sweat', a: 50, s: 0.36, anim: 'float' }, { src: 'sweat', a: -60, s: 0.26, anim: 'float', d: 0.8, flip: true }] },
  stars: {
    orbit: { dur: 18, items: [{ src: 'star', a: 0, s: 0.28, anim: 'pulse' }, { src: 'star_glow', a: 120, s: 0.32 }, { src: 'star', a: 240, s: 0.22, anim: 'pulse', d: 0.7 }] },
  },
  cap: { items: [{ src: 'cap', a: -28, r: 0.8, s: 0.64, rot: -22 }] },
  headphones: { items: [{ src: 'headphone', a: 0, r: 0.24, s: 1.24 }] },
  laurel: { items: [{ src: 'herb', a: -140, r: 1.0, s: 0.52, rot: -40, flip: true }, { src: 'herb', a: 140, r: 1.0, s: 0.52, rot: 40 }] },
  plates: { ring: ['#a1a1aa', '#27272a'], items: [{ src: 'lifter', a: 140, s: 0.46 }, { src: 'sparkles', a: -140, s: 0.24, anim: 'pulse' }] },
  crown: { items: [{ src: 'crown', a: -15, r: 0.95, s: 0.56, rot: -15, anim: 'float' }, { src: 'sparkles', a: 50, s: 0.22, anim: 'pulse' }] },
  lightning: { ring: ['#fde047', '#a16207'], items: [{ src: 'bolt', a: 45, s: 0.42, anim: 'pulse' }, { src: 'bolt', a: -130, s: 0.34, flip: true, anim: 'pulse', d: 0.4 }] },
  viking: { items: [{ src: 'helmet', a: 0, r: 0.82, s: 0.62 }, { src: 'swords', a: 180, r: 0.98, s: 0.4 }] },
  flames: {
    glow: '#f97316',
    items: [
      { src: 'fire', a: -125, s: 0.3, anim: 'float', d: 0.3 },
      { src: 'fire', a: -152, s: 0.36, anim: 'float', d: 0.9 },
      { src: 'fire', a: 180, r: 1.02, s: 0.42, anim: 'float' },
      { src: 'fire', a: 152, s: 0.36, anim: 'float', d: 0.6 },
      { src: 'fire', a: 125, s: 0.3, anim: 'float', d: 1.2 },
    ],
  },
  overhead: { items: [{ src: 'hundred', a: 40, s: 0.42, rot: 10, anim: 'pulse' }, { src: 'biceps', a: -130, s: 0.42, flip: true }] },
  diamond: {
    ring: ['#a5f3fc', '#2563eb'],
    glow: '#38bdf8',
    items: [{ src: 'gem', a: 0, r: 1.02, s: 0.44, anim: 'float' }, { src: 'sparkles', a: 65, s: 0.2, anim: 'pulse' }, { src: 'sparkles', a: -120, s: 0.18, anim: 'pulse', d: 0.7 }],
  },
  sunburst: { ring: GOLD, glow: '#fbbf24', items: [{ src: 'star_glow', a: 0, r: 1.02, s: 0.44, anim: 'spin' }, { src: 'sparkles', a: 130, s: 0.22, anim: 'pulse' }, { src: 'sparkles', a: -130, s: 0.2, anim: 'pulse', d: 0.8 }] },
  gold_1m: { ring: GOLD, items: [{ src: 'money', a: 140, s: 0.44 }], orbit: { dur: 12, items: [{ src: 'coin', a: 0, s: 0.24 }, { src: 'coin', a: 180, s: 0.2 }] } },
  belt: { ring: GOLD, items: [{ src: 'medal1', a: 180, r: 1.0, s: 0.42, anim: 'sway' }, { src: 'crown', a: 0, r: 1.0, s: 0.36 }] },
  year_ring: { ring: ['#fca5a5', '#7f1d1d'], items: [{ src: 'calendar', a: 140, s: 0.42, rot: 8 }, { src: 'fire', a: -140, s: 0.34, anim: 'float' }] },
  pillars: { ring: ['#f3f4f6', '#6b7280'], items: [{ src: 'temple', a: 180, r: 1.0, s: 0.52 }, { src: 'sparkles', a: 40, s: 0.2, anim: 'pulse' }] },
  aura: { ring: ['#e9d5ff', '#6d28d9'], glow: '#a855f7', items: [{ src: 'crystal', a: 150, s: 0.36 }], orbit: { dur: 9, items: [{ src: 'comet', a: 0, r: 1.08, s: 0.34, rot: 45 }] } },
  olympus: {
    ring: ['#fff7ed', '#f59e0b'],
    glow: '#fde68a',
    items: [
      { src: 'wing', a: -100, r: 1.08, s: 0.62, anim: 'sway' },
      { src: 'wing', a: 100, r: 1.08, s: 0.62, flip: true, anim: 'sway' },
      { src: 'crown', a: 0, r: 1.0, s: 0.34 },
    ],
  },
  quest: { items: [{ src: 'scroll', a: 140, s: 0.44, anim: 'sway' }, { src: 'sparkles', a: -60, s: 0.2, anim: 'pulse' }] },
  duo: { items: [{ src: 'biceps', a: -135, s: 0.4, flip: true }, { src: 'biceps', a: 135, s: 0.4 }, { src: 'heart', a: 0, r: 1.02, s: 0.26, anim: 'pulse' }] },
  podium: { items: [{ src: 'medal', a: 150, s: 0.44, anim: 'sway' }, { src: 'star', a: -140, s: 0.22, anim: 'pulse' }] },
  champion: { ring: GOLD, items: [{ src: 'trophy', a: 140, s: 0.48, anim: 'float' }, { src: 'sparkles', a: -150, s: 0.22, anim: 'pulse' }] },
  yc_jan: { ring: ['#e0f2fe', '#0284c7'], orbit: { dur: 20, items: [{ src: 'snowflake', a: 0, s: 0.3 }, { src: 'snowflake', a: 120, s: 0.24 }, { src: 'snowflake', a: 240, s: 0.2 }] } },
  yc_100: { items: [{ src: 'hundred', a: 140, s: 0.46, anim: 'pulse' }, { src: 'biceps', a: -140, s: 0.36, flip: true }] },
  yc_200: { ring: STEEL, items: [{ src: 'mecharm', a: 140, s: 0.46 }, { src: 'bolt', a: -140, s: 0.3, anim: 'pulse' }] },
  yc_year: { ring: GOLD, glow: '#f59e0b', items: [{ src: 'biceps', a: -120, s: 0.42, flip: true }, { src: 'biceps', a: 120, s: 0.42 }, { src: 'crown', a: 0, r: 1.0, s: 0.4, anim: 'float' }] },
  halo: { halo: true, items: [{ src: 'sparkles', a: 55, s: 0.2, anim: 'pulse' }] },
  horns: { items: [{ src: 'devil', a: 40, s: 0.4, anim: 'sway' }] },
  santa: { items: [{ src: 'santa', a: 140, s: 0.44 }, { src: 'xmas_tree', a: -140, s: 0.38 }, { src: 'snowflake', a: 25, s: 0.2, anim: 'float' }] },
  party: { items: [{ src: 'popper', a: 40, s: 0.44, rot: -10, anim: 'sway' }, { src: 'confetti', a: -140, s: 0.34, anim: 'float' }] },
  pumpkin: { glow: '#f97316', items: [{ src: 'pumpkin', a: 140, s: 0.46 }, { src: 'bat', a: -40, s: 0.3, anim: 'float' }, { src: 'bat', a: -80, s: 0.2, anim: 'float', d: 0.7, flip: true }] },
  moon: { glow: '#6366f1', items: [{ src: 'moon', a: 30, s: 0.44, anim: 'float' }, { src: 'star', a: -60, s: 0.18, anim: 'pulse' }, { src: 'star', a: -115, s: 0.14, anim: 'pulse', d: 0.5 }] },
  glitch: { ring: ['#22d3ee', '#d946ef'], items: [{ src: 'alien', a: 140, s: 0.42, anim: 'sway' }] },
  chain: { items: [{ src: 'chains', a: 150, r: 1.0, s: 0.4, rot: -25 }, { src: 'biceps', a: -135, s: 0.36, flip: true }] },
  clover: { items: [{ src: 'clover', a: 140, s: 0.42, anim: 'sway' }, { src: 'sparkles', a: -140, s: 0.2, anim: 'pulse' }] },
  // thank-you for tipping (Settings → Support the app)
  sup_1: { ring: ['#fbcfe8', '#db2777'], glow: '#f472b6', items: [{ src: 'heart_grow', a: 40, s: 0.4, anim: 'pulse' }, { src: 'coffee', a: -140, s: 0.36 }] },
  sup_2: { ring: GOLD, glow: '#fbbf24', items: [{ src: 'heart_ribbon', a: 35, s: 0.42, anim: 'float' }, { src: 'shake', a: -140, s: 0.36 }, { src: 'sparkles', a: 150, s: 0.22, anim: 'pulse' }] },
  sup_3: {
    ring: ['#fff7ed', '#e11d48'],
    glow: '#fb7185',
    items: [{ src: 'crown', a: -12, r: 0.98, s: 0.5, rot: -12, anim: 'float' }, { src: 'heart_sparkle', a: 135, s: 0.38, anim: 'pulse' }, { src: 'heart_grow', a: -135, s: 0.32, anim: 'pulse', d: 0.6 }],
    orbit: { dur: 16, items: [{ src: 'sparkles', a: 90, s: 0.2 }, { src: 'sparkles', a: 270, s: 0.16 }] },
  },
  // limited holiday-event decorations
  ev_christmas: { ring: ['#86efac', '#b91c1c'], items: [{ src: 'snowman', a: 140, s: 0.44 }, { src: 'gift', a: -140, s: 0.34, anim: 'sway' }, { src: 'bell', a: 30, s: 0.26, anim: 'sway' }], orbit: { dur: 22, items: [{ src: 'snowflake', a: 0, s: 0.2 }, { src: 'snowflake', a: 180, s: 0.16 }] } },
  ev_newyear: { ring: ['#fde68a', '#7c3aed'], glow: '#f59e0b', items: [{ src: 'fireworks', a: 35, s: 0.42, anim: 'pulse' }, { src: 'champagne', a: -140, s: 0.4, rot: -15 }, { src: 'sparkles', a: 150, s: 0.22, anim: 'pulse', d: 0.6 }] },
  ev_valentine: { ring: ['#fda4af', '#be123c'], glow: '#f43f5e', items: [{ src: 'heart_arrow', a: 40, s: 0.42, anim: 'pulse' }, { src: 'love_letter', a: -140, s: 0.34, rot: -12 }, { src: 'heart_sparkle', a: 150, s: 0.26, anim: 'float' }] },
  ev_easter: { ring: ['#d9f99d', '#0ea5e9'], items: [{ src: 'rabbit', a: -30, r: 0.95, s: 0.44 }, { src: 'egg', a: 140, s: 0.32, rot: 15, anim: 'sway' }, { src: 'chick', a: -150, s: 0.32 }, { src: 'tulip', a: 175, r: 1.02, s: 0.24 }] },
  ev_summer: { glow: '#facc15', items: [{ src: 'sun_face', a: 35, s: 0.46, anim: 'spin' }, { src: 'palm', a: -145, s: 0.42 }, { src: 'watermelon', a: 150, s: 0.3, rot: 15 }, { src: 'wave', a: 180, r: 1.04, s: 0.3 }] },
  ev_halloween: { glow: '#a855f7', items: [{ src: 'ghost', a: 40, s: 0.42, anim: 'float' }, { src: 'web', a: -40, s: 0.38 }, { src: 'pumpkin', a: 150, s: 0.36 }, { src: 'bat', a: -120, s: 0.24, anim: 'float', d: 0.5 }, { src: 'candy', a: -165, s: 0.22, rot: 30 }] },
  neon: { ring: ['#f0abfc', '#22d3ee'], glow: '#e879f9', items: [{ src: 'mirror_ball', a: 140, s: 0.36, anim: 'spin' }] },
  thorns: { ring: ['#991b1b', '#14532d'], items: [{ src: 'rose', a: 140, s: 0.4, rot: 20 }, { src: 'rose', a: -150, s: 0.3, flip: true }] },
};

const BASE = import.meta.env.BASE_URL;
export const decoSrc = (name: string) => `${BASE}decos/${name}.webp`;

function Pic({ it, size, box, live }: { it: Item; size: number; box: number; live: boolean }) {
  const w = (it.s ?? 0.4) * size;
  const rad = (it.a * Math.PI) / 180;
  const r = ((it.r ?? 1) * size) / 2;
  const x = box / 2 + Math.sin(rad) * r - w / 2;
  const y = box / 2 - Math.cos(rad) * r - w / 2;
  const style: CSSProperties = { left: x, top: y, width: w, height: w, transform: `rotate(${it.rot ?? 0}deg)${it.flip ? ' scaleX(-1)' : ''}` };
  return (
    <span className="absolute" style={style}>
      <img
        src={decoSrc(it.src)}
        alt=""
        draggable={false}
        decoding="async"
        className={`h-full w-full select-none drop-shadow-[0_2px_3px_rgb(0_0_0/0.45)] ${live && it.anim ? `deco-${it.anim}` : ''}`}
        style={live && it.d ? { animationDelay: `${it.d}s` } : undefined}
      />
    </span>
  );
}

/** Draws a decoration around an avatar of `size` px. Small avatars (lists) get a still version. */
export function DecorationArt({ id, size, still }: { id: string | null | undefined; size: number; still?: boolean }) {
  const spec = id ? DECO_3D[id] : null;
  if (!spec) return null;
  // the big preview animates; list and gallery avatars stay still (dozens animating at once stutter)
  const live = !still && size >= 64;
  const box = size * 1.5;
  const off = (size - box) / 2;
  return (
    <div className="deco3d pointer-events-none absolute" style={{ left: off, top: off, width: box, height: box }} aria-hidden>
      {spec.glow && (
        <div
          className={`absolute inset-0 rounded-full ${live ? 'deco-glow' : ''}`}
          // a halo around the photo only: clear over the photo itself (it sits above it)
          style={{ background: `radial-gradient(closest-side, ${spec.glow}00 64%, ${spec.glow}aa 69%, ${spec.glow}00 100%)` }}
        />
      )}
      {spec.ring && (
        <div
          className="absolute rounded-full"
          style={{
            inset: (box - size * 1.1) / 2,
            background: `conic-gradient(from 210deg, ${spec.ring[0]}, ${spec.ring[1]}, ${spec.ring[0]}, ${spec.ring[1]}, ${spec.ring[0]})`,
            WebkitMask: `radial-gradient(farthest-side, transparent calc(100% - ${Math.max(2, size * 0.045)}px), #000 calc(100% - ${Math.max(2, size * 0.045) - 0.5}px))`,
            mask: `radial-gradient(farthest-side, transparent calc(100% - ${Math.max(2, size * 0.045)}px), #000 calc(100% - ${Math.max(2, size * 0.045) - 0.5}px))`,
            filter: `drop-shadow(0 0 ${size * 0.05}px ${spec.ring[0]}aa)`,
          }}
        />
      )}
      {spec.halo && (
        <div
          className={`absolute rounded-[50%] ${live ? 'deco-float' : ''}`}
          style={{
            left: box / 2 - size * 0.36,
            top: box / 2 - size * 0.74,
            width: size * 0.72,
            height: size * 0.2,
            border: `${Math.max(2, size * 0.05)}px solid #fde68a`,
            boxShadow: `0 0 ${size * 0.12}px #fbbf24, inset 0 0 ${size * 0.06}px #fbbf24`,
          }}
        />
      )}
      {spec.items?.map((it, i) => <Pic key={i} it={it} size={size} box={box} live={live} />)}
      {spec.orbit && (
        <div className={`absolute inset-0 ${live ? 'deco-orbit' : ''}`} style={live ? { animationDuration: `${spec.orbit.dur}s` } : undefined}>
          {spec.orbit.items.map((it, i) => (
            <Pic key={i} it={it} size={size} box={box} live={live} />
          ))}
        </div>
      )}
    </div>
  );
}

/** Every picture the decorations use (for the test that checks the files exist). */
export const DECO_FILES = [...new Set(Object.values(DECO_3D).flatMap((s) => [...(s.items ?? []), ...(s.orbit?.items ?? [])].map((i) => i.src)))];
