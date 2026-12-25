# Timberline

Check a price before you pay: Timberline marks the words doing the selling and shows the price in days of your goal. Around that is an offline-first, privacy-first savings goal and expense log inside a small 3D alpine valley. Leaving something behind sends up a lantern. Saving lights beacons that clear cloud off the mountain. Logging earns seeds, seeds become trees, trees bring wildlife back. Spending ahead of the month brings haze. `docs/design.md` has the rules.

## Product rules
- **Offline-first:** the app must work fully with no network. Local storage is the source of truth.
- **Privacy-first:** no analytics, trackers, third-party SDKs, or remote calls carrying financial data. Nothing leaves the device unless the user explicitly exports it.
- Forest state is derived from the user's own budget data. No dark patterns, streak guilt, or fake urgency.
- One verb, one result: save lights beacons, log grows the forest, a lesson raises a flag on the trail, leaving a thing you checked sends up a lantern, hearing Silas out builds camp. Don't add currencies, meters, battles or timers.
- A daily visit takes about five minutes and has an end ("That's today done"). The dock shows one next step (`nextStep` in `game.js`), never a list. First run is one offer to read, setup, then a three-step tour that can't be skipped. The story introduces everything else.
- The price check is the main feature and the only amber tab. It reads words only: never claim to know a product, a fair price or whether a seller is honest. Buying is a normal answer and gets no comment. An offer with no tricks says so.
- The story (`story.js`) moves at most one part a day after the first four. The widget never shows amounts. The clipboard is read only when Paste is tapped.
- Lessons (`lessons.js`) are played before they're explained: the idea's name appears only after the game, and never in the story. Numbers are made up and the app says so. Teach how things work, never what to buy.
- Past the pass there are three places to explore: the Fair (30 selling tricks), Crooked Harbour (10 counters where the player is the seller) and the Archive (30 real documents), plus 48 knowledge stones. They are optional, never due, and add no rewards beyond a light. The same rule applies: play first, name after. Harbour games must fail against the customer who asks the right question, so they teach the defence and not the con.
- The walk stick never moves. Dragging anywhere else looks round. Don't bring back a floating stick.
- Older saves (`timberline.v6.state`, v2) must keep loading. Never overwrite a ledger that can't be read without asking.

## Visual rules
- Firewatch meets Alto's Odyssey in low-poly 3D: flat-shaded planes, atmospheric depth through value and haze, not detail. Every model is built in code in `web/js/world/`.
- **Mobile-first.** Baseline viewport is `390x844`. Design there first, then scale up.
- **No emojis as scene artwork.** Trees, wildlife, sky, and weather are 3D geometry. UI icons are hand-built SVG in `ui.js`.
- The app must still work for logging and goals when WebGL isn't available.
- Restrained palette: dusk oranges, pine greens, slate blues. Amber is for the main action only. Haze is a desaturating overlay, not a new color.

## Voice rules: The Lookout
The Lookout is a ranger in a fire watchtower who reports on the user's finances over the radio.
- Format: `CH-04 // HH:MM` header, then the dispatch.
- 1–2 sentences max. Short, dry, understated.
- No hype, exclamation marks, cheerleading, puns, or mascot clichés. Observes, doesn't lecture.
- Example: `CH-04 // 06:12` Clear skies over the east ridge. Grocery spend held under the line again.

## Workflow rules
- After building or changing any UI, **use the Playwright MCP** to load the page at `390x844`, screenshot it, and click through the affected flows before calling it done.
- Use the **Impeccable** skill for design critique on new or changed screens.
- Run **Humanizer** on every user-facing Lookout dispatch and on UI copy before shipping.
- Use **Context7** for current library docs instead of relying on memory.
- Use **frontend-design** / **ui-ux-pro-max** for UI direction. Use **superpowers** workflows (plan → test → implement) for non-trivial features.
- For Android changes, use the **mobile** MCP with an emulator or USB phone: install `android/app/build/outputs/apk/debug/app-debug.apk` and click through the affected flows.
- Run `npm test` before committing, and `npm run e2e` after UI changes. If the Lookout's replies change, the voice test must still pass.

## Project layout
- `web/` is the app (ES modules, no build step). `android/` wraps it in a WebView and copies `web/` into the APK at build time, so edit `web/` only.
- `web/js/rules.js`, `money.js` and `game.js` are pure and unit tested. `store.js` owns the save format, `voice.js` the Lookout's dispatches, `check.js` reads offers and `offer.js` shows the check, `story.js` the twelve parts and `tale.js` shows them, `lessons.js` the 42 lessons as data, `lesson.js` the player, `shell.js` the full-screen frame every game shares, `world/stage.js` its 3D table, `world/` the 3D valley (three.js is vendored).
- `tricks.js`, `counters.js`, `papers.js` and `stones.js` are the far places as data, `wide.js` their progress (saved in `S.wide`), `games.js` plays them, `around.js` holds the map, stones and journal shelves. `world/atlas.js` is the only source for where things are, and `world/places.js` builds the models.
- `LedgerStore.kt` encrypts the ledger. Its file name, key alias and layout must not change, or updates lose data.
- `tests/` runs on Node 22 with `node --test`. `store/` holds the Play listing kit and release guide; `npm run store:shots` retakes its images.
- Signing keys and `android/keystore.properties` never go in the repo.
