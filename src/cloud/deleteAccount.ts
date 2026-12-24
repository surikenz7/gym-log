import type { DocumentReference } from 'firebase/firestore';
import { db } from '../db/db';
import { emailOf, friendly, holdSync, KV_ACCOUNT, useAccount } from './account';
import { firebase, type Firebase } from './firebase';
import { resetSyncState } from './sync';

/*
 * Deletes the cloud account and everything it put in Firestore (App Store 5.1.1(v), Google Play and
 * GDPR all require this in the app).
 *
 *   removed:  users/{me} with workouts, routines, private, followers, inbox
 *             posts/{me}/** (likes + comments on my workouts), stories/{me}/**, pushSubs/{me}, quests I'm in
 *             my follow entries, likes and comments on other people's workouts, my chat messages
 *   kept:     the other person's messages in a chat (shown as from a deleted user), notifications I sent
 *             to someone's inbox and my views on their stories (only the owner may delete those)
 *   on phone: workouts and settings stay, so the app keeps working without an account
 */

type Ref = DocumentReference;

/** Firestore batches hold 500 writes; stay under that. */
async function deleteRefs(f: Firebase, refs: Ref[]) {
  for (let i = 0; i < refs.length; i += 400) {
    const b = f.fs.writeBatch(f.db);
    refs.slice(i, i + 400).forEach((r) => b.delete(r));
    await b.commit();
  }
}

async function deleteCollection(f: Firebase, path: string) {
  const snap = await f.fs.getDocs(f.fs.collection(f.db, path));
  await deleteRefs(f, snap.docs.map((d) => d.ref));
  return snap.docs;
}

/** Best effort: one unreachable item (private profile, already gone) mustn't stop the deletion. */
const quietly = (p: Promise<unknown>) => p.catch(() => {});

/** My likes and comments on someone else's workouts. */
async function cleanTheirPosts(f: Firebase, me: string, them: string) {
  const { fs, db: fdb } = f;
  const posts = await fs.getDocs(fs.collection(fdb, 'posts', them, 'w')).catch(() => null);
  for (const p of posts?.docs ?? []) {
    const mine = await fs.getDocs(fs.query(fs.collection(fdb, 'posts', them, 'w', p.id, 'comments'), fs.where('from', '==', me))).catch(() => null);
    const n = mine?.size ?? 0;
    if (n) await quietly(deleteRefs(f, mine!.docs.map((d) => d.ref)));
    const liked = !!(p.data().likes as Record<string, unknown> | undefined)?.[me];
    if (liked || n)
      await quietly(fs.setDoc(p.ref, { ...(liked ? { likes: { [me]: fs.deleteField() } } : {}), ...(n ? { comments: fs.increment(-n) } : {}) }, { merge: true }));
  }
}

/**
 * Asks for the password again (Firebase only deletes a login that was confirmed recently), then
 * removes everything. Throws a readable message on failure; nothing is deleted if the password is wrong.
 */
export async function deleteAccount(password: string) {
  const { uid: me, nick } = useAccount.getState();
  if (!me || !nick) throw new Error('Not logged in');
  if (!navigator.onLine) throw new Error('No internet connection');
  const f = await firebase();
  const { auth, authApi, fs, db: fdb } = f;
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) throw new Error('Log in again first');
  try {
    await authApi.reauthenticateWithCredential(user, authApi.EmailAuthProvider.credential(emailOf(nick), password));
  } catch (e) {
    throw new Error(friendly(e));
  }

  await holdSync(true);
  try {
    // people I'm connected to: where my follows, likes and comments can be
    const profile = (await fs.getDoc(fs.doc(fdb, 'users', me))).data() ?? {};
    const following = (profile.following as string[] | undefined) ?? [];
    const followers = await deleteCollection(f, `users/${me}/followers`);
    const chats = await fs.getDocs(fs.query(fs.collection(fdb, 'chats'), fs.where('members', 'array-contains', me)));
    const people = new Set([...following, ...followers.map((d) => d.id), ...chats.docs.flatMap((c) => c.data().members as string[])]);
    people.delete(me);

    for (const them of following) await quietly(fs.deleteDoc(fs.doc(fdb, 'users', them, 'followers', me)));
    for (const them of people) await cleanTheirPosts(f, me, them);

    // chats: my messages go, the chat stays for the other person with my name blanked
    for (const c of chats.docs) {
      const mine = await fs.getDocs(fs.query(fs.collection(fdb, 'chats', c.id, 'messages'), fs.where('from', '==', me)));
      await deleteRefs(f, mine.docs.map((d) => d.ref));
      const lastMine = (c.data().last as { from?: string } | undefined)?.from === me;
      await quietly(fs.updateDoc(c.ref, { [`nicks.${me}`]: 'deleted', [`avatars.${me}`]: null, ...(lastMine ? { last: fs.deleteField() } : {}) }));
    }

    const quests = await fs.getDocs(fs.query(fs.collection(fdb, 'quests'), fs.where('members', 'array-contains', me)));
    await deleteRefs(f, quests.docs.map((d) => d.ref));

    // my workouts' likes and comments (the post documents need the `allow delete` rule in CLOUD_SETUP.md)
    const posts = await fs.getDocs(fs.collection(fdb, 'posts', me, 'w'));
    for (const p of posts.docs) {
      await deleteCollection(f, `posts/${me}/w/${p.id}/comments`);
      await quietly(fs.deleteDoc(p.ref));
    }

    // stories and who saw them
    const items = await fs.getDocs(fs.collection(fdb, 'stories', me, 'items'));
    for (const it of items.docs) {
      await deleteCollection(f, `stories/${me}/items/${it.id}/views`);
      await fs.deleteDoc(it.ref);
    }
    await fs.deleteDoc(fs.doc(fdb, 'stories', me));

    for (const sub of ['workouts', 'routines', 'private', 'inbox']) await deleteCollection(f, `users/${me}/${sub}`);
    await fs.deleteDoc(fs.doc(fdb, 'pushSubs', me));
    await fs.deleteDoc(fs.doc(fdb, 'users', me));

    // last: the login itself (frees the nickname)
    await authApi.deleteUser(user);
  } catch (e) {
    throw new Error(`Couldn’t finish deleting: ${friendly(e)}. Try again; the parts already deleted stay deleted.`);
  } finally {
    await holdSync(false);
  }

  await quietly(navigator.serviceWorker?.getRegistration().then((r) => r?.pushManager.getSubscription()).then((s) => s?.unsubscribe()) ?? Promise.resolve());
  await db.kv.delete(KV_ACCOUNT);
  await resetSyncState();
  useAccount.setState({ status: 'signedOut', uid: null, nick: null, lastSync: null, following: [], error: null });
}
