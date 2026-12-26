# Gym Log store apps (Capacitor)

The website (GitHub Pages) and the store apps are built from the same code.

| | Website | Android / iOS app |
|---|---|---|
| Build | `npm run build` → `dist/` | `npm run build:app` → `dist-app/` |
| Paths | `/gym-log/` | relative (`./`) |
| Updates | service worker, instantly on push | through the store |
| Flag | `__NATIVE__ = false` | `__NATIVE__ = true` |

App-only code checks `IS_NATIVE` from `src/lib/platform.ts` or lives in `src/native/`. On the
website that code is removed at build time, so the website can't be affected by it.

## Android: run the app on the emulator

1. `npm run android`: builds the app bundle and copies it into `android/`.
2. Open the `android` folder in Android Studio (File → Open → `gym-log/android`).
3. Wait for "Gradle sync" to finish (bottom status bar).
4. Pick the phone (e.g. "Medium Phone") in the device list at the top, press the green ▶ Run button.

After changing app code: run `npm run android` again, then ▶ Run.

## What the app adds over the website

- **Lock-screen workout:** a notification with a live clock. It counts up during the workout and down during rest; Android 16 can promote it to a Live Update. When the rest ends with the app in the background, an alarm posts "Rest complete".
  - Native code: `android/app/src/main/java/io/github/surikenz7/gymlog/`
  - App side: `src/native/live.ts`
  - Needs "Alarms & reminders" (Android 12+) to be on time. The first workout asks for it once; there's also a row in Settings.
- **Real vibration:** `@capacitor/haptics`, via `src/lib/haptics.ts`.
- **Backups:** `src/native/backup.ts`.
  - "Export backup" opens the system share sheet.
  - An automatic backup is saved after every workout (and daily) to `Documents/Gym Log`. Empty or much smaller backups never replace a good one.
  - If the app starts with an empty history and finds a backup, it offers to restore it. After a reinstall, Android only lets the app open the old files through the file picker, and the app asks for that.
- **Exercise images offline:** `src/lib/imgCache.ts` copies every image shown into Cache Storage.

## Icons

`node scripts/android-icons.mjs` redraws the Android launcher icons and splash images.

## Notes

- App id: `io.github.surikenz7.gymlog`. This can't be changed after the first store release.
- Avast's HTTPS scanning breaks Java downloads from the command line. Android Studio itself is fine.

## Tips (in-app purchases)

The store apps can't link to Stripe for tips: they must use the stores' own purchases (their payment sheets already offer cards, Google Pay / Apple Pay, PayPal…). Until this is set up, the Support row is hidden in the app.

1. **Google Play Console** → Monetize → set up a **payments profile**. Then Products → **In-app products** → create four products with exactly these ids: `tip_1`, `tip_3`, `tip_5`, `tip_10` (€1, €3, €5, €10), and activate them.
2. Install the purchase plugin and sync:
   `npm install cordova-plugin-purchase && npx cap sync android`
   (`src/native/tips.ts` already talks to it; it marks every tip as consumable, so people can tip more than once.)
3. Upload a build to the **internal testing** track and add yourself as a license tester. Purchases from testers aren't charged.
4. **iPhone, later**: App Store Connect → sign the *Paid Apps* agreement → create the same four ids as **consumable** in-app purchases.
