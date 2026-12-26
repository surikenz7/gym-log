import { PUSH_URL } from '../cloud/config';
import { useSettings } from '../state/settings';
import { IS_NATIVE } from './platform';

/*
 * Tip jar. Tipping is optional and gives a thank-you decoration:
 *   any tip → Supporter, €5+ → also Golden Supporter, €10 → also Legend Supporter.
 *
 * Website: Stripe Payment Links (Apple Pay, Google Pay, cards…). After paying, Stripe sends the
 * person back to …/gym-log/?tip={CHECKOUT_SESSION_ID}; the push worker checks the session with
 * Stripe (GET /tip) and the app hands out the decorations.
 * Store apps: the stores require their own in-app purchases for tips (src/native/tips.ts). The
 * Stripe links must never be shown there.
 */

export type TipId = 'tip_1' | 'tip_3' | 'tip_5' | 'tip_10';
export interface Tip {
  id: TipId;
  eur: number;
  name: string;
  pic: string;
}
export const TIPS: Tip[] = [
  { id: 'tip_1', eur: 1, name: 'Coffee', pic: 'coffee' },
  { id: 'tip_3', eur: 3, name: 'Protein shake', pic: 'shake' },
  { id: 'tip_5', eur: 5, name: 'Gym day', pic: 'lifter' },
  { id: 'tip_10', eur: 10, name: 'Legend', pic: 'crown' },
];

/**
 * Stripe Payment Links (public URLs from the Stripe dashboard, see CLOUD_SETUP.md section 9).
 * Empty = tips on the website stay hidden.
 */
export const STRIPE_LINKS: Record<TipId, string> = {
  tip_1: '',
  tip_3: '',
  tip_5: '',
  tip_10: '',
};
// (the local dev server shows the tiers anyway, so the sheet can be checked before Stripe is set up)
export const webTipsReady = () => !IS_NATIVE && (import.meta.env.DEV || TIPS.every((t) => STRIPE_LINKS[t.id]));

/** Decorations a tip of this many euros unlocks. */
export function decosForTip(eur: number): string[] {
  if (eur < 0.5) return [];
  return ['sup_1', ...(eur >= 4.5 ? ['sup_2'] : []), ...(eur >= 9.5 ? ['sup_3'] : [])];
}

/** Adds the thank-you decorations and wears the best one. Returns the ones that are new. */
export function grantTip(eur: number): string[] {
  const s = useSettings.getState();
  const have = new Set(s.decos ?? []);
  const add = decosForTip(eur);
  const fresh = add.filter((d) => !have.has(d));
  if (add.length) s.update({ decos: [...have, ...fresh], deco: add[add.length - 1] });
  return fresh;
}

const PENDING = 'gym-log:tip-session';
const DONE = 'gym-log:tip-done';

/** main.tsx: remember the Stripe session from ?tip=… until the app has checked it. */
export function rememberTipSession(id: string) {
  try {
    sessionStorage.setItem(PENDING, id);
  } catch {
    /* storage blocked */
  }
}

/**
 * Checks a returning Stripe tip (once per session id). Returns the euros paid, 0 if not paid,
 * or null when there's nothing to check.
 */
export async function checkReturningTip(fetcher: typeof fetch = fetch): Promise<number | null> {
  let id: string | null = null;
  try {
    id = sessionStorage.getItem(PENDING);
  } catch {
    return null;
  }
  if (!id) return null;
  const done = new Set<string>(JSON.parse(localStorage.getItem(DONE) ?? '[]'));
  if (done.has(id)) {
    sessionStorage.removeItem(PENDING);
    return null;
  }
  const res = await fetcher(`${PUSH_URL}/tip?session=${encodeURIComponent(id)}`);
  const body = (await res.json().catch(() => ({}))) as { paid?: boolean; amount?: number };
  sessionStorage.removeItem(PENDING);
  if (!body.paid) return 0;
  done.add(id);
  localStorage.setItem(DONE, JSON.stringify([...done].slice(-20)));
  return (body.amount ?? 0) / 100;
}
