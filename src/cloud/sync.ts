import { db, getKv, KV_SETTINGS, setKv } from '../db/db';
import { useLibrary } from '../lib/exercises';
import { loadSettings } from '../state/settings';
import type { Folder, Exercise, Measure, Routine, Settings, Workout } from '../types';
import { dedupeLocal, type DedupeResult } from './dedupe';
import { firebase } from './firebase';
import { mergeYc } from '../lib/yearChallenge';

/**
 * Two-way sync between this device (IndexedDB) and Firestore.
 *
 *   users/{uid}                    public profile summary (see social.ts)
 *   users/{uid}/workouts/{id}      { start, data: JSON, updatedAt, deleted? }   readable by friends
 *   users/{uid}/routines/{id}      { name, data: JSON, updatedAt, deleted? }    readable by friends
 *   users/{uid}/private/bundle     { data: JSON(folders, exercises, measures, settings), updatedAt }  owner only
 *
 * Each record is pushed only when its content hash changed; deletions are pushed as tombstones so
 * other devices remove them too. Pulls fetch only what changed since the last sync.
 */

const KV_CLOUD = 'cloudSync';
/** devices' clocks are never perfectly in step, so each pull overlaps the previous one a little */
const CLOCK_SLACK = 10 * 60e3;

interface SyncState {
  uid: string;
  pulledAt: number;
  w: Record<string, string>;
  r: Record<string, string>;
  bundle?: string;
  profile?: string;
}

/** cyrb53 — a fast, well-mixed 53-bit string hash */
export function hash(s: string) {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

interface Bundle {
  folders: Folder[];
  exercises: Exercise[];
  measures: Measure[];
  settings: Partial<Settings> | undefined;
}

async function localBundle(): Promise<Bundle> {
  return {
    folders: await db.folders.toArray(),
    exercises: await db.exercises.toArray(),
    measures: await db.measures.toArray(),
    settings: await getKv<Partial<Settings>>(KV_SETTINGS),
  };
}

async function loadState(uid: string): Promise<SyncState> {
  const s = await getKv<SyncState>(KV_CLOUD);
  return s && s.uid === uid ? s : { uid, pulledAt: 0, w: {}, r: {} };
}

export async function resetSyncState() {
  await db.kv.delete(KV_CLOUD);
}

/*
 * Workouts / routines written on this device since the last push. null = not known (app just
 * started), so the next push checks every record once; after that only the changed ones are
 * serialised and hashed, which keeps a sync from stalling the app with a long, photo-heavy history.
 */
const changed: Record<'w' | 'r', Set<string> | null> = { w: null, r: null };
let tracking = false;

/** Starts recording which records change (call once, before the first sync). */
export function trackChanges() {
  if (tracking) return;
  tracking = true;
  for (const [t, key] of [
    [db.workouts, 'w'],
    [db.routines, 'r'],
  ] as const) {
    const mark = (id: unknown) => void (typeof id === 'string' && changed[key]?.add(id));
    t.hook('creating', (id, obj) => mark(id ?? (obj as { id?: string }).id));
    t.hook('updating', (_m, id) => mark(id));
    t.hook('deleting', (id) => mark(id));
  }
}

/** Lets the browser draw a frame between chunks of a long job. */
const breathe = () => new Promise((r) => setTimeout(r, 0));

export interface SyncResult {
  pulled: number;
  pushed: number;
  deduped: DedupeResult;
}

export async function syncNow(uid: string, profile: Record<string, unknown> | null): Promise<SyncResult> {
  const { db: fdb, fs } = await firebase();
  const st = await loadState(uid);
  const base = `users/${uid}`;
  const started = Date.now();
  let pulled = 0;
  let pushed = 0;

  // ---------- pull: anything another device changed since our last sync ----------
  for (const [name, table, key] of [
    ['workouts', db.workouts, 'w'],
    ['routines', db.routines, 'r'],
  ] as const) {
    const snap = await fs.getDocs(fs.query(fs.collection(fdb, `${base}/${name}`), fs.where('updatedAt', '>', st.pulledAt ? st.pulledAt - CLOCK_SLACK : 0)));
    for (const d of snap.docs) {
      const v = d.data() as { data?: string; deleted?: boolean };
      if (v.deleted) {
        if (!(d.id in st[key])) continue; // already gone here
        await table.delete(d.id);
        delete st[key][d.id];
      } else if (v.data) {
        const h = hash(v.data);
        // same version we last synced → keep the local copy (it may have newer, unpushed edits)
        if (st[key][d.id] === h) continue;
        await (table as typeof db.workouts).put(JSON.parse(v.data));
        st[key][d.id] = h;
      }
      pulled++;
    }
  }
  const bundleSnap = await fs.getDoc(fs.doc(fdb, `${base}/private/bundle`));
  if (bundleSnap.exists()) {
    const v = bundleSnap.data() as { data: string; updatedAt: number };
    if (v.updatedAt > st.pulledAt && hash(v.data) !== st.bundle) {
      const b = JSON.parse(v.data) as Bundle;
      await db.transaction('rw', db.folders, db.exercises, db.measures, db.kv, async () => {
        await db.folders.bulkPut(b.folders ?? []);
        await db.exercises.bulkPut(b.exercises ?? []);
        await db.measures.bulkPut(b.measures ?? []);
        if (b.settings) {
          const local = await getKv<Partial<Settings>>(KV_SETTINGS);
          // push-ups added on two phones: keep the higher count of each day instead of one phone's copy
          const yc = 'yearChallenge' in b.settings ? { yearChallenge: mergeYc(local?.yearChallenge, b.settings.yearChallenge) } : {};
          await setKv(KV_SETTINGS, { ...local, ...b.settings, ...yc });
        }
      });
      await loadSettings();
      await useLibrary.getState().reload();
      pulled++;
    }
  }

  // ---------- merge clean-up: the same workout from two sources must not count twice ----------
  // (only records pulled from another device can bring in a copy)
  const deduped = pulled ? await dedupeLocal() : { workouts: 0, routines: 0, folders: 0, exercises: 0, measures: 0 };

  // ---------- push: new / changed / deleted records ----------
  let batch = fs.writeBatch(fdb);
  let ops = 0;
  const queue = async (path: string, data: Record<string, unknown>) => {
    batch.set(fs.doc(fdb, path), data);
    pushed++;
    if (++ops >= 400) {
      await batch.commit();
      batch = fs.writeBatch(fdb);
      ops = 0;
    }
  };
  const now = Date.now();
  // a first sync for this account (or after a reset) checks everything
  const todo = st.pulledAt ? { w: changed.w, r: changed.r } : { w: null, r: null };
  if (tracking) changed.w = changed.r = new Set();
  try {
  for (const [name, table, key] of [
    ['workouts', db.workouts, 'w'],
    ['routines', db.routines, 'r'],
  ] as const) {
    const only = todo[key];
    const seen = new Set<string>(only ? ((await table.toCollection().primaryKeys()) as string[]) : []);
    const rows: (Workout | Routine)[] = only
      ? ((await (table as typeof db.workouts).bulkGet([...only])) as (Workout | Routine | undefined)[]).filter((r): r is Workout | Routine => !!r)
      : await (table as typeof db.workouts).toArray();
    let i = 0;
    for (const row of rows) {
      if (++i % 20 === 0) await breathe();
      seen.add(row.id);
      const data = JSON.stringify(row);
      const h = hash(data);
      if (st[key][row.id] === h) continue;
      const extra = 'start' in row ? { start: row.start } : { name: row.name };
      await queue(`${base}/${name}/${row.id}`, { ...extra, data, updatedAt: now });
      st[key][row.id] = h;
    }
    for (const id of Object.keys(st[key])) {
      if (seen.has(id)) continue;
      await queue(`${base}/${name}/${id}`, { deleted: true, updatedAt: now });
      delete st[key][id];
    }
  }
  } catch (e) {
    // check everything again next time
    changed.w = changed.r = null;
    throw e;
  }
  const bundle = JSON.stringify(await localBundle());
  if (hash(bundle) !== st.bundle) {
    await queue(`${base}/private/bundle`, { data: bundle, updatedAt: now });
    st.bundle = hash(bundle);
  }
  if (profile) {
    const ph = hash(JSON.stringify(profile));
    if (ph !== st.profile) {
      batch.set(fs.doc(fdb, base), { ...profile, updatedAt: now }, { merge: true });
      ops++;
      pushed++;
      st.profile = ph;
    }
  }
  if (ops) await batch.commit();

  // next time, pull everything written since just before this sync began
  st.pulledAt = Math.max(st.pulledAt, started - 1);
  await setKv(KV_CLOUD, st);
  return { pulled, pushed, deduped };
}
