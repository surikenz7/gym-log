import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { db, getKv, setKv } from '../db/db';
import { t } from '../i18n';
import { backupJson, importBackup } from '../import/backup';
import { confirmDialog, toast } from '../state/dialog';
import { useSettings } from '../state/settings';
import { useWorkout } from '../state/workout';

/*
 * Store app only. Backups as real files:
 *  - "Export backup" writes the file and opens the system share sheet (Google Drive, Files, mail…)
 *  - an automatic backup after every workout (and daily at start) in Documents/Gym Log on the phone.
 *    On Android that folder survives uninstalling the app; restore with "Restore from backup".
 */

const FOLDER = 'Gym Log';
interface Names {
  latest: string;
  previous: string;
  temp: string;
}
const names = (tag = ''): Names => ({
  latest: `${FOLDER}/gym-log-auto-backup${tag}.json`,
  previous: `${FOLDER}/gym-log-auto-backup${tag}-previous.json`,
  temp: `${FOLDER}/gym-log-auto-backup${tag}-new.json`,
});
/**
 * Android 11+: after a reinstall the app may no longer touch the files its earlier install wrote
 * (they stay there, and can be opened through the file picker), so this install uses its own names.
 */
function installTag() {
  try {
    let tag = localStorage.getItem('gymlog-backup-tag');
    if (!tag) localStorage.setItem('gymlog-backup-tag', (tag = Math.random().toString(36).slice(2, 6)));
    return `-${tag}`;
  } catch {
    return `-${Date.now().toString(36)}`;
  }
}
const KV_AUTO = 'autoBackup';
const CHUNK = 1 << 20;

export interface AutoBackupInfo {
  at: number;
  bytes: number;
  /** where it is, for the Settings screen */
  where: string;
}

/** Writes in 1 MB pieces: a history with photos can be tens of MB, too much for one bridge call. */
async function write(path: string, text: string, directory: Directory) {
  await Filesystem.writeFile({ path, data: text.slice(0, CHUNK), directory, encoding: Encoding.UTF8, recursive: true });
  for (let i = CHUNK; i < text.length; i += CHUNK) await Filesystem.appendFile({ path, data: text.slice(i, i + CHUNK), directory, encoding: Encoding.UTF8 });
}

const quiet = (p: Promise<unknown>) => p.catch(() => {});

export async function shareBackup(name: string, json: string) {
  await write(name, json, Directory.Cache);
  const { uri } = await Filesystem.getUri({ path: name, directory: Directory.Cache });
  try {
    await Share.share({ title: name, files: [uri] });
  } catch (e) {
    // closing the share sheet isn't an error
    if (!/cancel/i.test(String((e as Error)?.message ?? e))) throw e;
  }
}

const sizeOf = (path: string, directory: Directory) =>
  Filesystem.stat({ path, directory })
    .then((s) => s.size)
    .catch(() => 0);

/**
 * New file first, then swap: a crash halfway never destroys the last good backup. And a backup
 * that is much smaller than the last one (history lost or wiped?) never pushes the bigger one out:
 * that one is kept under its own dated name.
 */
async function rotate(json: string, directory: Directory, n: Names) {
  await write(n.temp, json, directory);
  const latest = await sizeOf(n.latest, directory);
  if (latest && json.length < latest * 0.6) {
    const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
    await quiet(Filesystem.rename({ from: n.latest, to: `${FOLDER}/gym-log-backup-kept-${stamp}.json`, directory, toDirectory: directory }));
  } else {
    await quiet(Filesystem.deleteFile({ path: n.previous, directory }));
    await quiet(Filesystem.rename({ from: n.latest, to: n.previous, directory, toDirectory: directory }));
  }
  await Filesystem.rename({ from: n.temp, to: n.latest, directory, toDirectory: directory });
}

/** Nothing worth saving yet (fresh install, or the history was lost): never overwrite a backup with that. */
const isEmpty = () => Promise.all([db.workouts.count(), db.routines.count()]).then(([w, r]) => w === 0 && r === 0);

let running: Promise<AutoBackupInfo | null> | null = null;

/** Saves the automatic backup now. Returns null if it couldn't be written. */
export function autoBackupNow(): Promise<AutoBackupInfo | null> {
  running ??= (async () => {
    try {
      if (await isEmpty()) return null;
      const json = await backupJson();
      let where = `Documents/${FOLDER}`;
      // Android 9 and older ask for storage access
      await quiet(Filesystem.requestPermissions());
      try {
        await rotate(json, Directory.Documents, names());
      } catch {
        try {
          // files left by an earlier install of the app: write this install's own
          await rotate(json, Directory.Documents, names(installTag()));
        } catch {
          // public folder not writable at all: keep it inside the app
          await rotate(json, Directory.Data, names());
          where = 'app storage';
        }
      }
      const info = { at: Date.now(), bytes: json.length, where };
      await setKv(KV_AUTO, info);
      return info;
    } catch (e) {
      console.error('auto backup failed', e);
      return null;
    } finally {
      running = null;
    }
  })();
  return running;
}

export const lastAutoBackup = () => getKv<AutoBackupInfo>(KV_AUTO);

interface Found {
  text: string;
  workouts: number;
  at: string;
}

/**
 * The backup on this phone with the most workouts in it. `locked`: there are backups this install
 * isn't allowed to read (written before a reinstall); the file picker can still open them.
 */
async function bestBackup(): Promise<{ best: Found | null; locked: boolean }> {
  let best: Found | null = null;
  let locked = false;
  const tryRead = async (path: string, directory: Directory) => {
    try {
      const { data } = await Filesystem.readFile({ path, directory, encoding: Encoding.UTF8 });
      const text = String(data);
      const d = JSON.parse(text);
      const workouts = d?.app === 'gym-log' ? (d.workouts?.length ?? 0) : 0;
      if (workouts > (best?.workouts ?? 0)) best = { text, workouts, at: d.exportedAt };
    } catch (e) {
      if (/EACCES|denied/i.test(String((e as Error)?.message ?? e))) locked = true;
    }
  };
  const listed = await Filesystem.readdir({ path: FOLDER, directory: Directory.Documents })
    .then((r) => r.files.map((f) => `${FOLDER}/${f.name}`).filter((p) => p.endsWith('.json')))
    .catch(() => [] as string[]);
  const n = names();
  for (const path of new Set([n.latest, n.previous, ...listed])) await tryRead(path, Directory.Documents);
  for (const path of [n.latest, n.previous]) await tryRead(path, Directory.Data);
  return { best, locked };
}

function pickFile(): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.onchange = () => {
      const f = input.files?.[0];
      resolve(f ? f.text() : null);
    };
    input.click();
  });
}

async function restoreFrom(text: string) {
  const r = await importBackup(text);
  toast(t('Workouts restored: {n}', { n: r.workouts }));
  // start over with the restored data (closes the welcome screen, reloads every screen)
  setTimeout(() => location.reload(), 1200);
}

/**
 * The app's database can get lost (Android can wipe a web storage that was damaged when the app was
 * killed mid-write), or the app was reinstalled. If the history is empty but there's a backup on the
 * phone, offer it back.
 */
async function offerRestore() {
  if (!(await isEmpty())) return;
  const { best, locked } = await bestBackup();
  const found = best as Found | null;
  if (found) {
    const date = new Date(found.at).toLocaleString(undefined, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
    const ok = await confirmDialog(
      t('Restore your history?'),
      t('Gym Log found a backup on this phone from {date}. Workouts in it: {n}.', { date, n: found.workouts }),
      t('Restore'),
    );
    if (ok) await restoreFrom(found.text);
    return;
  }
  if (!locked) return;
  const ok = await confirmDialog(
    t('Restore your history?'),
    t('There are Gym Log backups in Documents/Gym Log on this phone. Pick the newest one (gym-log-auto-backup.json) to bring your workouts back.'),
    t('Choose file'),
  );
  if (!ok) return;
  const text = await pickFile();
  if (!text) return;
  try {
    await restoreFrom(text);
  } catch (e) {
    toast(String((e as Error)?.message ?? e));
  }
}

/** After every finished workout, and once a day when the app starts. */
export function initAutoBackup() {
  const on = () => useSettings.getState().autoBackup !== false;
  void offerRestore()
    .catch((e) => console.error('restore check failed', e))
    .then(() => lastAutoBackup())
    .then((last) => {
      if (on() && (!last || Date.now() - last.at > 20 * 3600e3)) setTimeout(() => void autoBackupNow(), 8000);
    });
  useWorkout.subscribe((st, prev) => {
    // a workout just ended (saved): wait until the summary animation is over
    if (prev.active && !st.active && on()) setTimeout(() => void autoBackupNow(), 12000);
  });
}
