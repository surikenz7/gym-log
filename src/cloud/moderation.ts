import { firebase } from './firebase';

/*
 * Blocking and reporting (App Store guideline 1.2, Google Play UGC policy).
 *
 *   users/{me}/private/blocks   { uids: [...] }   only I can read it, so nobody learns who blocked them.
 *                                                  The security rules read it too: someone I blocked can't
 *                                                  see my workouts or stories, follow me, message me, comment,
 *                                                  or send me notifications (see CLOUD_SETUP.md).
 *   reports/{id}                { from, target, kind, path, text, reason, at }   write-only; reviewed in the
 *                                                  Firebase console (Firestore → reports).
 */

export type ReportKind = 'user' | 'chat' | 'comment' | 'story' | 'workout';
export const REPORT_REASONS = ['Spam or scam', 'Harassment or hate', 'Nudity or sexual content', 'Violence or threats', 'Self-harm', 'Pretending to be someone else', 'Something else'] as const;

export function watchBlocks(me: string, cb: (uids: string[]) => void) {
  let stop = () => {};
  let dead = false;
  void firebase().then(({ db, fs }) => {
    if (dead) return;
    stop = fs.onSnapshot(
      fs.doc(db, 'users', me, 'private', 'blocks'),
      (d) => cb((d.data()?.uids as string[] | undefined) ?? []),
      () => {},
    );
  });
  return () => {
    dead = true;
    stop();
  };
}

/** Blocks someone and cuts every link: follows both ways and pending requests. */
export async function blockUser(me: string, them: string) {
  const { db, fs } = await firebase();
  await fs.setDoc(fs.doc(db, 'users', me, 'private', 'blocks'), { uids: fs.arrayUnion(them) }, { merge: true });
  await Promise.all([
    fs.deleteDoc(fs.doc(db, 'users', them, 'followers', me)).catch(() => {}),
    fs.deleteDoc(fs.doc(db, 'users', me, 'followers', them)).catch(() => {}),
    fs.setDoc(fs.doc(db, 'users', me), { following: fs.arrayRemove(them) }, { merge: true }),
  ]);
}

export async function unblockUser(me: string, them: string) {
  const { db, fs } = await firebase();
  await fs.setDoc(fs.doc(db, 'users', me, 'private', 'blocks'), { uids: fs.arrayRemove(them) }, { merge: true });
}

export async function report(r: { from: string; target: string; kind: ReportKind; reason: string; path?: string; text?: string }) {
  const { db, fs } = await firebase();
  await fs.addDoc(fs.collection(db, 'reports'), {
    from: r.from,
    target: r.target,
    kind: r.kind,
    reason: r.reason,
    path: r.path ?? null,
    text: (r.text ?? '').slice(0, 1000),
    at: Date.now(),
  });
}
