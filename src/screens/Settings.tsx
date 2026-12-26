import { motion } from 'framer-motion';
import { SupportCard } from '../components/TipSheet';
import { Bell, Check, ChevronRight, ExternalLink, FileText, Languages, Paintbrush, Smartphone, Sparkles, Download, ImageDown, Shield, Trash2, Upload } from 'lucide-react';
import { PRIVACY_URL, TERMS_URL } from '../lib/legal';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { REST_OPTIONS } from '../components/ExerciseCard';
import { RankSetup } from '../components/RankParts';
import { detectLang, LANGS } from '../i18n';
import { Header, Page, Sheet, SheetItem } from '../components/ui';
import { db } from '../db/db';
import { exportBackup, importBackup } from '../import/backup';
import { BUILTIN, imageUrl, useLibrary } from '../lib/exercises';
import { STYLES, THEMES } from '../lib/theme';
import { fmtDurationLong, fmtNum, kgTo } from '../lib/units';
import { useLatestBodyweight } from '../lib/useProgress';
import { AvatarPicker } from './Profile';
import { AccountSection } from './Social';
import { useOnboardingReplay } from './Onboarding';
import { useAccount } from '../cloud/account';
import { disablePush, enablePush, pushConfigured, pushState, type PushState } from '../cloud/push';
import { unlockDecoration } from './Decorations';
import { DECORATIONS } from '../lib/decorations';
import { haptic } from '../lib/haptics';
import { IS_NATIVE, isStandalone } from '../lib/platform';
import { fanfare } from '../lib/sound';
import { confirmDialog, toast } from '../state/dialog';
import { useSettings } from '../state/settings';
import { useWorkout } from '../state/workout';
import { t } from '../i18n';

export function Section({ title, children, foot }: { title: string; children: ReactNode; foot?: string }) {
  return (
    <div>
      <div className="label px-4 pb-1.5">{title}</div>
      <div className="divide-y divide-line overflow-hidden cut bg-card">{children}</div>
      {foot && <div className="px-4 pt-1.5 text-xs text-muted">{foot}</div>}
    </div>
  );
}

export function Row({ label, children, onClick, icon }: { label: ReactNode; children?: ReactNode; onClick?: () => void; icon?: ReactNode }) {
  const C = onClick ? 'button' : 'div';
  return (
    <C onClick={onClick} className={`flex w-full items-center gap-3 px-4 py-3 text-left ${onClick ? 'active:bg-card2' : ''}`}>
      {icon && <span className="text-accent">{icon}</span>}
      <span className="flex-1">{label}</span>
      {children}
    </C>
  );
}

export function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button onClick={() => onChange(!on)} className={`relative h-[31px] w-[51px] rounded-full transition-colors ${on ? 'bg-done' : 'bg-line'}`}>
      <motion.span className="absolute top-[2px] h-[27px] w-[27px] rounded-full bg-[#fff] shadow" animate={{ left: on ? 22 : 2 }} transition={{ type: 'spring', stiffness: 700, damping: 35 }} />
    </button>
  );
}

export function Segmented<T extends string>({ value, options, onChange, labels }: { value: T; options: T[]; onChange: (v: T) => void; labels?: Record<T, string> }) {
  return (
    <div className="relative flex rounded-lg bg-card2 p-0.5">
      {options.map((o) => (
        <button key={o} onClick={() => onChange(o)} className={`relative z-10 min-w-[52px] px-3 py-1 text-sm font-semibold ${value === o ? 'text-ink' : ''}`}>
          {value === o && <motion.span layoutId={`seg-${options.join()}`} className="absolute inset-0 -z-10 rounded-md bg-accent" />}
          {labels?.[o] ? t(labels[o]) : o}
        </button>
      ))}
    </div>
  );
}

async function downloadImages(onProgress: (done: number, total: number) => void) {
  const urls = BUILTIN.filter((e) => e.img).flatMap((e) => [imageUrl(e.img!, 0), imageUrl(e.img!, 1)]);
  const cache = await caches.open('exercise-images-v2');
  let done = 0;
  let i = 0;
  const worker = async () => {
    while (i < urls.length) {
      const url = urls[i++];
      try {
        if (!(await cache.match(url))) {
          const res = await fetch(url, { mode: 'cors' });
          if (res.ok) await cache.put(url, res);
        }
      } catch {
        /* offline or blocked; skip */
      }
      onProgress(++done, urls.length);
    }
  };
  await Promise.all(Array.from({ length: 8 }, worker));
}

/** Message notifications: in-app banner always, real push when the relay is set up and the app is installed. */
function NotificationsSection() {
  const a = useAccount();
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => void pushState().then(setState), []);
  if (a.status !== 'signedIn' || !a.uid) return null;
  const foot =
    state === 'needs-install'
      ? t('On iPhone, notifications work in the app added to the Home Screen (Share → Add to Home Screen, iOS 16.4+).')
      : state === 'denied'
        ? t('Notifications are blocked — allow them in iPhone Settings → Notifications → Gym Log.')
        : !pushConfigured || IS_NATIVE
          ? t('New messages pop up as a banner while the app is open.')
          : t('Get a notification for every new message, even when the app is closed.');
  const toggle = async (on: boolean) => {
    if (busy) return;
    setBusy(true);
    try {
      if (on) setState(await enablePush(a.uid!));
      else {
        await disablePush(a.uid!);
        setState('off');
      }
      haptic('success');
    } catch {
      toast(t('Couldn’t turn on notifications — try again'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Section title={t('Notifications')} foot={foot}>
      <Row label={t('Message notifications')} icon={<Bell size={20} />}>
        {pushConfigured && (state === 'on' || state === 'off') ? <Toggle on={state === 'on'} onChange={(v) => void toggle(v)} /> : <span className="text-sm text-muted">{t('In app')}</span>}
      </Row>
    </Section>
  );
}

/** Store app (Android 12+): "Alarms & reminders", so the rest alert isn't late. Re-checked when you come back. */
function ExactAlarmRow() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  useEffect(() => {
    const check = () => void import('../native/live').then((l) => l.exactAlarmsAllowed()).then(setAllowed);
    check();
    document.addEventListener('visibilitychange', check);
    return () => document.removeEventListener('visibilitychange', check);
  }, []);
  if (allowed === null) return null;
  return (
    <Row label={t('Rest alerts on the second')} onClick={allowed ? undefined : () => void import('../native/live').then((l) => l.openExactAlarmSettings())}>
      <span className={`text-sm ${allowed ? 'text-muted' : 'font-semibold text-accent'}`}>{allowed ? t('On') : t('Allow')}</span>
    </Row>
  );
}

/** Store app: the automatic backup file (src/native/backup.ts). Tap = back up now. */
function AutoBackupRow() {
  const on = useSettings((s) => s.autoBackup !== false);
  const update = useSettings((s) => s.update);
  const [info, setInfo] = useState<{ at: number; where: string } | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  useEffect(() => void import('../native/backup').then((b) => b.lastAutoBackup()).then((i) => setInfo(i ?? null)), []);
  const now = async () => {
    if (busy) return;
    setBusy(true);
    const r = await (await import('../native/backup')).autoBackupNow();
    setBusy(false);
    if (r) {
      setInfo(r);
      haptic('success');
      toast(t('Backup saved to {where}', { where: r.where === 'app storage' ? t('app storage') : r.where }));
    } else toast(t('Couldn’t save the backup'));
  };
  const when = info ? `${new Date(info.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} ${new Date(info.at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}` : t('Not yet');
  return (
    <>
      <Row label={t('Automatic backup')} icon={<Shield size={20} />}>
        <Toggle on={on} onChange={(autoBackup) => update({ autoBackup })} />
      </Row>
      {on && (
        <Row label={busy ? t('Saving…') : t('Last backup')} onClick={() => void now()}>
          <span className="text-sm text-muted">{info === undefined ? '…' : when}</span>
        </Row>
      )}
    </>
  );
}

/** Tiny screen-size readout — helps when fixing layout issues on a specific iPhone. */
function ScreenInfo() {
  const [info, setInfo] = useState('');
  useEffect(() => {
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;padding-bottom:env(safe-area-inset-bottom);padding-top:env(safe-area-inset-top);visibility:hidden';
    document.body.appendChild(probe);
    const cs = getComputedStyle(probe);
    setInfo(`screen ${screen.width}×${screen.height} · view ${innerWidth}×${innerHeight} · safe ${parseInt(cs.paddingTop)}/${parseInt(cs.paddingBottom)}`);
    probe.remove();
  }, []);
  return <span className="opacity-60">{info}</span>;
}

export function Settings() {
  const s = useSettings();
  const nav = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [img, setImg] = useState<{ done: number; total: number } | null>(null);
  const [rankSheet, setRankSheet] = useState(false);
  const [langSheet, setLangSheet] = useState(false);
  const taps = useRef<number[]>([]);
  // easter egg: tap the version number 7 times quickly
  const tapVersion = () => {
    const now = Date.now();
    taps.current = [...taps.current.filter((t) => now - t < 3000), now];
    if (taps.current.length >= 7 && unlockDecoration('glitch')) {
      taps.current = [];
      haptic('success');
      fanfare(true);
      toast(t('👾 Secret decoration unlocked: Glitch'));
    }
  };
  const bw = useLatestBodyweight();
  const [storage, setStorage] = useState<{ persisted: boolean; usage: number } | null>(null);
  const standalone = isStandalone();

  useEffect(() => {
    void (async () => {
      const persisted = (await navigator.storage?.persisted?.()) ?? false;
      const est = await navigator.storage?.estimate?.();
      setStorage({ persisted, usage: est?.usage ?? 0 });
    })();
  }, [img]);

  return (
    <Page pushed>
      <Header back title={t('Settings')} />
      <div className="space-y-6 px-4 pb-12 pt-2">
        <Section title={t('Account')}>
          <AccountSection />
        </Section>

        <Section title={t('Profile')}>
          <div className="flex items-center gap-4 px-4 py-3">
            <AvatarPicker size={56} />
            <div className="text-sm text-muted">{t('Tap to change your profile picture or decoration.')}</div>
          </div>
          <Row label={t('Avatar decorations')} icon={<Sparkles size={20} />} onClick={() => nav('/decorations')}>
            <span className="text-sm text-muted">
              {(s.decos ?? []).length}/{DECORATIONS.length}
            </span>
            <ChevronRight size={18} className="text-muted" />
          </Row>
          <Row label={t('Your name')}>
            <input
              value={s.name}
              onChange={(e) => s.update({ name: e.target.value })}
              placeholder={t('Your name')}
              className="w-40 bg-transparent text-right outline-none placeholder:text-muted"
            />
          </Row>
          <Row label={t('Sex, age & bodyweight')} icon={<Shield size={20} />} onClick={() => setRankSheet(true)}>
            <span className="text-sm text-muted">
              <span>{s.sex ? t(s.sex === 'male' ? 'Male' : 'Female') : t('Not set')}</span>
              {s.birthYear ? ` · ${new Date().getFullYear() - s.birthYear}` : ''}
              {bw ? ` · ${fmtNum(kgTo(bw, s.weightUnit))} ${s.weightUnit}` : ''}
            </span>
            <ChevronRight size={18} className="text-muted" />
          </Row>
        </Section>

        <NotificationsSection />

        <Section title={t('Language')}>
          <Row label={t('Language')} icon={<Languages size={20} />} onClick={() => setLangSheet(true)}>
            <span className="text-sm text-muted">{s.lang && s.lang !== 'auto' ? LANGS.find((l) => l.id === s.lang)?.name : `${t('Automatic')} (${LANGS.find((l) => l.id === detectLang())?.name})`}</span>
            <ChevronRight size={18} className="text-muted" />
          </Row>
        </Section>
        <Sheet open={langSheet} onClose={() => setLangSheet(false)} title={t('Language')}>
          <SheetItem label={`${t('Automatic')} · ${LANGS.find((l) => l.id === detectLang())?.name}`} icon={<Smartphone size={20} />} right={!s.lang || s.lang === 'auto' ? <Check size={18} className="text-accent" /> : undefined} onClick={() => (setLangSheet(false), s.update({ lang: 'auto' }))} />
          {LANGS.map((l) => (
            <SheetItem key={l.id} label={l.name} icon={<span className="text-xl leading-none">{l.flag}</span>} right={s.lang === l.id ? <Check size={18} className="text-accent" /> : undefined} onClick={() => (setLangSheet(false), s.update({ lang: l.id }))} />
          ))}
        </Sheet>

        <Section title={t('Setup')}>
          <Row label={t('Run the welcome setup again')} icon={<Sparkles size={20} />} onClick={() => useOnboardingReplay.setState({ open: true })}>
            <ChevronRight size={18} className="text-muted" />
          </Row>
        </Section>

        <Section title={t('Appearance')}>
          <Row label={t('Look & colours')} icon={<Paintbrush size={20} />} onClick={() => nav('/appearance')}>
            <span className="text-sm text-muted">
              {t(STYLES[s.style].name)} · {s.accentCustom ? t('Custom') : THEMES[s.theme].name}
            </span>
            <span className="h-5 w-5 rounded-full" style={{ background: `linear-gradient(135deg, rgb(var(--accent)), rgb(var(--accent2)))` }} />
            <ChevronRight size={18} className="text-muted" />
          </Row>
        </Section>

        <Section title={t('Units')}>
          <Row label={t('Weight')}>
            <Segmented value={s.weightUnit} options={['kg', 'lbs']} onChange={(weightUnit) => s.update({ weightUnit })} />
          </Row>
          <Row label={t('Distance')}>
            <Segmented value={s.distanceUnit} options={['km', 'mi']} onChange={(distanceUnit) => s.update({ distanceUnit })} />
          </Row>
        </Section>

        <Section
          title={t('Workout')}
          foot={
            IS_NATIVE
              ? t('Your workout and rest timer stay on the lock screen, and you get an alert when the rest is over, even with the phone locked.')
              : t('The rest timer plays a sound when it’s done while the app is open. Vibration works on iOS 18 and newer.')
          }
        >
          <Row label={t('Default rest timer')}>
            <select value={s.defaultRest} onChange={(e) => s.update({ defaultRest: Number(e.target.value) })} className="appearance-none rounded-lg bg-card2 px-3 py-1.5 text-sm font-semibold outline-none">
              {REST_OPTIONS.map((r) => (
                <option key={r} value={r}>
                  {r ? fmtDurationLong(r) : 'Off'}
                </option>
              ))}
            </select>
          </Row>
          <Row label={t('Rest timer sound')}>
            <Toggle on={s.sound} onChange={(sound) => s.update({ sound })} />
          </Row>
          {IS_NATIVE && (
            <Row label={t('Workout on lock screen')}>
              <Toggle on={s.lockScreen !== false} onChange={(lockScreen) => s.update({ lockScreen })} />
            </Row>
          )}
          {IS_NATIVE && s.lockScreen !== false && <ExactAlarmRow />}
          <Row label={t('Keep screen on during workout')}>
            <Toggle on={s.keepAwake} onChange={(keepAwake) => s.update({ keepAwake })} />
          </Row>
          <Row label={t('Vibration feedback')}>
            <Toggle on={s.haptics} onChange={(haptics) => s.update({ haptics })} />
          </Row>
          <Row label={t('Show RPE column')}>
            <Toggle on={s.showRpe} onChange={(showRpe) => s.update({ showRpe })} />
          </Row>
          <Row label={t('Celebrations (confetti & fanfare)')}>
            <Toggle on={s.celebrations !== false} onChange={(celebrations) => s.update({ celebrations })} />
          </Row>
        </Section>

        <Section
          title={t('Data')}
          foot={
            IS_NATIVE
              ? t('After every workout the app saves a backup file to Documents/Gym Log on this phone. Export one now and then to Google Drive or iCloud too, in case you lose the phone.')
              : t('Everything is stored only on this phone. Export a backup now and then (e.g. to iCloud Drive) so you never lose your history.')
          }
        >
          {IS_NATIVE && <AutoBackupRow />}
          <Row label={t('Export backup')} icon={<Download size={20} />} onClick={() => exportBackup().catch((e) => toast(String(e.message ?? e)))} />
          <Row label={t('Restore from backup')} icon={<Upload size={20} />} onClick={() => fileRef.current?.click()} />
          <Row label={t('Import from Hevy (CSV)')} icon={<Upload size={20} />} onClick={() => nav('/import/hevy')}>
            <ChevronRight size={18} className="text-muted" />
          </Row>
        </Section>
        <input
          ref={fileRef}
          type="file"
          // Android's picker often greys out .json files it doesn't know; the content is checked anyway
          accept={IS_NATIVE ? undefined : '.json,application/json'}
          className="hidden"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            try {
              const r = await importBackup(await f.text());
              toast(`Restored ${r.workouts} workouts, ${r.routines} routines`);
            } catch (err) {
              toast((err as Error).message);
            }
          }}
        />

        <Section title={t('Offline')} foot={t('Exercise pictures load from the internet the first time and are then saved. Download them all once on Wi-Fi to have every picture in the gym (~65 MB).')}>
          <Row label={img ? (img.done < img.total ? `Downloading… ${img.done}/${img.total}` : 'All images downloaded ✓') : 'Download all exercise images'} icon={<ImageDown size={20} />} onClick={img && img.done < img.total ? undefined : () => downloadImages((done, total) => setImg({ done, total }))} />
          {img && img.done < img.total && (
            <div className="px-4 pb-3">
              <div className="h-1.5 overflow-hidden rounded-full bg-card2">
                <motion.div className="h-full bg-accent" animate={{ width: `${(img.done / img.total) * 100}%` }} />
              </div>
            </div>
          )}
          <Row label={t('Storage used')}>
            <span className="text-sm text-muted">{storage ? `${(storage.usage / 1e6).toFixed(1)} MB${storage.persisted ? ' · protected' : ''}` : '…'}</span>
          </Row>
          {!standalone && (
            <div className="px-4 py-3 text-sm text-warn">Tip: add this app to your Home Screen (Share → Add to Home Screen) so iOS keeps your data safe.</div>
          )}
        </Section>

        <Section title={t('Danger zone')}>
          <Row
            label={<span className="text-danger">{t('Delete all data')}</span>}
            icon={<Trash2 size={20} className="text-danger" />}
            onClick={async () => {
              if (!(await confirmDialog(t('Delete everything?'), t('All workouts, routines and custom exercises will be permanently deleted. Export a backup first!'), t('Delete All'), true))) return;
              await Promise.all([db.workouts.clear(), db.routines.clear(), db.folders.clear(), db.exercises.clear(), db.measures.clear()]);
              useWorkout.getState().discard();
              await useLibrary.getState().reload();
              toast(t('All data deleted'));
            }}
          />
        </Section>

        <SupportCard />

        <Section title={t('Legal')}>
          {[
            { label: t('Privacy policy'), url: PRIVACY_URL, icon: <Shield size={20} /> },
            { label: t('Terms of use'), url: TERMS_URL, icon: <FileText size={20} /> },
          ].map((l) => (
            <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-card2">
              <span className="text-accent">{l.icon}</span>
              <span className="flex-1">{l.label}</span>
              <ExternalLink size={16} className="text-muted" />
            </a>
          ))}
        </Section>

        <Sheet open={rankSheet} onClose={() => setRankSheet(false)} title={t('Sex, age & bodyweight')}>
          <div className="px-4 pt-2">
            <RankSetup compact onDone={() => setRankSheet(false)} />
            <div className="mt-3 text-center text-xs text-muted">{t('Used only for strength ranks. Bodyweight is saved to Measures.')}</div>
          </div>
        </Sheet>

        <div className="text-center text-xs text-muted">
          <button onClick={tapVersion}>Gym Log · v{__APP_VERSION__}</button>
          <br />
          {t('Exercise data & images: free-exercise-db (public domain)')}
          <br />
          {t('Decoration art: Microsoft Fluent Emoji (MIT licence)')}
          <br />
          <ScreenInfo />
        </div>
      </div>
    </Page>
  );
}
