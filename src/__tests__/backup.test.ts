import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { db, getKv, KV_SETTINGS } from '../db/db';
import { backupJson, importBackup } from '../import/backup';
import { useSettings } from '../state/settings';
import type { Workout } from '../types';

const workout = (id: string): Workout => ({ id, name: 'W', start: 1, end: 2, exercises: [], exerciseIds: [] });

describe('backup restore', () => {
  it('a settings save while the workouts land keeps the restored settings', async () => {
    const backup = JSON.stringify({ app: 'gym-log', version: 1, workouts: [workout('a'), workout('b')], routines: [], settings: { theme: 'pump', onboarded: true, guest: true } });
    // like DecoSync: something saves settings as soon as the restored workouts appear
    const onCreate = () => void setTimeout(() => useSettings.getState().update({ decos: ['tape'] }), 0);
    db.workouts.hook('creating', onCreate);
    const r = await importBackup(backup);
    await new Promise((res) => setTimeout(res, 20));
    db.workouts.hook('creating').unsubscribe(onCreate);
    expect(r.workouts).toBe(2);
    const saved = await getKv<{ theme: string; onboarded: boolean; decos: string[] }>(KV_SETTINGS);
    expect(saved?.theme).toBe('pump');
    expect(saved?.onboarded).toBe(true);
    expect(useSettings.getState().theme).toBe('pump');
  });

  it('round-trips through backupJson', async () => {
    const again = JSON.parse(await backupJson());
    expect(again.app).toBe('gym-log');
    expect(again.workouts.map((w: Workout) => w.id).sort()).toEqual(['a', 'b']);
    await expect(importBackup('{"app":"other"}')).rejects.toThrow();
  });
});
