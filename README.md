# Timberline

A budget and savings tracker for Android where spending restraint grows back a burned alpine valley. Days under your daily line plant trees, savings plant more, and wildlife returns as your habits improve. Overspending brings haze, and the animals keep their distance until the week recovers.

A ranger in the fire lookout, the Lookout, answers questions about your money over the radio. The Lookout is a small intent model (about 200 KB) with a reply engine that reads your own ledger. It ships inside the app and runs on the phone.

The app works fully offline. The Android build has no INTERNET permission, so nothing can leave the device unless you export a backup yourself.

## Pocket Gardens in 2.5

Open **Ledger → Pocket Gardens → Plant a goal**. Name a small goal, enter a target in your display currency and pick a flower. You can keep up to three gardens at once. Planting the first adds a shortcut to Forest. Ask the Lookout about “Pocket Gardens” for a hint.

| Flower | Visitor |
|---|---|
| Sunflower | Bumble the honeybee |
| Moon lily | Lumi the luna moth |
| Wild poppy | Pipkin the ladybird |

Log a saving or assign an existing savings entry. A clue appears at each quarter of the target. At full bloom, tap **Meet your visitor** and choose how to help. Each species has one permanent story choice. Revisit it in the garden gallery or invite the visitor to **Camp → Cozy Cabin**. Two goals with the same flower share that friend.

A deposit can have one garden label. Your main savings still include it once. Change the label in the ledger to move the full deposit. Corrections and deletions recalculate the flower. Removing a garden frees its labels and keeps all entries and friendships. Goals have no deadline. No funds are transferred.

The app stores labels, goals and story choices locally and includes them in encrypted backups. A 2.4 backup starts with no gardens. Android version 2.5.0 uses version code 13 and the same permissions as 2.4.

## Cozy Cabin in 2.4

Log your first entry, then open **Camp → Cozy Cabin**. A shortcut appears in the Forest dashboard from your third visit day, or once you have made the cabin your own. Tap the parcel or its row to open a gift. Choose **Use both decorations** to place a set together. Each item also works on its own. Preview a locked look to see its requirement. Opening a parcel preserves its items through ledger corrections.

| Parcel | How it arrives | Gifts |
|---|---|---|
| The little key | Log an expense or deposit | Mushroom lamp and snowflake rug |
| A frosty morning | Complete one tracked day under budget | Snowy view and silver pine |
| A pocket of spring | Log a savings deposit | Bellflower lamp and cherry blossom |
| The early train | Visit on three different days | Dawn view and wild rose rug |
| The moon gardener | Grow seven Wishing Tree leaves | Crescent lamp and lotus pond |
| The sky we kept | Save on three different days or complete seven tracked days under budget | Northern lights and tidal pool rug |

Pick your Wishing Tree visitor or any animal in the Star Ferry album to come for tea. Their spot in camp or on the boat stays reserved. Cabin settings, claims and the guest are part of the encrypted backup. The cabin never adds transactions, spends savings or changes your main goal.

**Weekly letter** in the cabin and Ledger covers today and six preceding local calendar days. Tap a day to inspect its totals. An empty day has a dash. A leaf marks a day with savings. The letter counts completed days with entries for comparisons to the daily spending line. A tracked day for a parcel can also include a visit without a transaction. Letters are computed on the phone when opened, so corrections are reflected next time. The Lookout understands “my cabin” and “weekly letter”.

## Star Ferry in 2.3

Grow the seventh Wishing Tree leaf, then tap **Board the Star Ferry**. If you finished the tree in 2.2, open **Star Ferry** from Forest or Camp. Your new captain offers the first crossing for free. **Read the Wishing Tree** takes you back to your leaves.

- **Light the channel.** Tap a lantern to toggle it and its neighbours directly above, below and beside it. Light all nine. The captain’s hint shows a move towards a solution from any position. You can pause and resume a crossing. Practice is temporary.
- **Find the missing star.** Six islands each have an animal and a piece of the lighthouse mystery. Which one you visit next depends on your forest seed, captain, last choice and the existing on-device route model. Each decision puts a keepsake in your bag for the next island. Choose a postcard in the album to invite that animal aboard.
- **Choose a small savings target.** After landing, change the amount for the next crossing. It starts at ₹100, $2 or €2. This is a tracker. It never moves money, logs a deposit or changes your main goal. Only savings entries dated after the previous arrival count. A tracked day that ends under your daily line also opens a crossing, with no savings entry needed. Corrections can affect the next unstarted trip. A started crossing is yours to finish.
- **Keep sailing.** A circuit visits all six islands once. The second circuit brings six more encounters. The two sets alternate on later trips, with a new route draw and fresh lantern puzzles. The first six postcards, current circuit, passenger and current puzzle fit in a bounded save. Ask the Lookout “How do I board the Star Ferry?” for the current step.

## The Wishing Tree in 2.2

Give your companion a nickname during setup or choose **Rename** at Camp. Leave it blank to use their original name. After logging your first expense or deposit, open **The Wishing Tree**. Each day you visit unlocks one of seven scenes. Earlier visits count and you can skip days without losing your leaves. Each choice gives you a clue that returns in the next scene. Tap a leaf to read it again.

The most frequent element decides who moves into Camp. Sun brings Tuli the dormouse, Breeze brings Clover the meadow rabbit, and Rain brings Nori the bear cub. A tie goes to the most recent choice among the tied elements. Your visitor stays with you as you continue exploring Echo Trail. Encrypted backups include your nickname and leaves.

Choose **Try an amount** below your daily budget to preview a purchase in your current currency. It shows today’s remaining allowance or how far over the line you would go. The preview never writes a transaction, changes progress or saves the price.

## Quiet Start in 2.1

Meet three companions before setting a monthly spending budget. You can skip the budget and use a marked example, or expand the optional goal fields. One logging task leads to Echo Trail. Canopy Express comes into view on your third active day and the other journeys on your fifth. The full dashboard returns on day seven. **Explore all features** is available from day one. Existing players keep their full dashboard. Demos are temporary and leave your ledger alone.

- Android protects the ledger with AES-256-GCM and a key held by Android Keystore. The app removes the old WebView copy after writing and verifying the encrypted file. The browser build uses ordinary local storage.
- **Lock Timberline** uses strong biometrics or device credentials on Android 11 and later. Android 8 to 10 uses device credentials. This is a screen lock. The device encryption key works independently of the prompt. App lock blocks screenshots. You can also block screenshots separately.
- **Export** creates an encrypted backup. Format 2 uses PBKDF2-HMAC-SHA256 with 600,000 iterations, a random 16-byte salt and AES-256-GCM with a random 12-byte IV. Keep the password separately. There is no recovery service.
- **Restore backup** on the welcome screen and **Import** in Settings read files up to 16 MiB. Only import older unencrypted files you trust. Restore replaces the ledger after confirmation and clears pending chat buttons, active wildlife hunts and reminder scheduling. Export before uninstalling.
- If a save fails, keep Timberline open, free up space and retry or export your changes. Closing the app can lose unsaved changes. Failed reads open a recovery screen.

Use `./gradlew bundleRelease -PtimberlinePreview=true` for the separate `io.github.dehshat.timberline.trail` package. Upgrades need the same signing key. The regular release build retains the original package. Before publishing, test biometric success and cancellation, PIN fallback, background relocking, system file pickers and an upgrade from a 2.3 preview on physical devices.

## Canopy Express in 2.0

Tap **Canopy Express** under your daily spending line. An empty train has six passenger seats and seven tickets. One of the tickets bears your name twice. Your starter drives the train. Your Dream Hollow guest can ride in the coach.

**Earn a ticket** by reaching either threshold in a row. Visit the stops in order. Your existing savings and Echo Trail checkpoints count. Travelling leaves your money and other adventures untouched.

| Station | Share of savings goal | Checkpoints |
|---|---:|---:|
| Honeyfield | 5% | 1 |
| Glasswater | 10% | 2 |
| Maple Post | 25% | 4 |
| Cloudmill | 50% | 7 |
| Moonpine | 75% | 10 |
| Sunrise Summit | 100% | 14 |

**Repair the line.** Tap a rail to turn it clockwise. Follow the gold track from the arrow on the left to the star on the right. The game accepts any connected route. Hint lines up one rail for free. Reset restores the original puzzle. Track repairs and unanswered meetings survive a restart, backup or ledger correction. Practice is temporary and available before you earn your first ticket.

**Meet the passengers.** Each decision leaves a clue for the next station. The local route model, forest seed, companion, camp guest and previous choice influence who appears. Open the book beside the station name to revisit a first meeting or choose a passenger for your coach. Each circuit brings all six passengers in a new draw. After the first mystery, the seasons cycle and six returning scenes repeat with new puzzles. Each additional ride takes two more checkpoints, starting from the lower of 14 or your checkpoint total at the end of the first circuit.

**Plan your savings.** Tap the goal beneath the train to set an optional target date. The estimate divides the remaining balance across seven-day periods beginning today, includes the target day, counts a partial week as one and rounds each deposit up to the smallest displayed currency unit. Only confirmed ledger entries change your savings. Ask the Lookout “What is my savings plan?” or “How do I catch the train?” for quick access.

## Dream Hollow in 1.5

Tap **Dream Hollow** on the Forest screen or at Ridge Camp. Your companion has found a music box with six missing notes. Match the pairs to hatch a forest spirit. Your answer to its question gives it a flower or a star and adds a note to the lullaby.

- **First dream** opens at the first Echo Trail checkpoint. The next five open at 2, 4, 6, 8 and 10 checkpoints. After that you earn one more dream every two checkpoints. Existing progress counts. Dreams leave your other chapters, rewards and ledger untouched.
- **Checkpoints** come from the first entry, days with savings, tracked days within your daily line, claimed directives and savings milestones. Ask the Lookout “How do I hatch a forest spirit?” for your next step.
- **Pairs** start with six cards and grow to twelve. Tap two cards to turn them over. A wrong pair stays visible until your next tap. Hint identifies a matching pair. There is no timer. Practice is available from Friends even before your first entry and gives no rewards.
- **Friends** keeps each first meeting. The first spirit joins your companion at camp. Pick a portrait in Friends to invite someone else or let the visitor rest.
- **Lullabies** use your answers and the order of the six spirits. Listen in Friends with sound effects enabled. Once all six have hatched they return for encore stories. Each set of six includes every spirit once. The first lullaby and the current one stay available. Returning friends draw from six more scenes with two choices each.
- **Offline play** uses the local route model, your companion, past choices, keepsakes and forest seed to shape encounter order. A started puzzle keeps its cards and spirit even after ledger corrections. Backups preserve regular puzzles, unanswered meetings, friends and song progress. Practice boards are temporary.

## Companion update in 1.4.1

Ember, Pip and Reed have new portraits and reactions across all five stages. Come back to camp on a later day to see what your companion remembers from the last time you played, rested, shared a snack or gave them a pat.

After the first evolution, open **Camp → Looks** and choose any unlocked appearance. Your abilities, next goal and memories stay with you. Choose the newest look to follow future evolutions automatically. This works with existing saves and backups.

[Research and design notes](docs/companion-design.md) explain the facial proportions, individual expressions and returning greetings.

## The Fifth Light in 1.4

Open **Fifth Light** on the Forest screen. Tap a star linked by a dotted line to the gold star. Trace every line once. You may revisit a star. The puzzle has no timer. Undo and Hint are free. When a move leaves no solution, Hint tells you how many steps to undo. Practice works before the first entry and leaves rewards and the ledger unchanged.

- **Charts** open at 1, 3, 5, 7, 9 and every second Echo Trail checkpoint thereafter. Existing progress counts. Opening a chart leaves your story chapters and village visits available.
- **Camp bonus** gives one extra chart per local day after your first checkpoint. Pet, feed, play or rest, and find a keepsake on the same day. Claim the chart in Fifth Light. When you have a puzzle open, expand **How to earn charts**.
- **Guardians** appear when you finish a chart. Answer their question to add them to the Field Guide under **Sky**. The first one watches over your ridge and camp. You can switch or rest a guardian from the guide. Their stories leave clues for the next encounter.
- **Four skies** open in order. Dawn, Blossom, Frost and Eclipse each have five forms and five stories. The first four guardians arrive in an order influenced by your saved route model, village choices and companion. The aurora dragon comes fifth. All 20 are collectible in one forest. The cycle then repeats with new draws and familiar stories. The collection keeps your first choice for each form.
- **Backups** retain your active chart and traced lines, pending decision, guardians, bonus and recent choices. A ledger correction can affect future charts. It leaves started charts and collected guardians intact.

The Lookout answers “How do I meet a guardian?” All puzzles, art, audio and encounter selection run offline.

## Lantern Road in 1.3

On the Forest screen, tap **Lantern Road**, pick a place on the map and visit. The Lookout can answer “Which village is next?” Each earned Echo Trail chapter counts as one checkpoint, whether or not you have read it. Travel leaves every chapter available.

| Village | Keeper | Meet the keeper | Meet an animal | Light the lantern |
|---|---|---:|---:|---:|
| Willow Ferry | Mara | 1 | 2 | 4 |
| Cider Mill | Elio | 3 | 5 | 8 |
| Blue Haven | Zoya | 6 | 9 | 13 |
| Star Hill | Tenzin | 10 | 15 | 21 |

- Each column gives the cumulative checkpoint count for that scene. Choose how to help in each scene. Your choices leave clues for later visits. The passport remembers your decisions. After a ledger correction, previously visited villages and completed scenes stay available.
- The local model, forest seed, starter and story decisions help select four different friends from six animals. Use **Join me on the ridge** to invite one to accompany the original pair. Visit another animal to switch.
- Tap the glint hidden in each village landscape to collect a stamp. Four stamps bring fireflies to Ridge Camp.
- Light one lantern and meet another village keeper to open the post route. Pick up a letter at the marked village, travel to its destination and hand it over. The first delivery is available at four checkpoints. Each additional checkpoint earns another delivery. Letters use reusable story fragments. Your passport keeps the latest eight exchanges and the total delivered.
- Existing saves retain their camp, companion, ledger, guests, and learned preferences. The road starts with credit for prior checkpoints. Backups preserve all road progress, including mail in transit.

On a fresh install, choose **Look around a demo valley** to try the map with sample data.

## Ridge Camp in 1.2

Tap the companion on the ridge or the **Camp** button. Pet, feed, play or rest together. Try a clue without logging an expense or deposit. Ember tracks a path, Pip digs for treasure and Reed scouts from above. A missed guess costs nothing. The latest keepsake appears in the next newly opened chapter. Collect all twelve before repeats start.

| Form | When you can evolve | What changes |
|---|---|---|
| Little | Choose a companion | One search per day |
| Trail | Seven completed days within your daily line | A second daily search |
| Flamecrest, Bloomcrest or Tidecrest | 25% of your savings goal | Three choices at new story forks |
| Guardian | 50% of your goal | Half the immediate bond penalty for going over your daily line |
| Celestial | 100% of your goal | An aurora and daily star messages |

Days count from your first entry. Visit or log on a day for it to count. The days can be spread out. Goal progress includes the opening balance. Choose **Evolve** in camp to advance one form at a time. Each form opens a new memory. Once claimed it stays unlocked through corrections, difficult weeks and goal changes.

Each of the four activities gives two temporary bond points the first time you use it that day. The first ten days with an activity each add one lasting point. Play as often as you like. Camp actions leave the ledger alone. Sound follows the existing setting and animations respect reduced motion.

Saves from 1.1 keep the companion, ledger, guests, choices, and route preferences. Earlier eligible days count immediately. Backups include camp progress. To try evolution on a fresh install, choose **Look around a demo valley** on the welcome screen and visit Pip after the report.

## Echo Trail in 1.1

Start with Ember the pine marten, Pip the pika or Reed the kingfisher. Tap the hiker on the ridge or the Echo Trail panel to read a chapter, pick a route or invite a visitor to camp. Existing ledgers can choose a companion from the same panel. The Radio answers “How do I unlock the next chapter?”

- The first entry, each savings day, each tracked day completed under the line after logging starts and each claimed directive unlock a chapter. Deposits crossing 5%, 10%, 25%, 50%, 75% and 100% of the goal add chapters. Opening balances do not grant chapters.
- Chapters alternate between animals and people. The first visitor of each kind stays available at camp. The journal keeps the last 40 encounters. Chapters continue after the summit. Correcting the ledger can reduce pending chapters, while already read pages stay unlocked.
- A tiny online softmax model in `web/js/ai/trail.js` learns route preferences from choices on this device. It weights seeded encounters using recent habits. Seven written mysteries lead into procedural four-part cases assembled from story fragments. Scenes and guests can recur. This model does not generate free-form text or make financial decisions.
- A tracked day under the line grows a tree overnight. Savings and directives earn seeds. One queued seed sprouts per calendar day. Existing trees carry over. Sound effects are synthesized locally and can be switched off during setup or in Settings.
- Backups include the companion, the model weights, story progress and sound preference.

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

The browser checks cover 320px and 390px layouts, onboarding, logging, the radio, keyboard navigation, companions, journeys and save upgrades. Install Playwright’s Chromium once before running them.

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
