import { setDefaultOptions, type Locale } from 'date-fns';
import { enGB } from 'date-fns/locale/en-GB';

/**
 * Tiny i18n: the English text is the key. `t('Start training')` returns the translation for the
 * chosen language, or the English text when there isn't one. Changing the language remounts the
 * app (see main.tsx), so plain function calls are enough — no hooks needed.
 *
 * Only the language in use is downloaded: `loadLang()` fetches its texts and date format, and must
 * finish before `setLang()` switches to it (main.tsx awaits it before the first render).
 */

export const LANGS = [
  { id: 'en', name: 'English', flag: '🇬🇧' },
  { id: 'cs', name: 'Čeština', flag: '🇨🇿' },
  { id: 'sk', name: 'Slovenčina', flag: '🇸🇰' },
  { id: 'pl', name: 'Polski', flag: '🇵🇱' },
  { id: 'de', name: 'Deutsch', flag: '🇩🇪' },
  { id: 'es', name: 'Español', flag: '🇪🇸' },
  { id: 'fr', name: 'Français', flag: '🇫🇷' },
  { id: 'it', name: 'Italiano', flag: '🇮🇹' },
  { id: 'pt', name: 'Português', flag: '🇵🇹' },
  { id: 'uk', name: 'Українська', flag: '🇺🇦' },
] as const;

export type LangId = (typeof LANGS)[number]['id'];
type Pack = { dict: Record<string, string>; locale: Locale };
const LOADERS: Record<Exclude<LangId, 'en'>, () => Promise<[{ default: Record<string, string> }, Locale]>> = {
  cs: () => Promise.all([import('virtual:lang/cs'), import('date-fns/locale/cs').then((m) => m.cs)]),
  sk: () => Promise.all([import('virtual:lang/sk'), import('date-fns/locale/sk').then((m) => m.sk)]),
  pl: () => Promise.all([import('virtual:lang/pl'), import('date-fns/locale/pl').then((m) => m.pl)]),
  de: () => Promise.all([import('virtual:lang/de'), import('date-fns/locale/de').then((m) => m.de)]),
  es: () => Promise.all([import('virtual:lang/es'), import('date-fns/locale/es').then((m) => m.es)]),
  fr: () => Promise.all([import('virtual:lang/fr'), import('date-fns/locale/fr').then((m) => m.fr)]),
  it: () => Promise.all([import('virtual:lang/it'), import('date-fns/locale/it').then((m) => m.it)]),
  pt: () => Promise.all([import('virtual:lang/pt'), import('date-fns/locale/pt').then((m) => m.pt)]),
  uk: () => Promise.all([import('virtual:lang/uk'), import('date-fns/locale/uk').then((m) => m.uk)]),
};
const packs = new Map<LangId, Pack>([['en', { dict: {}, locale: enGB }]]);

let current: LangId = 'en';
let dict: Record<string, string> = {};

export function detectLang(): LangId {
  const nav = (typeof navigator !== 'undefined' ? navigator.language : 'en').slice(0, 2).toLowerCase();
  return (LANGS.some((l) => l.id === nav) ? nav : 'en') as LangId;
}

const LAST_KEY = 'gym-log:lang';
/** The language the app was last shown in, readable before the settings database opens. */
export function lastLang(): LangId | 'auto' {
  try {
    const v = localStorage.getItem(LAST_KEY);
    return LANGS.some((l) => l.id === v) ? (v as LangId) : 'auto';
  } catch {
    return 'auto';
  }
}

const resolveLang = (id: LangId | 'auto' | undefined): LangId => (!id || id === 'auto' ? detectLang() : id);

/** Downloads a language's texts and date format (once). Offline without a cache it stays English. */
export async function loadLang(id: LangId | 'auto' | undefined): Promise<void> {
  const l = resolveLang(id);
  if (packs.has(l)) return;
  try {
    const [texts, locale] = await LOADERS[l as Exclude<LangId, 'en'>]();
    packs.set(l, { dict: texts.default, locale });
  } catch (e) {
    console.warn('language failed to load', l, e);
  }
}

/** Switches to a language loaded with loadLang() (English until it is). */
export function setLang(id: LangId | 'auto' | undefined) {
  current = resolveLang(id);
  const pack = packs.get(current) ?? packs.get('en')!;
  dict = pack.dict;
  setDefaultOptions({ locale: pack.locale, weekStartsOn: 1 });
  try {
    if (packs.has(current)) localStorage.setItem(LAST_KEY, current);
  } catch {
    /* storage blocked */
  }
  if (typeof document !== 'undefined') document.documentElement.lang = current;
}

export const lang = () => current;

export function t(key: string, vars?: Record<string, string | number>): string {
  let s = key;
  const v = dict[key];
  if (v) s = v;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

setLang('auto');
