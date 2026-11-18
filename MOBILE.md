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
