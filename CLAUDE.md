# Timberline

Offline-first, privacy-first gamified expense and savings tracker. Spending restraint grows an alpine forest and draws wildlife back. Overspending brings haze, and the wildlife retreats.

## Product rules
- **Offline-first:** the app must work fully with no network. Local storage is the source of truth.
- **Privacy-first:** no analytics, trackers, third-party SDKs, or remote calls carrying financial data. Nothing leaves the device unless the user explicitly exports it.
- Forest state is derived from the user's own budget data. No dark patterns, streak guilt, or fake urgency.

## Visual rules
- Firewatch meets Alto's Odyssey: minimalist 2D layered SVG scenes, flat color planes, atmospheric depth through value and haze, not detail.
- **Mobile-first.** Baseline viewport is `390x844`. Design there first, then scale up.
- **No emojis as scene artwork.** Trees, wildlife, sky, and weather are hand-built SVG.
- Restrained palette: dusk oranges, pine greens, slate blues. Haze is a desaturating overlay, not a new color.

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
- `web/js/ai/` holds the on-device Lookout. Retrain with `npm run train`; never edit `model-data.js` by hand.
- `tests/` runs on Node 22 with `node --test`. `store/` holds the Play listing kit and release guide.
- Signing keys and `android/keystore.properties` never go in the repo.
