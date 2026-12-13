# Timberline

A budget and savings tracker for Android where spending restraint grows back a burned alpine valley. Days under your daily line plant trees, savings plant more, and wildlife returns as your habits improve. Overspending brings haze, and the animals keep their distance until the week recovers.

A ranger in the fire lookout, the Lookout, answers questions about your money over the radio. The Lookout is a small intent model (about 200 KB) with a reply engine that reads your own ledger. It ships inside the app and runs on the phone.

The app works fully offline. The Android build has no INTERNET permission, so nothing can leave the device unless you export a backup yourself.

## What's in the app

- A pannable valley map with four zones (meadow, lookout ridge, lake, summit), parallax layers and a sky that follows the clock.
- Twelve species, each with its own rule for moving in. Up to three times a day one runs across the map and hides; follow its tracks to log a sighting.
- The Lookout radio: ask in plain English or Hinglish ("kitna kharcha hua aaj"), log entries by typing "240 coffee", or paste a bank SMS.
- A daily report, small directives from the tower, patches, a field guide and a shareable postcard of your valley.
- A ledger with 7 and 30 day category breakdowns, JSON export and import, and an optional evening reminder.

## Repository layout

| Path | Contents |
|---|---|
| `web/` | The app itself: plain ES modules, CSS, fonts and icons. No build step. |
| `web/js/ai/` | The Lookout: featurizer and classifier (`nlu.js`), reply engine (`engine.js`) and the generated model weights (`model-data.js`). |
| `android/` | Kotlin wrapper that serves `web/` from the APK's assets in a locked-down WebView. |
| `tools/train_lookout.py` | Trains the Lookout's intent model and regenerates `model-data.js`. |
| `tests/` | Node tests for the parser, state, forest model, encounters, directives and the Lookout. `tests/e2e/` drives the app in Chromium. |
| `store/` | Play Store listing, graphics, screenshots, privacy policy, data safety answers and the release guide. |
| `docs/design.md` | Design notes: the game loop, what happens on each visit, the screens, the Lookout and the visual system. |

## Run it in a browser

```sh
npm run serve        # serves web/ at http://localhost:8080
```

Use a phone-sized window (390 x 844 is the design baseline). Everything is stored in the browser's local storage.

## Tests

Node 22 or newer. The unit tests need nothing installed:

```sh
npm test             # unit tests, including a check that the JS model matches the Python trainer
npm run check        # syntax check of every module
```

The browser checks drive the app at the 390x844 baseline: first run, logging, the radio, tab switching and a wildlife hunt by keyboard. They need Playwright's Chromium once:

```sh
npm ci
npx playwright install chromium
npm run e2e
```

## Android

Needs JDK 21 and the Android SDK with platform 37 and build tools 37.0.0.

```sh
cd android
./gradlew assembleDebug                        # app/build/outputs/apk/debug/app-debug.apk
./gradlew assembleRelease bundleRelease        # signed APK and Play bundle
```

The web app is copied into the APK at build time, so edit files in `web/` only. Release signing reads `android/keystore.properties` or the `TIMBERLINE_*` environment variables; without them the release build is left unsigned. Both the key and the properties file are gitignored. See `store/release-guide.md` for publishing.

The WebView only loads `https://appassets.androidplatform.net/assets/www/`, served from the APK, and refuses every other request. Backups go through Android's file picker, and reminders are scheduled with AlarmManager.

## Retraining the Lookout

```sh
pip install -r tools/requirements.txt
npm run train        # writes web/js/ai/model-data.js and tests/fixtures/nlu-parity.json
npm test
```

The model is a logistic regression over hashed word and character n-grams, stored as int8 weights (about 200 KB). It picks one of 36 intents, and `engine.js` builds the answer from your own ledger, so the numbers it quotes are exact.

## Continuous integration

`.github/workflows/ci.yml` runs the tests, then builds and lints the debug APK on every push. `.github/workflows/release.yml` builds the signed APK and bundle on demand once the signing secrets are set.
