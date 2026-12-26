import { beforeEach, describe, expect, it, vi } from 'vitest';
import { decoProgress, decoRoute, DECO_STEPS, DECORATIONS, supporterTier } from '../lib/decorations';

// tips.ts reads web storage; give the node test environment a tiny in-memory one
const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};
vi.stubGlobal('sessionStorage', mem());
vi.stubGlobal('localStorage', mem());
const { checkReturningTip, decosForTip, rememberTipSession } = await import('../lib/tips');

describe('tips', () => {
  beforeEach(() => sessionStorage.removeItem('gym-log:tip-session'));

  it('maps tip amounts to thank-you decorations', () => {
    expect(decosForTip(0)).toEqual([]);
    expect(decosForTip(1)).toEqual(['sup_1']);
    expect(decosForTip(3)).toEqual(['sup_1']);
    expect(decosForTip(5)).toEqual(['sup_1', 'sup_2']);
    expect(decosForTip(10)).toEqual(['sup_1', 'sup_2', 'sup_3']);
    expect(supporterTier(['crown', 'sup_1', 'sup_2'])).toBe(2);
    expect(supporterTier([])).toBe(0);
  });

  it('checks a returning Stripe session once', async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ paid: true, amount: 500 }))) as unknown as typeof fetch;
    expect(await checkReturningTip(fetcher)).toBeNull(); // nothing pending
    rememberTipSession('cs_test_abcdefghijkl');
    expect(await checkReturningTip(fetcher)).toBe(5);
    rememberTipSession('cs_test_abcdefghijkl'); // reloading the same return link doesn't pay twice
    expect(await checkReturningTip(fetcher)).toBeNull();
    expect(fetcher).toHaveBeenCalledTimes(1);
    const unpaid = vi.fn(async () => new Response(JSON.stringify({ paid: false }))) as unknown as typeof fetch;
    rememberTipSession('cs_test_zzzzzzzzzzzz');
    expect(await checkReturningTip(unpaid)).toBe(0);
  });
});

describe('decoration details', () => {
  it('has exact steps for every decoration that isn’t secret', () => {
    for (const d of DECORATIONS) if (d.kind !== 'egg' && d.kind !== 'code') expect(DECO_STEPS[d.id], d.id).toBeTruthy();
    expect(decoRoute('sup_1')).toBe('tip');
    expect(decoRoute('crown')).toBe('/ranks');
  });

  it('measures progress', () => {
    const totals = { workouts: 37, prs: 12, streak: 3, volume: 81234.4, big3: 300 };
    expect(decoProgress('laurel', { totals })).toEqual({ value: 37, goal: 50, unit: 'workouts' });
    expect(decoProgress('lightning', { totals })).toEqual({ value: 12, goal: 50, unit: 'PRs' });
    expect(decoProgress('headphones', { totals })).toEqual({ value: 3, goal: 4, unit: 'weeks' });
    expect(decoProgress('plates', { totals })?.value).toBe(81234);
    expect(decoProgress('crown', { overall: 300 })).toEqual({ value: 300, goal: 350, unit: 'pts' });
    expect(decoProgress('ev_christmas', { event: { id: 'christmas', done: 2, of: 3 } })).toEqual({ value: 2, goal: 3, unit: 'challenges' });
    expect(decoProgress('ev_halloween', { event: { id: 'christmas', done: 2, of: 3 } })).toBeNull();
    expect(decoProgress('tag', { totals })).toBeNull();
  });
});
