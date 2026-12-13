# Timberline v2 design

Timberline is a budget and savings tracker for one person, on one phone. You are the new lookout in a valley that burned a few years ago. Spending less than you planned and saving what you can grows the valley back. The forest is drawn from your own ledger, so it can't be gamed and it never guilts you.

## The loop

| You do | The valley does |
| --- | --- |
| Finish a day under your daily line | A sapling goes in overnight |
| Save money | One tree for every 2% of your savings goal |
| Finish a field directive | Three trees at once |
| Keep it up | Trees raise your forest level, and each level opens something new on the map |
| Build good habits | Wildlife moves back in (12 species, each with one plain rule) |
| Overspend | Haze rolls in and some animals leave. Trees stay: growth is permanent, weather is temporary |

Levels and unlocks (by total trees): 1 the burn, 2 tower lantern (5), 3 wildflower meadow (12), 4 trail markers (20), 5 ranger cabin (30), 6 footbridge (42), 7 aspen grove (56), 8 dock and rowboat (72), 9 trail lanterns (90), 10 hot spring (110), 11 firefly hollow (135), 12 summit hut (165).

Savings-goal milestones mark the summit: cairn at 25%, weather flags at 50%, high camp at 75%, summit flag and aurora nights at 100%.

## Something happens on every visit

- **Morning report.** The first open of the day gets a short Lookout transmission: how yesterday went, what grew overnight and today's line.
- **New growth.** Trees planted since your last visit grow in while you watch.
- **Wildlife encounters.** Up to three times a day, one of your resident animals dashes across the map and hides somewhere in the valley. Fresh tracks point the way. Find the rustling cover and tap it to log a sighting in your journal. Nothing is lost if you skip it.
- **Ambient life.** The sky follows your clock (dawn, day, dusk, night). Birds cross, fish jump in the lake, the cabin chimney smokes and it snows in winter.
- **Patches.** Sixteen ranger patches for milestones like a first deposit, a week under the line or a half-full goal.
- **Evening check-in (Android, opt-in).** One quiet notification at a time you pick. There's no streak guilt and no urgency.

## Screens

- **Forest:** the panoramic map (four zones: meadow, lookout ridge, creek and lake, summit) with today's safe-to-spend, a radio strip, forest growth, directives, the month and the goal.
- **Ledger:** month summary, a category breakdown (7 or 30 days), filters and every entry. Entries can be edited.
- **+ (middle of the tab bar):** quick log. "240 coffee", "500 saved emergency", or a category tap.
- **Radio:** chat with the Lookout. Ask about your money in plain words, or log by typing "spent 240 on coffee".
- **Guide:** species, sighting journal, patches and a share card that hides amounts.

## Lookout AI

A small language model that runs inside the app with no network: about 0.3 MB.

- **Understanding:** a trained intent classifier (TF-IDF word and character n-grams, multinomial logistic regression, int8 weights) plus slot extractors for amounts, categories, time periods, merchants and species. It's trained on generated paraphrases, typos and some Hinglish.
- **Answers:** a deterministic engine computes every figure from the ledger, so numbers are exact. Replies use the Lookout's voice and can carry actions (log this, track the fox, open the guide).
- **Scope:** questions about spending, budget, savings, goals, the forest and the app. It can't chat about anything else, and it says so in character.

A general-purpose model that can hold an open conversation starts at around 300 MB and still gets numbers wrong, so it is out of scope for v1.

## Privacy

- The Android app has no internet permission. It can't send anything anywhere.
- Data lives in the app's local storage. Cloud backup and device transfer are switched off.
- Export and import are explicit, through a file the user picks.
- Fonts and the AI model ship inside the app.

## Visual system

- **Hero:** a layered flat-SVG landscape with parallax (sky, far range, mid ridge, main valley). The palette is computed from time of day, season and ecosystem health. Haze is desaturation plus a neutral smoke overlay.
- **Color:** Night Slate `#0e181c`, Ridge `#142228`, Dusk Amber `#f0a45a`, Sage `#8fc49a`, Ember `#e07a55`, Lake Slate `#7fa9c0`, Parchment `#ece6d9`.
- **Type:** Barlow for all UI text. Space Mono only for money and `CH-04 // HH:MM` radio stamps. Sentence case.
- **Layout:** mobile-first at 390x844, with the map taking about 58% of the first screen. The panel below reads like a ranger's logbook: a gauge strip, a radio strip, trail progress and a checklist, not identical cards.
- **Motion:** ambient motion in the map is slow and small. Large motion only marks a change: new trees, an arrival, an animal dashing. Reduced motion is respected.

## Architecture

- `web/` is the app: ES modules, no build step and no runtime dependencies. Pure logic (`model`, `parse`, `directives`, `ai/*`) has no DOM access and is unit-tested with `node --test`.
- `android/` is a Kotlin single-activity WebView shell. It serves `web/` from APK assets through `WebViewAssetLoader`. A small JS bridge handles reminders, sharing, backup files, haptics and shared bank SMS text.
- `tools/` holds model training (Python, scikit-learn) and the store-asset scripts.
- `store/` holds the Play listing text and graphics. `docs/` holds this file, the privacy policy and the release guide.
