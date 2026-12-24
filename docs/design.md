# Timberline v7 design

Timberline helps one person reach one real savings goal. The goal is a mountain with four beacons on it. Light the last beacon and the money is saved. On the way up, each day teaches one idea about money by letting you play it.

## Why v7

v6 had six meters (energy, timber, shields, XP, relics, patrols), turn-based battles, and no way to log an expense. None of the meters told you whether you were closer to your goal. v7 keeps the open world and the companions, and drops everything that didn't answer to real money.

## The rule of the game

Each thing you do has one result.

| You do | The valley does |
| --- | --- |
| **Save** toward the goal | At 25, 50, 75 and 100% a beacon is ready to light. Lighting one clears the cloud from the next part of the mountain. |
| **Log** your day | You get seeds. Planted seeds become trees, and trees bring the wildlife back. |
| **Learn** one idea | A flag in the topic's colour goes up beside the trail, from camp to the summit. |
| **Explore** on the daily errand | The camp grows from a tent to a watchtower. |
| **Play** an offer, a counter or a paper | One light comes on at the Fair, the pier or the Archive. |

Seeds are worked out from the ledger, so they can't be farmed:

- 1 for each day with something logged. "Nothing spent" counts.
- 1 for each logged day that finished under the daily line.
- 1 to 4 for a day's savings: 1, plus 1 for each full 1% of the goal.
- 1 for each want you let go.

## A visit: about five minutes

1. **Log** the day from the + button.
2. **Learn**: walk to the trading post and play the day's story, about three minutes.
3. **Plant** the seeds anywhere open.
4. **Run the errand**: three spots to reach. A day over the line leaves smoulders to stamp out, which is the whole penalty.

When all four are ticked the app says the day is done and offers to close. There are no streaks, timers or daily-loss mechanics.

## Lessons

42 lessons, seven in each of six topics: keeping money, lending, owning, how minds slip, risk, and the long run. They run in a mixed order, one new one a day.

Each one goes the same way:

1. **Look back** (from the second day): match an older story to its name.
2. **Story**: two or three sentences with a problem in them. It never uses the idea's name.
3. **Play**: a decision with consequences on a small 3D table. There are six kinds: pick an answer, run it over several turns, guess a number and watch it happen, move a slider until something breaks, split money before a storm, trade against a moody price.
4. **The name**: what just happened is called compounding, or a bond, or an option. One fact about the real world, and the book or person it comes from where there is one.
5. **Same idea, different place**: one question that needs the idea and can't be answered from the wording.
6. **Keep**: one line for the journal, sometimes with the player's own goal in it.

A wrong answer costs nothing. A missed day moves the lesson to the next visit. After the last one, the lesson played longest ago comes round again. Anything finished can be replayed from the journal.

The numbers are made up and the first lesson says so. Lessons explain how things work and never say what to buy.

## The far places

Optional and never due. Nothing there changes the ledger, the seeds or the day's four steps. The only reward is a light, and what you learned.

**The Fair: 30 offers, six stalls.** An offer card is on the table. Tap the line that's working on you, or say the offer is fair. Some are. Then the trick gets its name, why it sells you things, what the seller gets, and what to do next time. You can note that a trick has worked on you before. Those, and the reasons noted on the wait list, make up "What usually sells to you" on the Goals page.

**Crooked Harbour: 10 counters, three desks.** You're the seller. Two sliders set the deal, and the table shows what the customer hears, what they pay and what you keep. The first two customers ask the wrong question and can be taken for a lot. The third asks the right one, and the profit is gone. Then the name, where it happens in real life, one question from the buyer's side, and the question to ask. The tests check that the third customer really can't be taken.

**The Archive: 30 papers, six shelves.** Real documents that moved fortunes, from Pacioli's bookkeeping to the Bitcoin paper. You get the situation with the title blacked out, guess what it said or did, and then see what happened and what to take from it. Summaries are ours. Amounts are approximate and the copy says "about".

**48 knowledge stones** stand off the trails in all seven areas. Each holds one short fact. Read ones turn up on the map and in the journal.

Without WebGL every game and stone can be opened from the journal.

## Money

- **Daily line** = what's left of the monthly spending budget, divided by the days left in the month. The first month is prorated. The Bills category sits outside the line.
- **Goal pace** = the weekly amount needed for the target date, next to the date the last 28 days actually point to.
- **Fastest lever**: how many days sooner the goal lands if the largest flexible category drops 10%.
- **Wait list**: park something you want for 1, 3 or 7 days. Then either let it go, and optionally put the money toward the goal, or buy it and log it.
- The app never moves money. Copy says so wherever a user might assume it does.

## World

- One continuous valley, camp at the south, summit at the north. The camera looks up the mountain, so the goal is always on screen.
- Four regions: Meadow, Mirror Lake, High Ridge, Summit. Cloud banks hold the closed ones. An opened region stays open for later goals.
- Ground starts dry gold. Each planted tree greens the ground around it.
- Haze comes from this month's spending against plan. It clears as the month recovers.
- Ten species return at set tree counts. Walk up to one to record it in the journal.
- Three passes lead out of the Meadow to the Fair (west), Crooked Harbour (south) and the Archive (east). They're open from the first day.
- The stick sits in one fixed place and walks. Dragging anywhere else looks round, at the same time if you like. A tap sends the ranger to a spot. The stick can be moved to the right side in Settings.
- The compass opens a map with every place, beacon and found stone on it, and walks you to any of them.
- The sky follows the clock: dawn, day, dusk, night.

## First run (required)

Setup asks for the goal, monthly spending and a companion. The tour then runs inside the valley and can't be skipped: walk to the marker, log something, plant the seed, see the four beacons, see the three far places, see the day's four steps. People who already had the smaller valley get one sheet about what changed, once. It resumes where it stopped if the app closes. It can be replayed from Settings.

## Screens

- **Valley**: full-screen world, goal strip on top, today's line and steps at the bottom.
- **Money**: month against budget, categories, fastest lever, all entries with edit and delete.
- **Goals**: active goal with beacons and pace, other goals, wait list, what usually sells to you.
- **Map**: opened from the compass.
- **Lesson**: full screen, 3D table on top and the talk underneath. Bars replace the table without WebGL.
- **Journal**: field notes from lessons, shelves for the far places, wildlife, camp, finished goals, settings.
- **+** in the tab bar logs from anywhere.

## Visual system

- World: flat-shaded 3D planes, dusk oranges, pine greens, slate blues, depth from haze.
- Interface: pale lichen surfaces with pine ink, dark pine headers with contour lines, one amber action per view.
- Barlow for text. Space Mono for money and `CH-04 // HH:MM` stamps.
- Icons and artwork are hand-built. No emojis.

## Architecture

- `web/js/money.js`, `game.js`, `store.js`, `lessons.js`, `parse.js`, `voice.js` are pure and unit-tested.
- `web/js/world/` is the 3D valley on a vendored Three.js (r178, MIT). It reads state and reports events. It never touches the ledger.
- `web/js/world/atlas.js` is pure geography: places, trails, routes, walkable ground and stones. The valley, the map and the tests all read it.
- `web/js/shell.js` is the full-screen frame for lessons and games. `games.js` plays tricks, counters and papers from their data. `wide.js` keeps progress in `S.wide`.
- `web/js/lesson.js` plays a lesson from its data. `world/stage.js` draws the table with its own renderer and is thrown away afterwards.
- `android/` is a Kotlin WebView shell with no INTERNET permission. The ledger is a file encrypted with an Android Keystore key.
- If WebGL is missing, the valley shows a message and every money screen still works, including planting and beacons from Goals.
