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

## Icons

`node scripts/android-icons.mjs` redraws the Android launcher icons and splash images.

## Notes

- App id: `io.github.surikenz7.gymlog`. This can't be changed after the first store release.
- Avast's HTTPS scanning breaks Java downloads from the command line. Android Studio itself is fine.
