# Timberline v7 design

Timberline is the place you go before you buy something. It shows what an offer is doing to you and what the price costs in days of your goal. Behind that is one real savings goal: a mountain with four beacons on it. Light the last one and the money is saved.

## Why someone opens it

Version 5 had plenty to do and no clear reason to open it on a given day. Logging is a chore that pays off later. A price in front of you is a question you want answered now, and it comes up several times a week. So checking a price is the centre button, and the first thing the first run teaches.

Three rules keep it honest:

- It reads words. It never claims to know a product, a fair price or whether a seller is honest.
- Buying is a normal answer. It gets logged with no comment.
- An offer with no tricks in it says so.

## Why v7

v6 had six meters (energy, timber, shields, XP, relics, patrols), turn-based battles, and no way to log an expense. None of the meters told you whether you were closer to your goal. v7 keeps the open world and the companions, and drops everything that didn't answer to real money.

## The rule of the game

Each thing you do has one result.

| You do | The valley does |
| --- | --- |
| **Save** toward the goal | At 25, 50, 75 and 100% a beacon is ready to light. Lighting one clears the cloud from the next part of the mountain. |
| **Log** your day | You get seeds. Planted seeds become trees, and trees bring the wildlife back. |
| **Learn** one idea | A flag in the topic's colour goes up beside the trail, from camp to the summit. |
| **Check** a price and leave the thing | A lantern goes up over the valley. |
| **Hear out** Silas | The camp grows from a tent to a watchtower. |
| **Play** an offer, a counter or a paper | One light comes on at the Fair, the pier or the Archive. |

Seeds are worked out from the ledger, so they can't be farmed:

- 1 for each day with something logged. "Nothing spent" counts.
- 1 for each logged day that finished under the daily line.
- 1 to 4 for a day's savings: 1, plus 1 for each full 1% of the goal.
- 1 for each want you let go.

## A visit: about five minutes

One button in the dock holds the next step, and nothing else on the screen asks for anything. In order: a beacon that's ready, log the day, plant the seeds, Silas, a first price check, today's story, a wait-list item that's due.

When they're finished the app says the day is done and offers to close. There are no streaks, timers or daily-loss mechanics.

## Checking a price

Text comes from typing, Paste, a share, or the text selection menu. `check.js` reads it on the phone with 21 phrase rules plus one for prices like 1,499.

- **The price** is the one that will be paid. An old price or MRP is kept apart. A monthly price is multiplied by its months, or by 12.
- **The tag** turns over from the price to days of the goal. Under it are days of spending money and, if pay has been entered, hours of work.
- **The tricks** are highlighted in the text, one explained at a time, each with something to do about it.
- **Scam wording** gets its own answer: don't pay, and ask the company through its own app or number. No price is weighed.
- **Then** leave it, wait 3 days, or buy it.

Leaving it adds the thing to the let-go list, which earns the usual seed, and sends a lantern up. The journal adds up what was left behind. A bank or UPI message shared to the app still opens the log.

## Silas and the story

Silas Quill stands on the trail with a cart and something new each day. It's one of the Fair's offers, or every fourth visit a Harbour counter with the player behind it. The kinds that usually work on this person come up more often. The first three always have a trick in them. Hearing him out is all it takes.

The story has twelve parts. Each has a goal and a scene of two to four lines between Silas and the Lookout. The first four can happen in one sitting and introduce one thing each: log and plant, Silas, checking, learning. After that there's at most one a day. Older saves start at the first part they haven't already met.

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

Optional and never due. Nothing there changes the ledger, the seeds or the day's steps. The only reward is a light, and what you learned.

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

It opens with a lamp for sale and asks which line is doing the selling. The answer is the made-up old price, so the first minute shows what the app is for. Then the goal, monthly spending and a companion. A three-step tour in the valley can't be skipped: walk to the marker, log something, plant the seed. The story brings in the rest. It resumes where it stopped if the app closes, and can be replayed from Settings. People updating from an older version get one sheet about what changed, once.

## Screens

- **Valley**: full-screen world, goal strip on top, today's line, the next step and the story's goal at the bottom.
- **Money**: month against budget, categories, fastest lever, all entries with edit and delete.
- **Goals**: active goal with beacons and pace, other goals, wait list, what usually sells to you.
- **Map**: opened from the compass.
- **Lesson**: full screen, 3D table on top and the talk underneath. Bars replace the table without WebGL.
- **Journal**: the story, lanterns, tricks caught, field notes from lessons, shelves for the far places, wildlife, camp, finished goals, settings.
- **Check**: the centre button. Full screen, with a paper tag on top.
- Logging is in the dock and on the Money page.
- On Android: "Check in Timberline" in the text selection and share menus, two launcher shortcuts, and a two-button widget that never shows an amount.

## Visual system

- World: flat-shaded 3D planes, dusk oranges, pine greens, slate blues, depth from haze.
- Interface: pale lichen surfaces with pine ink, dark pine headers with contour lines, one amber action per view.
- Barlow for text. Space Mono for money and `CH-04 // HH:MM` stamps.
- Icons and artwork are hand-built. No emojis.

## Architecture

- `web/js/money.js`, `game.js`, `store.js`, `lessons.js`, `parse.js`, `voice.js` are pure and unit-tested.
- `web/js/world/` is the 3D valley on a vendored Three.js (r178, MIT). It reads state and reports events. It never touches the ledger.
- `web/js/world/atlas.js` is pure geography: places, trails, routes, walkable ground and stones. The valley, the map and the tests all read it.
- `web/js/check.js` reads an offer and `story.js` holds the twelve parts. Both are pure. `offer.js` and `tale.js` show them.
- `web/js/shell.js` is the full-screen frame for lessons and games. `games.js` plays tricks, counters and papers from their data. `wide.js` keeps progress in `S.wide`.
- `web/js/lesson.js` plays a lesson from its data. `world/stage.js` draws the table with its own renderer and is thrown away afterwards.
- `android/` is a Kotlin WebView shell with no INTERNET permission. The ledger is a file encrypted with an Android Keystore key.
- If WebGL is missing, the valley shows a message and every money screen still works, including planting and beacons from Goals.
