# Timberline

Check a price before you pay. Paste an offer into Timberline and it marks the words doing the selling, then shows the price as days of saving for the thing you want more. Leave it, and a lantern goes up over a small 3D mountain valley.

Around that is a savings goal and an expense log. At 25, 50, 75 and 100% of the goal you light a beacon that clears the cloud off the next part of the mountain. Logging what you spend earns seeds, seeds grow into trees, and trees bring wildlife back.

A visit takes about five minutes. One button always holds the next step: log the day, plant, see what Silas Quill is selling, play the day's story. Then the app says today is done.

Timberline works fully offline. The Android build has no INTERNET permission, so nothing can leave the phone unless you export a backup yourself.

Beyond the valley floor there are three places to wander when you feel like it. At the Fair you find the trick in an offer and learn why it sells you things. At Crooked Harbour you run the counter and see bad deals from the seller's side. The Archive holds 30 documents that moved fortunes. Another 48 short facts are cut into stones along the way.

## How the money and the valley connect

| You do this | The valley does this |
|---|---|
| Save toward the goal | A beacon is ready at each quarter. Lighting it opens Mirror Lake, the High Ridge and then the summit. |
| Log a day, even a zero day | You get a seed to plant, and another if the day stayed under its line. |
| Plant trees | Ten species move in, one at a time, as the tree count rises. |
| Play the day's lesson | A flag goes up on the trail, and the idea is kept in the journal. |
| Check a price and leave it | A lantern goes up over the valley, one for each thing. |
| Hear Silas out | Camp grows from a tent to a watchtower and beyond. |
| Spend ahead of the month | Haze settles over the valley. It lifts when the month is back on pace. Nothing you grew is lost. |

`docs/design.md` has the full rules and the reasons for them.

## Repository layout

| Path | Contents |
|---|---|
| `web/` | The app itself: plain ES modules, CSS, fonts and icons. No build step. |
| `web/js/world/` | The 3D valley, drawn with a bundled copy of three.js. Every model is built in code. |
| `android/` | Kotlin wrapper that serves `web/` from the APK's assets in a locked-down WebView and keeps the ledger encrypted. |
| `tests/` | Node tests for the offer reader, money rules, game rules, story, lessons, storage, dispatches and parser. `tests/e2e/` drives the app in Chromium. |
| `tools/store-shots.mjs` | Retakes the Play screenshots and feature graphic from the running app. |
| `store/` | Play listing, graphics, privacy policy, data safety answers and the release guide. |

## Run it in a browser

```sh
npm run serve        # serves web/ at http://localhost:8080
```

Use a phone-sized window (390 x 844 is the design baseline). In a browser the ledger lives in local storage.

## Tests

Node 22 or newer. The unit tests need nothing installed:

```sh
npm test
npm run check        # syntax check of every module
```

The browser tests cover first run, the daily loop, checking a price, all 42 lessons, the 70 games in the far places, the walk stick and the map, beacons, editing entries, goals, the wait list, updating from version 3, and phones that can't draw 3D:

```sh
npm ci
npx playwright install chromium
npm run e2e
```

## Android

Needs JDK 21 and the Android SDK with `platforms;android-37.0` and `build-tools;37.0.0`.

```sh
cd android
./gradlew assembleDebug                        # app/build/outputs/apk/debug/app-debug.apk
./gradlew assembleRelease bundleRelease        # release APK and Play bundle
```

The web app is copied into the APK at build time, so edit files in `web/` only. Release signing reads `android/keystore.properties` or the `TIMBERLINE_*` environment variables. Without them the release build is left unsigned. The key and the properties file are gitignored. See `store/release-guide.md` for publishing.

The WebView only loads `https://appassets.androidplatform.net/assets/www/`, served from the APK, and refuses every other request. The ledger is one AES-256-GCM file whose key stays in the Android Keystore. Backups go through Android's file picker.

## Licences

three.js is MIT licensed (`web/js/vendor/LICENSE-three.txt`). Barlow and Space Mono use the SIL Open Font License (`web/fonts/`).
