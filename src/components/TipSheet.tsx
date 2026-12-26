import { Heart } from 'lucide-react';
import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { t } from '../i18n';
import { decoById } from '../lib/decorations';
import { haptic } from '../lib/haptics';
import { IS_NATIVE } from '../lib/platform';
import { fanfare } from '../lib/sound';
import { checkReturningTip, decosForTip, grantTip, STRIPE_LINKS, TIPS, webTipsReady, type TipId } from '../lib/tips';
import { toast } from '../state/dialog';
import { decoSrc, DecorationArt } from './Decorations';
import { Confetti } from './Rewards';
import { Sheet } from './ui';
import { Avatar } from './WorkoutFeed';

export const useTipUI = create<{ open: boolean; thanks: string[] | null }>(() => ({ open: false, thanks: null }));
export const openTips = () => useTipUI.setState({ open: true });

const native = () => import('../native/tips');

/** Called when a tip is confirmed (web or store): decorations + thank-you screen. */
function thank(eur: number) {
  const fresh = grantTip(eur);
  useTipUI.setState({ open: false, thanks: decosForTip(eur).length ? (fresh.length ? fresh : decosForTip(eur)) : [] });
  haptic('success');
  fanfare(true);
}

/** Whether tips can be offered here: Stripe links on the website, store products in the apps. */
export function useTipsAvailable(): boolean {
  const [ok, setOk] = useState(() => webTipsReady());
  useEffect(() => {
    if (!IS_NATIVE) return;
    void native()
      .then((m) => m.initStoreTips(thank))
      .then(setOk);
  }, []);
  return ok;
}

function TierArt({ eur }: { eur: number }) {
  const ids = decosForTip(eur);
  const best = ids[ids.length - 1];
  return (
    <div className="relative h-8 w-8 shrink-0">
      <div className="h-8 w-8 rounded-full bg-card2" />
      <DecorationArt id={best} size={32} still />
    </div>
  );
}

/** The tip sheet (mounted once in App, opened with openTips()). Also checks returning Stripe tips. */
export function TipHost() {
  const { open, thanks } = useTipUI();
  const available = useTipsAvailable();
  const [prices, setPrices] = useState<Record<string, string | null>>({});

  // back from Stripe Checkout with ?tip=…
  useEffect(() => {
    void checkReturningTip()
      .then((eur) => {
        if (eur == null) return;
        if (eur > 0) thank(eur);
        else toast(t('The payment wasn’t completed, nothing was charged'));
      })
      .catch(() => toast(t('Couldn’t confirm the tip. Check your connection and reopen the app.')));
  }, []);

  useEffect(() => {
    if (!open || !IS_NATIVE) return;
    void native().then((m) => setPrices(Object.fromEntries(TIPS.map((x) => [x.id, m.storePrice(x.id)]))));
  }, [open]);

  const pay = async (id: TipId) => {
    haptic();
    if (!IS_NATIVE) {
      location.href = STRIPE_LINKS[id];
      return;
    }
    try {
      await (await native()).buyTip(id);
    } catch {
      toast(t('The store isn’t available right now'));
    }
  };

  return (
    <>
      <Sheet open={open} onClose={() => useTipUI.setState({ open: false })} title={t('Support Gym Log')}>
        <div className="px-4 pb-2">
          <div className="flex flex-col items-center pt-2 text-center">
            <img src={decoSrc('heart_grow')} alt="" className="h-16 w-16" draggable={false} />
            <p className="mt-3 text-sm text-white/80">{t('Gym Log is free, with no ads. If you enjoy it, a tip keeps it going.')}</p>
            <p className="mt-1 text-xs text-muted">{t('Every tip unlocks a thank-you decoration for your profile.')}</p>
          </div>
          {available ? (
            <div className="mt-4 space-y-2">
              {TIPS.map((x) => (
                <button key={x.id} onClick={() => pay(x.id)} className="press cut-sm flex w-full items-center gap-3 bg-card2 px-3 py-2.5 text-left">
                  <img src={decoSrc(x.pic)} alt="" className="h-10 w-10 shrink-0" draggable={false} />
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold">{t(x.name)}</div>
                    <div className="truncate text-[11px] text-muted">
                      {decosForTip(x.eur)
                        .map((d) => decoById(d)!.name)
                        .join(' + ')}
                    </div>
                  </div>
                  <TierArt eur={x.eur} />
                  <div className="w-16 shrink-0 text-right font-display text-lg font-bold">{(IS_NATIVE && prices[x.id]) || `€${x.eur}`}</div>
                </button>
              ))}
              <p className="pt-1 text-center text-[11px] text-muted">
                {IS_NATIVE ? t('Paid through the app store. One-time, nothing recurring.') : t('Secure checkout by Stripe: Apple Pay, Google Pay or card. One-time, nothing recurring.')}
              </p>
            </div>
          ) : (
            <p className="mt-5 text-center text-sm text-muted">{t('Tips aren’t available here yet.')}</p>
          )}
        </div>
      </Sheet>

      <Sheet open={!!thanks} onClose={() => useTipUI.setState({ thanks: null })}>
        {thanks && (
          <div className="relative flex flex-col items-center px-6 pb-6 pt-8 text-center">
            <Confetti colors={['#f472b6', '#fbbf24', '#fb7185', '#fde68a']} />
            <Avatar size={120} />
            <div className="mt-8 flex items-center gap-2 font-display text-2xl font-bold uppercase">
              <Heart className="fill-current text-rose-400" size={22} /> {t('Thank you!')}
            </div>
            <p className="mt-2 text-sm text-white/80">{t('Your support means a lot and keeps Gym Log free for everyone.')}</p>
            {thanks.length > 0 && (
              <p className="mt-3 text-sm">
                {t('Unlocked')}: <b>{thanks.map((d) => decoById(d)!.name).join(', ')}</b>
              </p>
            )}
            <button onClick={() => useTipUI.setState({ thanks: null })} className="press cut-sm grad mt-6 w-full py-3 font-display text-lg font-bold tracking-wider">
              {t('Done')}
            </button>
          </div>
        )}
      </Sheet>
    </>
  );
}

/** "Support the app" row content for Settings (hidden when tips aren't available). */
export function SupportCard({ onDismiss }: { onDismiss?: () => void }) {
  const available = useTipsAvailable();
  if (!available) return null;
  return (
    <div className="cut-sm relative flex items-center gap-3 bg-card p-3">
      <img src={decoSrc('heart_grow')} alt="" className="h-10 w-10 shrink-0" draggable={false} />
      <button onClick={openTips} className="min-w-0 flex-1 text-left">
        <div className="font-semibold">{t('Support the app')}</div>
        <div className="text-xs text-muted">{t('Tip any amount and get a Supporter decoration')}</div>
      </button>
      {onDismiss && (
        <button onClick={onDismiss} className="px-2 text-lg text-muted" aria-label={t('Close')}>
          ×
        </button>
      )}
    </div>
  );
}
