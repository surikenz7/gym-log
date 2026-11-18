import { db, getKv, KV_SETTINGS, setKv } from '../db/db';
import { useLibrary } from '../lib/exercises';
import { IS_NATIVE } from '../lib/platform';
import { loadSettings, useSettings } from '../state/settings';
import { DEFAULT_SETTINGS } from '../types';

/** Everything that makes up the user's history, as one JSON text (photos included). */
export async function backupJson() {
  return JSON.stringify({
    app: 'gym-log',
    version: 1,
    exportedAt: new Date().toISOString(),
    workouts: await db.workouts.toArray(),
    routines: await db.routines.toArray(),
    folders: await db.folders.toArray(),
    exercises: await db.exercises.toArray(),
    measures: await db.measures.toArray(),
    settings: await getKv(KV_SETTINGS),
  });
}

export async function exportBackup() {
  const name = `gym-log-backup-${new Date().toISOString().slice(0, 10)}.json`;
  const json = await backupJson();
  // store app: file → system share sheet (Google Drive, Files, e-mail…)
  if (IS_NATIVE) return (await import('../native/backup')).shareBackup(name, json);
  const file = new File([json], name, { type: 'application/json' });
  // iOS: the share sheet lets you "Save to Files" / Google Drive etc.
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name });
      return;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

/** Merges a backup into the current data (same ids are overwritten). Returns counts. */
export async function importBackup(text: string) {
  const d = JSON.parse(text);
  if (d?.app !== 'gym-log') throw new Error('Not a Gym Log backup file.');
  // The restored settings go into the app's memory BEFORE the workouts land: the new workouts wake up
  // screens that save settings (decorations, ranks), and they must save the restored ones, not the
  // old ones over them.
  if (d.settings) useSettings.setState({ ...DEFAULT_SETTINGS, ...d.settings });
  try {
    await db.transaction('rw', [db.workouts, db.routines, db.folders, db.exercises, db.measures, db.kv], async () => {
      await db.measures.bulkPut(d.measures ?? []);
      await db.workouts.bulkPut(d.workouts ?? []);
      await db.routines.bulkPut(d.routines ?? []);
      await db.folders.bulkPut(d.folders ?? []);
      await db.exercises.bulkPut(d.exercises ?? []);
      if (d.settings) await setKv(KV_SETTINGS, d.settings);
    });
  } finally {
    // failed: back to what is saved; worked: the same as what's in memory now
    await loadSettings();
  }
  await useLibrary.getState().reload();
  return { workouts: d.workouts?.length ?? 0, routines: d.routines?.length ?? 0 };
}
