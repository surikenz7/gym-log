# Cloud accounts (Firebase) — one-time setup

Accounts, cloud backup and friends use a free Firebase project (Spark plan, no card needed).

## 1. Create the project
1. Go to https://console.firebase.google.com and sign in with a Google account.
2. **Create a project** → name it `gym-log` → you can switch Google Analytics **off** → Create.

## 2. Turn on nickname + password login
1. Left menu **Build → Authentication → Get started**.
2. **Sign-in method → Email/Password → Enable** (only the first switch) → Save.
   The app turns a nickname into a login like `nick@users.gym-log.app`; no real email is used.

## 3. Create the database
1. **Build → Firestore Database → Create database**.
2. Pick a location close to you (e.g. `eur3 (europe-west)`), start in **production mode**.
3. Open the **Rules** tab, replace everything with the rules below, **Publish**.

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function signedIn() { return request.auth != null; }
    function me() { return request.auth.uid; }
    function isPrivate(uid) {
      return get(/databases/$(database)/documents/users/$(uid)).data.get('private', false) == true;
    }
    function approved(uid) {
      let f = /databases/$(database)/documents/users/$(uid)/followers/$(request.auth.uid);
      return exists(f) && get(f).data.status == 'accepted';
    }
    // users/{uid}/private/blocks = { uids: [...] }: people uid blocked (only uid can read the list)
    function blockedBy(uid) {
      let b = /databases/$(database)/documents/users/$(uid)/private/blocks;
      return exists(b) && me() in get(b).data.get('uids', []);
    }
    function canSee(uid) { return signedIn() && (me() == uid || (!blockedBy(uid) && (!isPrivate(uid) || approved(uid)))); }

    match /users/{uid} {
      // public profile card (name, picture, level, rank) — like Instagram, visible even if private
      allow read: if signedIn();
      allow write: if signedIn() && me() == uid;

      // workouts and routines: public profiles → everyone signed in, private → approved followers
      match /workouts/{id} {
        allow read: if canSee(uid);
        allow write: if signedIn() && me() == uid;
      }
      match /routines/{id} {
        allow read: if canSee(uid);
        allow write: if signedIn() && me() == uid;
      }
      // measurements, settings, custom exercises: only you
      match /private/{id} {
        allow read, write: if signedIn() && me() == uid;
      }
      // followers / follow requests
      match /followers/{fid} {
        allow read: if signedIn();
        allow create: if signedIn() && me() == fid && !blockedBy(uid) && (request.resource.data.status == 'pending' || !isPrivate(uid));
        allow update: if signedIn() && me() == uid;
        allow delete: if signedIn() && (me() == uid || me() == fid);
      }
      // activity: tags, new followers, accepted requests
      match /inbox/{id} {
        allow read, update, delete: if signedIn() && me() == uid;
        allow create: if signedIn() && request.resource.data.from == me() && !blockedBy(uid);
      }
    }

    // direct messages and snaps between two people
    match /chats/{cid} {
      allow read: if signedIn() && (resource == null || me() in resource.data.members);
      allow create: if signedIn() && me() in request.resource.data.members && request.resource.data.members.size() == 2
        && !blockedBy(request.resource.data.members[0]) && !blockedBy(request.resource.data.members[1]);
      allow update: if signedIn() && me() in resource.data.members;
      match /messages/{mid} {
        allow read, update, delete: if signedIn() && me() in get(/databases/$(database)/documents/chats/$(cid)).data.members;
        allow create: if signedIn() && request.resource.data.from == me()
          && me() in get(/databases/$(database)/documents/chats/$(cid)).data.members
          && !blockedBy(get(/databases/$(database)/documents/chats/$(cid)).data.members[0])
          && !blockedBy(get(/databases/$(database)/documents/chats/$(cid)).data.members[1]);
      }
    }

    // likes and comments on a workout: anyone who may see the owner's workouts
    match /posts/{owner}/w/{wid} {
      allow read: if canSee(owner);
      // you can only add / remove your own like; the comment counter may move by one
      allow create: if canSee(owner) && request.resource.data.get('likes', {}).keys().hasOnly([me()]);
      allow update: if canSee(owner)
        && request.resource.data.get('likes', {}).diff(resource.data.get('likes', {})).affectedKeys().hasOnly([me()]);
      // the owner removes the whole thing when deleting the account
      allow delete: if signedIn() && me() == owner;
      match /comments/{cid} {
        allow read: if canSee(owner);
        allow create: if canSee(owner) && request.resource.data.from == me()
          && request.resource.data.text is string && request.resource.data.text.size() <= 500;
        allow delete: if signedIn() && (me() == owner || resource.data.from == me());
      }
    }

    // weekly Friends Quests between two people
    match /quests/{qid} {
      allow read: if signedIn() && (resource == null || me() in resource.data.members);
      allow create: if signedIn() && me() in request.resource.data.members && request.resource.data.members.size() == 2
        && !blockedBy(request.resource.data.members[0]) && !blockedBy(request.resource.data.members[1]);
      allow update, delete: if signedIn() && me() in resource.data.members;
    }

    // stories and notes (24 h): whoever may see your workouts; "seen by" only for the owner
    match /stories/{owner} {
      allow read: if canSee(owner);
      allow write: if signedIn() && me() == owner;
      match /items/{sid} {
        allow read: if canSee(owner);
        allow write: if signedIn() && me() == owner;
        match /views/{vid} {
          allow read: if signedIn() && (me() == owner || me() == vid);
          allow create, update: if signedIn() && me() == vid && canSee(owner);
          allow delete: if signedIn() && me() == owner;
        }
      }
    }

    // reports of users / content: anyone signed in can file one, nobody can read them in the app
    // (review them in the Firebase console → Firestore → reports)
    match /reports/{id} {
      allow create: if signedIn() && request.resource.data.from == me()
        && request.resource.data.reason is string && request.resource.data.reason.size() <= 100
        && request.resource.data.text is string && request.resource.data.text.size() <= 1000;
    }

    // where to deliver message notifications (only the push relay can actually send to them)
    match /pushSubs/{uid} {
      allow read: if signedIn();
      allow write: if signedIn() && me() == uid;
    }
  }
}
```

## 4. Register the web app and copy its settings
1. Project overview (⚙️ next to it) → **Project settings** → **Your apps** → the **`</>`** (Web) icon.
2. Nickname `gym-log`, don't tick Hosting → **Register app**.
3. You'll see `const firebaseConfig = { apiKey: "...", authDomain: "...", ... }`.
   Copy those values into `src/cloud/config.ts` (or send them to whoever maintains the app).
   They identify the project and are safe to publish; the rules above protect the data.

## 5. Allow the site
**Authentication → Settings → Authorized domains → Add domain** → `surikenz7.github.io`.

Push the change; after the update the app shows **Settings → Account → Create account**.

Free plan limits (plenty for a group of friends): 50,000 document reads and 20,000 writes per day, 1 GB stored.

## 6. Message notifications when the app is closed (optional)
Firebase can't send push notifications on the free plan, so a tiny free **Cloudflare Worker** does it
(`push-worker/`, 100,000 requests a day for free). It reads the chat with the sender's own login, so it
can only notify the other member of a chat the sender is in.

1. Create a free account at https://dash.cloudflare.com/sign-up.
2. In a terminal in this folder: `npx wrangler login` (opens the browser, click **Allow**).
3. Deploy and set the private key (kept only in `push-worker/.vapid-private.json`, never committed):
   ```
   cd push-worker
   npx wrangler deploy
   npx wrangler secret put VAPID_PRIVATE < .vapid-private.json
   ```
4. Put the printed `https://gym-log-push.<you>.workers.dev` address into `PUSH_URL` in `src/cloud/config.ts`.
5. On the iPhone (app added to the Home Screen, iOS 16.4+): **Settings → Notifications → Message notifications**.

## 7. Reports (needed for the App Store and Google Play)
People can report a user, chat, comment, story or workout (⋯ button) and block users. The stores expect you to
act on reports **within 24 hours**.

1. Firebase console → **Firestore Database → Data → `reports`**. Each report has `from` (who reported), `target`
   (who was reported), `kind`, `reason`, `path` (where the content is) and `text` (a copy of it).
2. To remove content: open the `path`, delete the document.
3. To ban someone: **Authentication → Users** → find the `target` uid → ⋮ → **Disable account**. Then delete their
   `users/{uid}` document so their profile disappears.
4. Delete the report when it's handled.

Tip: open the console once a day, or bookmark the `reports` collection on your phone.

## 8. Legal pages
`public/legal/` holds the privacy policy, terms and account-deletion page, published with the website at
`https://surikenz7.github.io/gym-log/legal/privacy.html` (and `terms.html`, `delete-account.html`).
Replace `[YOUR NAME]` and `[CONTACT EMAIL]` in all three before submitting to the stores. These URLs are what you
enter in App Store Connect (Privacy Policy URL) and Play Console (Privacy policy, Delete account URL).


## 9. Tips (optional): "Support the app"

Tipping is optional and gives a thank-you decoration: any tip → **Supporter**, €5+ → **Golden Supporter**, €10 → **Legend Supporter**. Until the steps below are done, the Support row simply stays hidden.

**Website: Stripe** (Apple Pay, Google Pay, cards, Link and local methods)
1. Create a Stripe account at stripe.com (an individual / sole trader account is fine) and finish the verification.
2. Products → create four one-time prices: **€1 Coffee**, **€3 Protein shake**, **€5 Gym day**, **€10 Legend**.
3. For each one: Payment Links → New → choose the price → *After payment* → **Don't show confirmation page, redirect to your website**:
   `https://surikenz7.github.io/gym-log/?tip={CHECKOUT_SESSION_ID}`
   (type `{CHECKOUT_SESSION_ID}` exactly like that; Stripe fills it in).
4. Paste the four link URLs (`https://buy.stripe.com/…`) into `STRIPE_LINKS` in `src/lib/tips.ts`. They're public, that's fine.
5. Developers → API keys → **Create restricted key** → give it only *Checkout Sessions: Read*. Then in `push-worker/`:
   `npx wrangler secret put STRIPE_KEY` (paste the `rk_live_…` key) and `npx wrangler deploy`.
   Never put this key in the app or in git.
6. Try it first in Stripe **test mode** (test links + an `rk_test_…` key, card 4242 4242 4242 4242), then switch to live.

**Store apps**: Apple and Google don't allow outside payment links for tips, so the app uses their in-app purchases instead (see MOBILE.md → Tips). The Stripe links are never shown in the store apps.

**Taxes**: tips are income. In Czechia, check with an accountant whether you need a trade licence (živnostenský list) and how to declare it. This is a heads-up, not tax advice.
