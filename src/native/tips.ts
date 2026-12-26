import { TIPS, type TipId } from '../lib/tips';

/*
 * Tips in the store apps, as consumable in-app purchases (Apple and Google require this for tips).
 * The stores' own payment sheets offer cards, Apple Pay / Google Pay, PayPal and so on.
 *
 * Uses cordova-plugin-purchase (CdvPurchase). It is installed only once the store products exist
 * (MOBILE.md → "Tips"): until then `window.CdvPurchase` is missing and tips stay hidden in the app.
 * Products: tip_1, tip_3, tip_5, tip_10 (consumable).
 */

interface CdvProduct {
  id: string;
  canPurchase: boolean;
  pricing?: { price: string };
  getOffer(): { order(): Promise<unknown> } | undefined;
}
interface CdvTransaction {
  products: { id: string }[];
  finish(): Promise<void>;
}
interface CdvStore {
  register(p: { id: string; type: string; platform: string }[]): void;
  when(): { approved(cb: (t: CdvTransaction) => void): { finished?: unknown } };
  initialize(platforms: string[]): Promise<unknown>;
  get(id: string): CdvProduct | undefined;
}
declare global {
  interface Window {
    CdvPurchase?: { store: CdvStore; ProductType: { CONSUMABLE: string }; Platform: { GOOGLE_PLAY: string; APPLE_APPSTORE: string } };
  }
}

let ready: Promise<boolean> | null = null;
let onPaid: (eur: number) => void = () => {};

/** Starts the store connection once; resolves false when in-app tips aren't available. */
export function initStoreTips(paid: (eur: number) => void): Promise<boolean> {
  onPaid = paid;
  if (ready) return ready;
  ready = (async () => {
    const c = window.CdvPurchase;
    if (!c) return false;
    const platform = /iphone|ipad|ipod/i.test(navigator.userAgent) ? c.Platform.APPLE_APPSTORE : c.Platform.GOOGLE_PLAY;
    c.store.register(TIPS.map((t) => ({ id: t.id, type: c.ProductType.CONSUMABLE, platform })));
    c.store.when().approved((tr) => {
      // a consumable must be "finished" or the store refunds it after a few days
      for (const p of tr.products) {
        const tip = TIPS.find((t) => t.id === p.id);
        if (tip) onPaid(tip.eur);
      }
      void tr.finish();
    });
    await c.store.initialize([platform]);
    return TIPS.every((t) => c.store.get(t.id)?.canPurchase);
  })().catch(() => false);
  return ready;
}

/** Localised store price, e.g. "29,00 Kč". */
export const storePrice = (id: TipId) => window.CdvPurchase?.store.get(id)?.pricing?.price ?? null;

/** Opens the store's payment sheet for a tip. */
export async function buyTip(id: TipId) {
  const offer = window.CdvPurchase?.store.get(id)?.getOffer();
  if (!offer) throw new Error('not available');
  await offer.order();
}
