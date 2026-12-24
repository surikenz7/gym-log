import { create } from 'zustand';
import { useShallow } from 'zustand/react/shallow';
import { getKv, KV_SETTINGS, setKv } from '../db/db';
import { applyLook } from '../lib/theme';
import { DEFAULT_SETTINGS, type Settings } from '../types';

interface SettingsState extends Settings {
  update: (patch: Partial<Settings>) => void;
}

export const useSettings = create<SettingsState>((set, get) => ({
  ...DEFAULT_SETTINGS,
  update: (patch) => {
    set(patch);
    const { update: _u, ...rest } = { ...get() };
    void setKv(KV_SETTINGS, rest);
  },
}));

if (typeof document !== 'undefined') {
  const look = (s: Settings) =>
    applyLook(s.theme, s.style, s.mode, { textSize: s.textSize, glow: s.glow, grain: s.grain, font: s.font, corners: s.corners, accent: s.accentCustom, done: s.doneColor });
  const KEYS = ['theme', 'style', 'mode', 'textSize', 'glow', 'grain', 'font', 'corners', 'accentCustom', 'doneColor'] as const;
  look(DEFAULT_SETTINGS);
  useSettings.subscribe((s, prev) => {
    if (KEYS.some((k) => s[k] !== prev[k])) look(s);
  });
}

export async function loadSettings() {
  const saved = await getKv<Partial<Settings>>(KV_SETTINGS);
  if (saved) useSettings.setState({ ...DEFAULT_SETTINGS, ...saved });
}

/** Settings that change all the time (counters, logs) and that most screens never show. */
type Noisy = 'yearChallenge' | 'xpLog' | 'decos' | 'rankPeak' | 'medals' | 'duos';
export type QuietSettings = Omit<SettingsState, Noisy>;

/**
 * Everything except the noisy fields, for screens that only show units, look and names: they no longer
 * re-render on every push-up tap, XP award or decoration unlock. Read a noisy field with its own selector.
 */
export function useQuietSettings(): QuietSettings {
  return useSettings(
    useShallow((s) => {
      const { yearChallenge: _a, xpLog: _b, decos: _c, rankPeak: _d, medals: _e, duos: _f, ...rest } = s;
      return rest;
    }),
  );
}
