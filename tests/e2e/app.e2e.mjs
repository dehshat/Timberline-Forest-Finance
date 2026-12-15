// Browser checks at the 390x844 baseline: first run, logging, the radio, tabs and the wildlife hunt.
// Run with `npm run e2e`. Needs Playwright's Chromium: `npx playwright install chromium`.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = fileURLToPath(new URL('../../web/', import.meta.url));
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
};
const KEY = 'timberline.v2';

let server, browser, base;

before(async () => {
  server = createServer(async (req, res) => {
    const rel = normalize(decodeURIComponent(new URL(req.url, 'http://local').pathname)).replace(/^[/\\]+/, '');
    const file = join(ROOT, rel || 'index.html');
    if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    try {
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(body);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}/index.html`;
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
});

after(async () => {
  await browser?.close();
  await new Promise(resolve => server ? server.close(resolve) : resolve());
});

// A fresh phone-sized page. `seed` is written to storage once, before the app boots.
async function open(seed) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  if (seed) {
    await ctx.addInitScript(([key, json]) => {
      if (sessionStorage.getItem('seeded')) return;
      localStorage.setItem(key, json);
      sessionStorage.setItem('seeded', '1');
    }, [KEY, JSON.stringify(seed)]);
  }
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(base);
  return { ctx, page, errors };
}

const stored = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)), KEY);
const visibleScreens = page => page.$$eval('.screen', els => els.filter(e => getComputedStyle(e).display !== 'none').map(e => e.id));

async function startOwnForest(page, budget = '30000') {
  await page.click('#obStart');
  await page.click('[data-starter="marten"]');
  await page.click('[data-join]');
  await page.fill('#obBudget', budget);
  await page.click('#obGo');
  await page.waitForFunction(() => document.querySelector('#lvChip')?.textContent.includes('The burn'));
}

// The demo valley's state, with a hunt in progress: a bear hiding behind the meadow log (cover c2).
async function demoWithHunt() {
  const { ctx, page } = await open();
  await page.click('#obDemo');
  await page.waitForSelector('#repGo');
  await page.click('#repGo');
  assert.equal(await stored(page),null);
  const S = await page.evaluate(async () => (await import('/js/app.js')).app.S);
  await ctx.close();
  S.enc.active = { id: 'e2e-hunt', species: 'bear', scout: false, cover: 'c2', dir: 'w', zone: 'meadow', ts: Date.now() };
  return S;
}

test('first run: setup creates a forest that survives a reload', async () => {
  const { ctx, page, errors } = await open();
  await startOwnForest(page);
  assert.match(await page.textContent('#forestPanel'), /Safe to spend today/);
  const S = await stored(page);
  assert.equal(S.budget, 30000);
  assert.equal(S.goal.target, 50000);
  await page.reload();
  await page.waitForFunction(() => document.querySelector('#lvChip')?.textContent.includes('The burn'));
  assert.equal(await page.isHidden('#onboard'), true);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('first month: a mid-month start explains the smaller budget', async () => {
  const { ctx, page } = await open();
  await startOwnForest(page);
  const day = new Date().getDate();
  const month = await page.$$eval('#forestPanel .blk.gauge', els => els.at(-1).textContent.replace(/\s+/g, ' '));
  if (day > 1) {
    assert.match(month, /Counted from the \d+(st|nd|rd|th), when you started/);
    assert.match(month, /of your first month gone/);
  } else {
    assert.match(month, /of the month gone/);
  }
  await ctx.close();
});

test('logging, the radio and one screen per tab', async () => {
  const { ctx, page, errors } = await open();
  await startOwnForest(page);

  await page.click('#plusBtn');
  await page.fill('#qin', '240 coffee');
  await page.click('#qgo');
  await page.waitForFunction(() => document.querySelector('#toastMsg')?.textContent.startsWith('Logged'));
  const S = await stored(page);
  assert.equal(S.txns[0].amount, 240);
  assert.equal(S.txns[0].category, 'Food');

  await page.click('.tab[data-tab="radio"]');
  await page.fill('#ask', 'how am i doing this month');
  await page.press('#ask', 'Enter');
  await page.waitForFunction(() => {
    const msgs = [...document.querySelectorAll('#msgs .msg')];
    const asked = msgs.findIndex(m => m.classList.contains('you'));
    return asked >= 0 && msgs.slice(asked + 1).some(m => m.classList.contains('lk') && !m.classList.contains('typing'));
  });
  const reply = await page.$$eval('#msgs .msg.lk', els => els.at(-1).textContent);
  assert.doesNotMatch(reply, /!|undefined|NaN/);
  await page.evaluate(() => document.activeElement?.blur());
  await page.waitForFunction(() => !document.body.classList.contains('typing'));

  for (const tab of ['ledger', 'guide', 'radio', 'forest']) {
    await page.click(`.tab[data-tab="${tab}"]`);
    assert.deepEqual(await visibleScreens(page), [tab]);
  }
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('demo valley opens with a daily report titled for the time of day', async () => {
  const { ctx, page, errors } = await open();
  await page.click('#obDemo');
  await page.waitForSelector('#repGo');
  assert.match(await page.textContent('.sheet h2'), /^(Morning|Afternoon|Evening|Night) report$/);
  await page.click('#repGo');
  await page.waitForFunction(() => document.querySelector('#lvChip')?.textContent.trim().length > 0);
  const panel = await page.textContent('#forestPanel');
  assert.match(panel, /Weather flags go up at 50%/);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('hunt: the zone with fresh tracks stays in place and in view', async () => {
  const { ctx, page } = await open(await demoWithHunt());
  await page.waitForSelector('#trackChip:not([hidden])');
  const boxes = await page.$$eval('#zones button', els => els.map(b => { const r = b.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.height)]; }));
  assert.equal(new Set(boxes.map(String)).size, 1, `zone buttons differ: ${JSON.stringify(boxes)}`);
  const marked = await page.$eval('#zones button[data-z="meadow"]', b => {
    const paw = b.querySelector('.paw');
    return { text: b.textContent.trim(), opacity: getComputedStyle(b).opacity, paw: paw && getComputedStyle(paw).display };
  });
  assert.deepEqual(marked, { text: 'Meadow', opacity: '1', paw: 'block' });
  await ctx.close();
});

test('hunt: tapping the ping follows the tracks instead of leaving the forest', async () => {
  const { ctx, page } = await open(await demoWithHunt());
  await page.waitForSelector('#ping.show');
  await page.click('#ping');
  assert.equal(await page.evaluate(() => document.body.dataset.tab), 'forest');
  await page.waitForFunction(() => document.querySelector('#trackChip')?.textContent.includes('fallen log'));
  await ctx.close();
});

test('hunt: keyboard users can find the animal', async () => {
  const { ctx, page, errors } = await open(await demoWithHunt());
  await page.waitForSelector('#trackChip:not([hidden])');
  await page.click('#trackChip');
  await page.waitForFunction(() => document.querySelector('#trackChip')?.textContent.includes('fallen log'));
  const cover = page.locator('#map .cover.rustle');
  assert.equal(await cover.getAttribute('role'), 'button');
  assert.match(await cover.getAttribute('aria-label'), /fallen log/);
  await page.click('#trackChip');
  assert.equal(await page.evaluate(() => document.activeElement?.dataset.cover), 'c2');
  await page.keyboard.press('Enter');
  await page.waitForSelector('[role="dialog"][aria-label="Black bear sighted"]');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('residents open their guide entry from the keyboard', async () => {
  const { ctx, page } = await open(await demoWithHunt());
  await page.waitForSelector('#map .animal.on');
  await page.focus('#map .animal.on');
  const name = await page.evaluate(() => document.activeElement.getAttribute('aria-label'));
  await page.keyboard.press('Enter');
  await page.waitForSelector(`[role="dialog"] h2:text-is("${name}")`);
  await ctx.close();
});

async function countNotes(page) {
  await page.evaluate(() => {
    window.notes = 0;
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...args) { window.notes++; return start.apply(this, args); };
  });
}

test('Echo Trail: choose, mute, read two different visitors, pin and reload', async () => {
  const { ctx, page, errors } = await open();
  page.setDefaultTimeout(6000);
  await page.setViewportSize({ width: 320, height: 680 });
  await page.click('#obStart');
  assert.equal(await page.locator('[data-starter]').count(),3);
  assert.ok(await page.isDisabled('[data-join]'));
  await countNotes(page);
  await page.click('#obSound');
  await page.click('[data-starter="kingfisher"]');
  await page.click('[data-join]');
  await page.click('#obMore summary');
  await page.fill('#obGoal', 'Field kit');
  await page.click('#obEdit');
  await page.click('[data-join]');
  assert.equal(await page.inputValue('#obGoal'), 'Field kit');
  await page.click('#obLater');
  assert.equal((await stored(page)).settings.sound, false);
  assert.equal(await page.evaluate(() => window.notes), 0);
  assert.equal((await stored(page)).trail.id, 'kingfisher');
  assert.equal(await page.locator('.animal.on').count(), 0);
  await page.reload();
  await page.waitForSelector('#map.solo');
  assert.equal((await stored(page)).enc.active, null);
  await page.locator('.trailParty').press('Enter');
  await page.click('[data-log]');
  await page.fill('#qin', '10 saved');
  await page.click('#qgo');
  await page.click('.trailBtn');
  await page.waitForSelector('[data-path]');
  const first = (await stored(page)).trail.pages[0];
  assert.ok(first.animal);
  await page.click('[data-path]');
  await page.click('[data-next]');
  const t = (await stored(page)).trail;
  assert.ok(t.weights.some(w => w !== 0));
  assert.equal(t.pages[0].animal, null);
  assert.equal(t.count, 2);
  await page.click('[data-path]');
  await page.click('summary:text("Camp visitors")');
  await page.click('[data-guest="0"]');
  assert.equal(await page.evaluate(() => document.querySelector('.sheet').scrollWidth > document.querySelector('.sheet').clientWidth), false);
  await page.reload();
  await page.waitForSelector('.trailBtn');
  assert.equal((await stored(page)).trail.camp, 0);
  assert.equal((await stored(page)).trail.count, 2);
  await page.click('#gearBtn');
  await countNotes(page);
  await page.click('#sSound');
  assert.ok(await page.evaluate(() => window.notes > 0));
  assert.equal((await stored(page)).settings.sound, true);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Echo Trail: older ledger can choose a companion without a reset', async () => {
  const { ctx, page, errors } = await open();
  await startOwnForest(page);
  const S = await stored(page);
  await ctx.close();
  delete S.trail;
  delete S.nurseryStart;
  S.txns.push({ id: 'original', type: 'expense', category: 'Food', note: 'Coffee', amount: 10, ts: Date.now() });
  const legacy = await open(S);
  legacy.page.setDefaultTimeout(6000);
  await legacy.page.click('.trailBtn');
  await legacy.page.click('[data-starter="pika"]');
  await legacy.page.click('[data-join]');
  const upgraded = await stored(legacy.page);
  assert.equal(upgraded.trail.id, 'pika');
  assert.deepEqual(upgraded.txns, S.txns);
  assert.deepEqual([...errors, ...legacy.errors], []);
  await legacy.ctx.close();
});

test('Camp: actions, clue retries, sound, and the next chapter at 320px', async () => {
  const { ctx, page, errors } = await open();
  page.setDefaultTimeout(6000);
  await page.setViewportSize({ width: 320, height: 680 });
  await startOwnForest(page);
  await countNotes(page);
  await page.click('.trailFriend');
  await page.waitForSelector('.companionSheet h2');
  assert.equal(await page.textContent('.campHeading h2'), 'Little Ember');
  assert.equal(await page.locator('.campMeter i').evaluate(el => el.style.width), '45%');
  assert.equal(await page.locator('.campActor').evaluate(el => getComputedStyle(el).animationName), 'none');
  for (const action of ['pet', 'feed', 'play', 'rest', 'rest']) {
    await page.click(`.careRow [data-care="${action}"]`);
    assert.equal(await page.getAttribute('.campStage', 'data-motion'), action);
  }
  assert.equal(await page.locator('.campMeter i').evaluate(el => el.style.width), '54%');
  assert.ok(await page.evaluate(() => window.notes > 0));
  assert.deepEqual((await stored(page)).txns, []);
  await page.click('[data-hunt]');
  const clue = await page.textContent('.miniQuest p');
  const answer = clue.includes('resin') ? 0 : clue.includes('water') ? 1 : 2;
  await page.click(`[data-site="${(answer + 1) % 3}"]`);
  assert.match(await page.textContent('.huntTip'), /Try another/);
  await page.click(`[data-site="${answer}"]`);
  const found = await page.textContent('.celebration h3');
  await page.click('[data-back]');
  assert.match(await page.textContent('.searchDone'), /tomorrow/);
  await page.click('[data-keepsakes] summary');
  assert.equal(await page.locator('.companionSheet .sheet').evaluate(el => el.scrollWidth > el.clientWidth), false);
  await page.reload();
  assert.equal((await stored(page)).trail.friend.days, 1);
  await page.click('#firstMore summary');
  await page.click('.trailBtn');
  await page.click('[data-log]');
  await page.fill('#qin', '5 saved');
  await page.click('#qgo');
  await page.click('.trailBtn');
  await page.waitForSelector('[data-path]');
  assert.ok((await page.textContent('.trailText')).toLowerCase().includes(found.toLowerCase()));
  assert.equal((await stored(page)).trail.friend.carry, null);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Camp: evolve all the way, reload, and open a three-way fork', async () => {
  const { newForest } = await import('../../web/js/state.js');
  const { addDays, sod } = await import('../../web/js/util.js');
  const now = Date.now(), ts = addDays(now, -8);
  const seed = newForest({ starter: 'pika', now: ts });
  seed.visitDays = Array.from({ length: 8 }, (_, i) => addDays(ts, i));
  seed.txns.push({ id: 'earned', ts, type: 'saving', category: 'Savings', amount: 50000 });
  seed.view.reportDay = sod(now);
  seed.view.level = 4;
  seed.view.trees = 17;
  seed.enc.day = sod(now);
  seed.enc.count = 3;
  const { ctx, page, errors } = await open(seed);
  page.setDefaultTimeout(6000);
  await page.click('.campBtn.canEvolve');
  for (const name of ['Trail', 'Bloomcrest', 'Guardian', 'Celestial']) {
    await page.click('[data-evolve]');
    assert.equal(await page.textContent('.campHeading h2'), name + ' Pip');
    assert.ok(await page.isVisible('.celebration'));
    await page.click('[data-back]');
  }
  assert.match(await page.textContent('.nextForm'), /stars/);
  await page.click('[data-memories] summary');
  assert.equal(await page.locator('.formList .known').count(), 5);
  await page.reload();
  await page.waitForSelector('.campBtn');
  assert.match(await page.textContent('.campBtn'), /Celestial Pip/);
  assert.deepEqual((await stored(page)).txns, seed.txns);
  await page.click('.trailBtn');
  await page.waitForSelector('[data-path]');
  assert.equal(await page.locator('[data-path]').count(), 3);
  await page.click('[data-path="2"]');
  assert.equal((await stored(page)).trail.pages[0].choice, 2);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Lantern Road: first checkpoint opens a choice, a stamp and a walking friend at 320px', async () => {
  const { ctx, page, errors } = await open();
  page.setDefaultTimeout(6000);
  await page.setViewportSize({width:320,height:680});
  await startOwnForest(page);
  await page.click('#firstMore summary');
  await page.click('.roadBtn');
  assert.equal(await page.locator('.roadPin.closed').count(),4);
  assert.match(await page.textContent('.roadPlace'),/Log an entry/);
  await page.click('[data-entry]');
  await page.fill('#qin', '5 saved');
  await page.click('#qgo');
  await page.click('.roadBtn');
  assert.equal(await page.locator('.roadPin.closed').count(),3);
  await page.click('[data-pin="3"]');
  assert.equal(await page.locator('[data-visit]').count(),0);
  await page.click('[data-pin="0"]');
  await page.click('[data-visit]');
  await page.click('[data-stamp]');
  await page.click('[data-resume]');
  await page.click('[data-answer="1"]');
  assert.match(await page.textContent('.roadResult'), /folds/);
  await page.click('[data-resume]');
  assert.match(await page.textContent('.roadStory'), /paper boat/);
  await page.click('[data-answer="0"]');
  await page.click('[data-walk]');
  await page.click('[data-passport]');
  assert.match(await page.textContent('.passport'), /1 of 4 stamps/);
  assert.equal(await page.locator('.roadSheet .sheet').evaluate(el => el.scrollWidth>el.clientWidth),false);
  await page.reload();
  await page.click('#firstMore summary');
  await page.waitForSelector('.roadBtn');
  const S=await stored(page);
  assert.equal(S.trail.road.walker,0);
  assert.equal(S.trail.count,0);
  assert.equal(S.txns.length,1);
  await page.click('.trailBtn');
  await page.waitForSelector('[data-path]');
  assert.equal((await stored(page)).trail.pages.length,1);
  assert.deepEqual(errors,[]);
  await ctx.close();
});

test('Lantern Road: 1.2 upgrade, keeper visits, village post, and fireflies at camp', async () => {
  const { newForest } = await import('../../web/js/state.js');
  const { addDays, sod } = await import('../../web/js/util.js');
  const now = Date.now(), ts = addDays(now,-3);
  const seed = newForest({starter:'kingfisher',now:ts});
  delete seed.trail.road;
  seed.trail.friend.forms=[ts];
  seed.settings.sound=false;
  seed.view.reportDay=sod(now);
  seed.view.trees=40;
  seed.view.level=12;
  seed.enc.day=sod(now);
  seed.enc.count=3;
  seed.txns=[0,1,2].map(i=>({id:'deposit'+i, ts:addDays(ts,i),type:'saving',category:'Savings',amount:17000}));
  const { ctx, page, errors } = await open(seed);
  page.setDefaultTimeout(6000);
  await countNotes(page);
  await page.click('.roadBtn');
  for(let i=0;i<4;i++){
    await page.click(`[data-pin="${i}"]`);
    await page.click('[data-visit]');
    await page.click('[data-stamp]');
    await page.click('[data-resume]');
    const steps = i===0 ? 3 : 1;
    for(let n=0;n<steps;n++){
      await page.click('[data-answer="0"]');
      await page.click('[data-resume]');
    }
    await page.click('.street [data-atlas]');
  }
  await page.click('[data-pin="0"]');
  await page.click('[data-visit]');
  await page.click('[data-pickup]');
  const {post}=(await stored(page)).trail.road;
  assert.equal(post.from,0);
  assert.ok(post.to>0);
  assert.equal(await page.evaluate(()=>window.notes),0);
  await page.reload();
  await page.click('.roadBtn');
  await page.click('[data-visit]');
  await page.click('[data-deliver]');
  assert.match(await page.textContent('.roadResult'), /1 delivered/);
  await page.click('[data-passport]');
  assert.match(await page.textContent('.passportNote'),/Fireflies now/);
  await page.click('.roadSheet .x');
  await page.click('.campBtn');
  await page.waitForSelector('.campFireflies');
  const after=await stored(page);
  assert.deepEqual(after.trail.road.letters,[post]);
  assert.deepEqual(after.txns,seed.txns);
  assert.deepEqual(after.trail.friend,seed.trail.friend);
  assert.deepEqual(errors,[]);
  await ctx.close();
});

async function finishStars(page) {
  for(let i=0; i<15 && await page.locator('[data-hint]').count(); i++) {
    await page.click('[data-hint]');
    await page.click('.skyStar.pointed');
  }
}

test('Fifth Light: practice, checkpoint, resume a puzzle and select a guardian at 320px', async()=>{
  const {ctx,page,errors}=await open();
  page.setDefaultTimeout(6000);
  await page.setViewportSize({width:320,height:670});
  await startOwnForest(page);
  await countNotes(page);
  await page.click('#firstMore summary');
  if(await page.locator('#firstMore:not([open])').count()) await page.click('#firstMore summary');
  await page.click('.skyBtn');
  const prior=await stored(page);
  await page.click('[data-practice]');
  await finishStars(page);
  assert.match(await page.textContent('.skySheet h2'),/complete/);
  assert.deepEqual((await stored(page)).trail,prior.trail);
  await page.click('[data-sky-play]');
  await page.click('[data-sky-log]');
  await page.fill('#qin','5 saved');
  await page.click('#qgo');
  if(await page.locator('#firstMore:not([open])').count()) await page.click('#firstMore summary');
  await page.click('.skyBtn');
  await page.click('[data-star="1"]');
  await page.click('[data-undo]');
  await page.click('[data-star="3"]');
  await page.click('[data-reset]');
  await page.focus('[data-star="1"]');
  await page.keyboard.press('Enter');
  const active=(await stored(page)).trail.sky.run;
  assert.deepEqual(active.path,[0,1]);
  await page.reload();
  if(await page.locator('#firstMore:not([open])').count()) await page.click('#firstMore summary');
  await page.click('.skyBtn');
  await page.waitForSelector('[data-hint]');
  assert.deepEqual((await stored(page)).trail.sky.run,active);
  assert.equal(await page.locator('.skyLinks .traced').count(),1);
  await countNotes(page);
  await finishStars(page);
  assert.ok(await page.evaluate(()=>window.notes>0));
  assert.equal(await page.locator('.mythFloat').first().evaluate(el=>getComputedStyle(el).animationName),'none');
  await page.reload();
  if(await page.locator('#firstMore:not([open])').count()) await page.click('#firstMore summary');
  await page.click('.skyBtn');
  await page.click('[data-ritual="1"]');
  const S=await stored(page);
  assert.equal(S.trail.sky.active,active.id);
  assert.equal(S.trail.count,0);
  assert.equal(S.txns.length,1);
  assert.equal(await page.locator('.skySheet .sheet').evaluate(el=>el.scrollWidth>el.clientWidth),false);
  await page.click('.skySheet .x');
  await page.click('.tab[data-tab="guide"]');
  await page.click('[data-gt="sky"]');
  await page.click('#guide [data-keeper]');
  await page.click('[data-set-keeper]');
  assert.equal((await stored(page)).trail.sky.active,null);
  await page.click('[data-set-keeper]');
  assert.equal((await stored(page)).trail.sky.active,active.id);
  assert.deepEqual(errors,[]);
  await ctx.close();
});

test('Fifth Light: 1.3 upgrade, a daily bonus, mute and no extra transactions',async()=>{
  const {newForest}=await import('../../web/js/state.js');
  const now=Date.now(), seed=newForest({starter:'pika',now});
  delete seed.trail.sky;
  seed.settings.sound=false;
  seed.view.reportDay=new Date(now).setHours(0,0,0,0);
  seed.txns=[{amount:6,id:'original',type:'expense',category:'Food',ts:now}];
  seed.trail.friend.touches={play:now};
  seed.trail.friend.searches=[now];
  seed.trail.friend.finds=[0];
  seed.trail.road.towns[0].visited=true;
  seed.trail.road.towns[0].stamp=true;
  seed.trail.road.at=0;
  const {ctx,page,errors}=await open(seed);
  page.setDefaultTimeout(6000);
  await countNotes(page);
  if(await page.locator('#firstMore:not([open])').count()) await page.click('#firstMore summary');
  await page.click('.skyBtn');
  await page.click('.skySheet summary');
  await page.click('[data-claim-sky]');
  await finishStars(page);
  await page.click('[data-ritual="0"]');
  await page.click('[data-sky-play]');
  await finishStars(page);
  await page.click('[data-ritual="1"]');
  await page.click('[data-sky-play]');
  assert.equal(await page.locator('[data-claim-sky]').count(),0);
  const S=await stored(page);
  assert.equal(S.trail.sky.bonus,1);
  assert.equal(S.trail.sky.count,2);
  assert.deepEqual(S.txns,seed.txns);
  assert.deepEqual(S.trail.road,seed.trail.road);
  assert.deepEqual(S.trail.friend,seed.trail.friend);
  assert.equal(await page.evaluate(()=>window.notes),0);
  assert.deepEqual(errors,[]);
  await ctx.close();
});

test('Camp Looks keeps earned powers, updates the map and remembers a favourite at 320px', async () => {
  const { newForest } = await import('../../web/js/state.js');
  const now = Date.now(), seed = newForest({ starter: 'kingfisher', now, saved: 50000, goalTarget: 50000 });
  seed.trail.friend.forms = [now, now, now];
  const { ctx, page, errors } = await open(seed);
  page.setDefaultTimeout(6000);
  await page.setViewportSize({ width: 320, height: 660 });
  await page.click('.campBtn');
  await page.click('[data-looks]');
  assert.equal(await page.locator('[data-look]').count(), 4);
  assert.equal(await page.locator('.lookRow > span').count(), 1);
  assert.equal(await page.locator('.companionSheet .sheet').evaluate(el => el.scrollWidth > el.clientWidth), false);
  await page.click('[data-look="1"]');
  assert.equal(await page.getAttribute('[data-look="1"]', 'aria-pressed'), 'true');
  assert.ok(await page.isVisible('.campActor .pal-kingfisher.look1'));
  await page.click('[data-back]');
  await page.click('[data-evolve]');
  assert.ok(await page.isVisible('.campActor .look5'));
  await page.click('[data-back]');
  assert.ok(await page.isVisible('.campActor .look1'));
  assert.match(await page.textContent('.campHeading'), /Celestial Reed/);
  assert.ok(await page.isVisible('.campAurora'));
  assert.match(await page.textContent('[data-hunt]'), /2 left/);
  await page.reload();
  await page.waitForSelector('.campBtn .look1');
  assert.ok(await page.isVisible('.trailFriend .look1'));
  const S = await stored(page);
  assert.equal(S.trail.friend.forms.length, 4);
  assert.equal(S.trail.friend.look, 1);
  await page.click('.trailBtn');
  await page.waitForSelector('.bondRow .look1');
  await page.click('[data-camp]');
  await page.click('[data-looks]');
  await page.click('[data-look="5"]');
  assert.ok(await page.isVisible('.campActor .look5'));
  assert.equal((await stored(page)).trail.friend.look, undefined);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Camp remembers a snack and communicates play, petting and rest with motion reduced', async () => {
  const { newForest } = await import('../../web/js/state.js');
  const { addDays } = await import('../../web/js/util.js');
  const now = Date.now(), seed = newForest({ starter: 'marten', now });
  seed.trail.friend.touches = { pet: addDays(now, -6), feed: addDays(now, -5) };
  const { ctx, page, errors } = await open(seed);
  page.setDefaultTimeout(6000);
  await page.click('.campBtn');
  await page.waitForSelector('.campActor .gift-feed');
  assert.match(await page.textContent('.campSay'), /berry/);
  assert.equal(await page.locator('[data-looks]').count(), 0);
  await page.click('.careRow [data-care="play"]');
  assert.equal(await page.locator('.palGift').count(), 0);
  assert.ok(await page.isVisible('.campActor .delighted'));
  assert.equal(await page.locator('.campActor .campEye:visible').count(), 1);
  await page.click('.pat');
  assert.equal(await page.locator('.campActor .campLid:visible').count(), 2);
  await page.click('.careRow [data-care="rest"]');
  assert.equal(await page.locator('.campActor .dreamLid:visible').count(), 2);
  await page.reload();
  await page.click('.campBtn');
  assert.equal(await page.locator('.palGift').count(), 0);
  assert.deepEqual((await stored(page)).txns, []);
  assert.deepEqual(errors, []);
  await ctx.close();
});

async function matchPairs(page) {
  for (let step=0;step<6 && await page.locator('[data-d-hint]').count();step++) {
    await page.click('[data-d-hint]');
    const targets=await page.locator('.hinted').evaluateAll(cards=>cards.map(b=>b.dataset.card));
    assert.equal(targets.length,2);
    for (const index of targets) await page.click('[data-card="'+index+'"]');
  }
}

test('Dream Hollow practice at 320px leaves the ledger, chapter and collection unchanged', async () => {
  const { ctx, page, errors } = await open();
  page.setDefaultTimeout(5500);
  await page.setViewportSize({width:320,height:660});
  await startOwnForest(page);
  const before=await stored(page);
  await page.click('#firstMore summary');
  await page.click('.journeys .dreamBtn');
  await page.click('[data-d-practice]');
  assert.equal(await page.locator('.dreamTiles button').count(),6);
  assert.equal(await page.locator('.dreamSheet .sheet').evaluate(el=>el.scrollWidth>el.clientWidth),false);
  await matchPairs(page);
  assert.match(await page.textContent('.dreamSheet h2'),/All pairs/);
  await page.click('[data-d-home]');
  await page.click('[data-d-book]');
  assert.equal(await page.locator('.dFriends button').count(),0);
  const after=await stored(page);
  assert.deepEqual(after.trail,before.trail);
  assert.deepEqual(after.txns,before.txns);
  assert.deepEqual(errors,[]);
  await ctx.close();
});

test('Dream Hollow upgrades, resumes a card and a meeting, plays the song and invites a guest', async () => {
  const { newForest } = await import('../../web/js/state.js');
  const now=Date.now(), seed=newForest({starter:'marten',now});
  seed.txns.push({id:'real',ts:now,type:'expense',category:'Food',amount:40});
  delete seed.trail.dream;
  const { ctx, page, errors }=await open(seed);
  page.setDefaultTimeout(6500);
  await page.click('.journeys .dreamBtn');
  await page.click('[data-card="0"]');
  const prior=(await stored(page)).trail.dream.run;
  assert.deepEqual(prior.turned,[0]);
  await page.reload();
  await page.click('.journeys .dreamBtn');
  assert.deepEqual((await stored(page)).trail.dream.run,prior);
  assert.equal(await page.locator('.dreamTiles .up').count(),1);
  await matchPairs(page);
  await page.waitForSelector('[data-d-answer="1"]');
  const friend=await page.textContent('.dreamSheet h2');
  await page.reload();
  await page.click('.journeys .dreamBtn');
  assert.equal(await page.textContent('.dreamSheet h2'),friend);
  await page.click('[data-d-answer="1"]');
  await countNotes(page);
  await page.click('[data-d-listen]');
  assert.equal(await page.evaluate(()=>window.notes),3);
  await page.click('.dreamSheet .x');
  await page.click('.campBtn');
  assert.ok(await page.isVisible('.campGuest .pet'+prior.id));
  await page.click('.careRow [data-care="rest"]');
  assert.equal(await page.locator('.campGuest .dLash:visible').count(),2);
  await page.click('.companionSheet .dreamBtn');
  await page.click('[data-d-book]');
  await page.click('[data-d-pet]');
  await page.click('[data-d-invite]');
  const after=await stored(page);
  assert.equal(after.trail.dream.active,null);
  assert.deepEqual(after.trail.dream.friends,[{id:prior.id,choice:1}]);
  assert.deepEqual(after.txns,seed.txns);
  assert.equal(after.trail.count,0);
  assert.deepEqual(errors,[]);
  await ctx.close();
});

test('Dream Hollow can replay the original six notes in an encore with sound muted', async () => {
  const {newForest}=await import('../../web/js/state.js');
  const seed=newForest({starter:'pika',now:Date.now()});
  seed.settings.sound=false;
  const d=seed.trail.dream;
  d.friends=Array.from({length:6},(_,id)=>({id,choice:id%2}));
  d.song=[{id:2,choice:1}];
  d.count=7;
  const {ctx,page,errors}=await open(seed);
  page.setDefaultTimeout(5500);
  await countNotes(page);
  await page.click('.journeys .dreamBtn');
  await page.click('[data-d-book]');
  await page.click('.dFirst summary');
  assert.equal(await page.locator('.dFirst .hasNote').count(),6);
  await page.click('[data-d-listen="first"]');
  assert.match(await page.textContent('.dFirst .dCaption'),/Sound is off/);
  assert.equal(await page.evaluate(()=>window.notes),0);
  assert.deepEqual((await stored(page)).trail.dream,d);
  assert.deepEqual(errors,[]);
  await ctx.close();
});

async function connectRails(page) {
  for (let i=0;i<25 && await page.isDisabled('[data-depart]');i++)
    await page.click('[data-rail-hint]');
  assert.ok(await page.isEnabled('[data-depart]'));
  assert.match(await page.textContent('.railStatus'), /connected/);
}

test('Canopy Express practice at 320px is playable before logging and leaves the forest untouched', async () => {
  const {ctx,page,errors}=await open();
  page.setDefaultTimeout(6000);
  await page.setViewportSize({width:320,height:670});
  await startOwnForest(page);
  const before=await stored(page);
  await page.click('#firstMore summary');
  await page.click('.expressBtn');
  await page.click('[data-ex-practice]');
  assert.equal(await page.locator('.expressSheet .sheet').evaluate(el=>el.scrollWidth>el.clientWidth),false);
  assert.ok(await page.isDisabled('[data-depart]'));
  const tile=page.locator('[data-rail]').first();
  const start=await tile.getAttribute('aria-label');
  await tile.click();
  assert.notEqual(await tile.getAttribute('aria-label'),start);
  await page.click('[data-rail-reset]');
  assert.equal(await tile.getAttribute('aria-label'),start);
  await connectRails(page);
  assert.equal(await page.locator('.railOverlay animateMotion').count(),0);
  await page.click('[data-depart]');
  assert.match(await page.textContent('.expressSheet h2'),/whistle/);
  const after=await stored(page);
  assert.deepEqual(after.trail,before.trail);
  assert.deepEqual(after.txns,before.txns);
  assert.deepEqual(errors,[]);
  await ctx.close();
});

test('Canopy Express upgrades 1.5, resumes rails and arrivals, remembers a passenger and a savings date', async () => {
  const {newForest}=await import('../../web/js/state.js');
  const now=Date.now(),seed=newForest({now,starter:'pika',goalTarget:10000});
  delete seed.trail.express;
  seed.txns.push({id:'real',ts:now,type:'expense',category:'Food',amount:40});
  seed.settings.sound=false;
  const {ctx,page,errors}=await open(seed);
  page.setDefaultTimeout(6500);
  await page.click('.planBtn');
  assert.ok(await page.isDisabled('[data-ex-date]'));
  await page.click('[data-days="90"]');
  assert.match(await page.textContent('[data-ex-rate]'), /13 weeks/);
  const key=await page.inputValue('[data-due]');
  await page.click('[data-ex-date]');
  await page.click('[data-ex-home]');
  await page.click('[data-ex-start]');
  await page.click('[data-rail-hint]');
  const prior=(await stored(page)).trail.express;
  assert.ok(prior.run);
  assert.equal(prior.date,key);
  await page.reload();
  await countNotes(page);
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.click('.expressBtn');
  await page.click('[data-ex-start]');
  assert.deepEqual((await stored(page)).trail.express,prior);
  await connectRails(page);
  assert.equal(await page.locator('.railOverlay animateMotion').count(),1);
  await page.click('[data-depart]');
  assert.equal(await page.evaluate(()=>window.notes),0);
  const passenger=await page.textContent('.expressSheet h2');
  await page.reload();
  await page.click('.expressBtn');
  await page.click('[data-ex-start]');
  assert.equal(await page.textContent('.expressSheet h2'),passenger);
  await page.click('[data-ex-choice="1"]');
  await page.click('[data-ex-book]');
  await page.click('[data-ex-pass="0"]');
  assert.equal(await page.textContent('.expressSheet h2'),passenger);
  await page.click('[data-ex-guest]');
  assert.equal((await stored(page)).trail.express.guest,null);
  await page.click('[data-ex-guest]');
  await page.click('[data-ex-home]');
  await page.click('.exMeta [data-ex-plan]');
  assert.equal(await page.inputValue('[data-due]'),key);
  await page.click('[data-ex-clear]');
  const after=await stored(page);
  assert.deepEqual(after.txns,seed.txns);
  assert.equal(after.trail.express.date,'');
  assert.equal(after.trail.express.guest,prior.run.id);
  assert.deepEqual(after.trail.express.first,[{id:prior.run.id,choice:1}]);
  assert.equal(after.trail.count,0);
  assert.deepEqual(errors,[]);
  await ctx.close();
});

test('Canopy Express connects the Lookout, savings entry, current balance and first ticket',async()=>{
  const {newForest}=await import('../../web/js/state.js');
  const seed=newForest({starter:'kingfisher',now:Date.now(),goalTarget:10000});
  const {ctx,page,errors}=await open(seed);
  page.setDefaultTimeout(6500);
  await page.click('.tab[data-tab="radio"]');
  async function ask(question,button) {
    await page.fill('#ask',question);
    await page.press('#ask','Enter');
    await page.locator('#msgs .acts').getByRole('button',{name:button,exact:true}).last().click();
  }
  await ask('What is my savings plan?','Savings plan');
  await page.click('[data-days="90"]');
  await page.click('[data-ex-date]');
  assert.deepEqual((await stored(page)).txns,[]);
  await page.click('[data-ex-add]');
  await page.fill('#qin','500');
  await page.click('#qgo');
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('timberline.v2')).txns.length===1);
  const after=await stored(page);
  assert.equal(after.txns[0].type,'saving');
  assert.equal(after.txns[0].amount,500);
  await ask('How do I catch the train?','Canopy Express');
  assert.equal(await page.textContent('.expressSheet h2'),'Honeyfield');
  assert.ok(await page.isEnabled('[data-ex-start]'));
  await page.click('.exMeta [data-ex-plan]');
  assert.match(await page.textContent('.exBudget'),/5%.*500 saved/s);
  assert.match(await page.textContent('[data-ex-rate]'),/730\.77 per week/);
  assert.deepEqual((await stored(page)).txns,after.txns);
  assert.deepEqual(errors,[]);
  await ctx.close();
});

test('Quiet start protects the personal ledger during a demo and introduces features gradually',async()=>{
  const {ctx,page,errors}=await open();
  page.setDefaultTimeout(9500);
  await startOwnForest(page);
  assert.ok(await page.isHidden('.expressBtn'));
  assert.ok(await page.isVisible('.firstTask'));
  await page.click('[data-act="log"]');
  await page.fill('#qin','42 lunch');
  await page.click('#qgo');
  assert.ok(await page.isVisible('.trailBtn'));
  assert.ok(await page.isHidden('.roadBtn'));
  const personal=await stored(page);
  await page.click('#gearBtn');
  await page.click('[data-demo="growing"],[data-demo="demo"]');
  await page.click('#repGo');
  assert.deepEqual((await stored(page)).txns,personal.txns);
  await page.click('[data-act=own]');
  assert.deepEqual((await stored(page)).txns,personal.txns);
  assert.ok(await page.isVisible('.trailBtn'));
  assert.deepEqual(errors,[]);
  await ctx.close();
});

test('Quiet start warns on storage failure and retries an expense exactly once',async()=>{
  const {ctx,page,errors}=await open();
  page.setDefaultTimeout(9000);
  await startOwnForest(page);
  await page.evaluate(()=>{
    window.put=Storage.prototype.setItem;
    Storage.prototype.setItem=()=>{throw new DOMException('full','QuotaExceededError')};
  });
  await page.click('[data-act="log"]');
  await page.fill('#qin','80 tea');
  await page.click('#qgo');
  await page.waitForSelector('.unsaved');
  assert.equal((await stored(page)).txns.length,0);
  assert.equal(await page.isVisible('#toast.show'),false);
  await page.evaluate(()=>{Storage.prototype.setItem=window.put;});
  await page.click('.unsaved .pri');
  await page.waitForSelector('.unsaved',{state:'hidden'});
  await page.reload();
  assert.deepEqual((await stored(page)).txns.map(t=>t.amount),[80]);
  assert.deepEqual(errors,[]);
  await ctx.close();
});

test('Quiet start exports an encrypted file, refuses an incorrect password and restores on another device',async()=>{
  const {ctx,page,errors}=await open();
  page.setDefaultTimeout(12000);
  await startOwnForest(page);
  await page.click('#plusBtn');
  await page.fill('#qin','57 museum');
  await page.click('#qgo');
  await page.click('#gearBtn');
  await page.click('#sExp');
  const password='long test sentence 77';
  await page.fill('#backupPass',password);
  await page.fill('#backupAgain','wrong');
  await page.click('#backupGo');
  assert.match(await page.textContent('#backupError'),/match/);
  await page.fill('#backupAgain',password);
  const download=page.waitForEvent('download');
  await page.click('#backupGo');
  const buffer=await readFile(await (await download).path());
  assert.doesNotMatch(buffer.toString(),/museum|marten/);
  const next=await open();
  next.page.setDefaultTimeout(10000);
  const chooser=next.page.waitForEvent('filechooser');
  await next.page.click('#obRestore');
  await (await chooser).setFiles({name:'private.json',mimeType:'application/json',buffer});
  await next.page.fill('#backupPass','oops');
  await next.page.click('#backupGo');
  await next.page.waitForSelector('#backupError:text("Check your password")');
  assert.equal(await stored(next.page),null);
  await next.page.fill('#backupPass',password);
  await next.page.click('#backupGo');
  await next.page.click('[data-c="yes"]');
  await next.page.waitForSelector('.campBtn');
  assert.deepEqual((await stored(next.page)).txns,(await stored(page)).txns);
  assert.deepEqual([...errors,...next.errors],[]);
  await ctx.close();
  await next.ctx.close();
});

test('Quiet start hides private bank text, keeps the amount and leaves confirmation to the user',async()=>{
  const {ctx,page,errors}=await open();
  page.setDefaultTimeout(10000);
  await startOwnForest(page);
  await page.click('.tab[data-tab="radio"]');
  await page.fill('#ask','Rs 1,250 debited from a/c XX1234 to VPA swiggy@icici on 12-12');
  await page.press('#ask','Enter');
  await page.waitForSelector('#msgs .acts button:text("Log it")');
  const s=await stored(page);
  assert.equal(s.txns.length,0);
  assert.doesNotMatch(JSON.stringify(s),/XX1234|swiggy@icici/i);
  await page.click('#msgs .acts button:text("Log it")');
  assert.equal((await stored(page)).txns[0].amount,1250);
  assert.deepEqual(errors,[]);
  await ctx.close();
});

test('Quiet start labels a skipped budget and respects the Android privacy controls',async()=>{
  const {ctx,page,errors}=await open();
  page.setDefaultTimeout(10000);
  await page.setViewportSize({width:320,height:640});
  await page.evaluate(()=>{
    let lock=false,screens=false;
    window.TimberlineNative={
      lockEnabled:()=>lock, screensPrivate:()=>screens,
      changeLock:on=>{lock=on;window.TimberlineBridge.onPrivacy()},
      changeScreens:on=>{screens=on;window.TimberlineBridge.onPrivacy()},
    };
  });
  await page.click('#obStart');
  await page.click('[data-starter="pika"]');
  await page.click('[data-join]');
  await page.click('#obLater');
  await page.click('.exampleBudget');
  await page.click('#sLock');
  assert.equal(await page.getAttribute('#sLock','aria-checked'),'true');
  assert.ok(await page.isDisabled('#sScreens'));
  await page.click('#sLock');
  await page.click('#sScreens');
  assert.equal(await page.getAttribute('#sScreens','aria-checked'),'true');
  await page.fill('#sBudget','24000');
  await page.click('#sSave');
  assert.equal((await stored(page)).view.estimate,false);
  assert.deepEqual(errors,[]);
  await ctx.close();
});

test('Wishing Tree on a small phone, a nickname, one leaf and a price check', async () => {
  const {ctx,page,errors}=await open();
  try {
    page.setDefaultTimeout(8000);
    await page.setViewportSize({width:320,height:640});
    await page.click('#obStart');
    await page.click('[data-starter=pika]');
    await page.click('[data-join]');
    await page.click('#obName');
    await page.fill('#friendName','Mango');
    await page.click('#keepName');
    await page.fill('#obBudget','30000');
    await page.click('#obGo');
    await page.click('[data-act=log]');
    await page.fill('#qin','50 tea');
    await page.click('#qgo');
    await page.click('[data-act=trial]');
    const before=await stored(page);
    await page.click('[data-price="250"]');
    assert.match(await page.textContent('.trialCard'),/left today/);
    await page.fill('[data-trial]','40000');
    assert.match(await page.textContent('.trialCard'),/over today/);
    await page.fill('[data-trial]','-10');
    assert.match(await page.textContent('.trialCard'),/positive/);
    await page.click('[data-trial-end]');
    assert.deepEqual(await stored(page),before);
    await page.click('.wishBtn');
    assert.match(await page.textContent('.wishLine'),/Mango/);
    await page.click('[data-leaf="1"]');
    assert.equal(await page.locator('[data-leaf-view]:enabled').count(),1);
    await page.click('[data-leaf-close]');
    await page.reload();
    await page.click('.campBtn');
    await page.click('[data-rename]');
    await page.fill('#friendName','Chai');
    await page.click('#keepName');
    await page.waitForSelector('.companionSheet h2:has-text("Chai")');
    const state=await stored(page);
    assert.equal(state.trail.friend.nickname,'Chai');
    assert.deepEqual(state.trail.friend.leaves,[1]);
    assert.deepEqual(state.txns,before.txns);
    assert.deepEqual(errors,[]);
  } finally { await ctx.close(); }
});

test('Wishing Tree past visits unlock in sequence, then the visitor stays at camp', async () => {
  const {newForest}=await import('../../web/js/state.js');
  const now=Date.now(), seed=newForest({now,starter:'marten',budget:30000});
  seed.txns.push({id:'real',ts:now,type:'expense',category:'Food',amount:40});
  seed.visitDays=Array.from({length:7},(_,i)=>new Date().setHours(-48*(6-i),0,0,0));
  seed.settings.sound=false;
  const {ctx,page,errors}=await open(seed);
  try {
    page.setDefaultTimeout(8000);
    await page.click('.wishBtn');
    const picks=[1,0,2,1,2,0,1];
    for (const [i,k] of picks.entries()) {
      assert.equal(await page.locator('[data-leaf-view]:enabled').count(),i+1);
      await page.click(`[data-page="${i}"][data-leaf="${k}"]`);
      if (i<6) await page.click('.wishSheet .btn.pri');
    }
    assert.match(await page.textContent('.wishFriend'),/Clover/);
    await page.click('[data-leaf-view="1"]');
    assert.match(await page.textContent('.wishLine'),/leaf flute/);
    assert.equal(await page.locator('[data-leaf]').count(),0);
    await page.reload();
    await page.click('.campBtn');
    await page.waitForSelector('.treeGuest');
    const state=await stored(page);
    assert.deepEqual(state.trail.friend.leaves,picks);
    assert.deepEqual(state.txns,seed.txns);
    assert.deepEqual(errors,[]);
  } finally { await ctx.close(); }
});

test('Star Ferry saves a puzzle and meeting, takes a small target and leaves practice out of the ledger',async()=>{
  const {newForest}=await import('../../web/js/state.js');
  const now=Date.now(),seed=newForest({starter:'pika',now,budget:30000});
  seed.settings.sound=false;
  seed.trail.friend.leaves=[2,2,1,0,0,1,2];
  seed.txns.push({id:'meal',amount:50,ts:now,category:'Food',type:'expense'});
  const {ctx,page,errors}=await open(seed);
  try {
    page.setDefaultTimeout(10000);
    await page.setViewportSize({width:320,height:640});
    const tap=key=>page.click('[data-ferry-'+key+']');
    const hint=async()=>{await tap('help');await page.click('.litHint');};
    const solve=async()=>{
      for(let i=0;i<10 && await page.locator('[data-ferry-help]').count();i++) await hint();
    };
    await page.click('.ferryBtn');
    await tap('tree');
    await page.click('[data-open-ferry]');
    await page.waitForTimeout(370);
    await tap('practice');await solve();await tap('dock');
    assert.equal((await stored(page)).trail.ferry,undefined);
    await tap('sail');await hint();
    const run=(await stored(page)).trail.ferry.run;
    await page.reload();await page.click('.ferryBtn');await tap('sail');
    assert.deepEqual((await stored(page)).trail.ferry.run,run);
    await solve();
    const friend=await page.textContent('.ferrySheet h2');
    assert.match(friend,/Meet /);
    await page.reload();await page.click('.ferryBtn');await tap('sail');
    assert.equal(await page.textContent('.ferrySheet h2'),friend);
    await tap('choice="1"');await tap('dock');
    await tap('album');await tap('card="'+run.id+'"');
    assert.match(await page.textContent('.ferrySheet'),/Already on board/);
    await tap('album');await tap('dock');await tap('edit');
    await page.fill('[data-ferry-input]','-1');await tap('set');
    assert.match(await page.textContent('[data-ferry-error]'),/positive/);
    await page.fill('[data-ferry-input]','25');await tap('set');
    assert.match(await page.textContent('.ferryGoal'),/₹25/);
    assert.equal(await page.locator('[data-ferry-sail]').count(),0);
    assert.deepEqual((await stored(page)).txns,seed.txns);
    await page.click('.ferrySheet .x');await page.click('#plusBtn');
    await page.fill('#qin','25 saved');await page.click('#qgo');
    await page.click('.ferryBtn');await tap('sail');
    assert.equal(await page.locator('[data-lamp]').count(),9);
    const s=await stored(page);
    assert.equal(s.txns.length,2);
    assert.equal(s.trail.ferry.n,1);
    assert.notEqual(s.trail.ferry.run.id,run.id);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    assert.deepEqual(errors,[]);
  }finally{await ctx.close();}
});

test('Cozy Cabin on a small phone previews a locked view, saves a parcel and opens a private weekly letter',async()=>{
  const {ctx,page,errors}=await open();
  try{
    page.setDefaultTimeout(11000);
    await page.setViewportSize({width:320,height:640});
    await startOwnForest(page);
    assert.equal(await page.locator('.cabinBtn').count(),0);
    await page.click('#plusBtn');await page.fill('#qin','75 tea');await page.click('#qgo');
    await page.click('.campBtn');await page.click('.companionSheet .cabinBtn');
    const press=key=>page.click('[data-cb-'+key+']');
    await press('slot="0"');await press('option="3"');
    assert.match(await page.textContent('.cbTalk'),/Locked preview/);
    assert.equal(await page.locator('[data-cb-apply]').count(),0);
    assert.equal((await stored(page)).trail.cabin,undefined);
    await press('home');await page.click('.cbParcel');
    await press('unpack="0"');await press('pair');
    const room=(await stored(page)).trail.cabin;
    assert.deepEqual(room.items,[0,1,1,0]);
    await press('week');
    await press('day="6"');
    assert.match(await page.textContent('.cbDay'),/₹75 spent/);
    await press('day="5"');
    assert.match(await page.textContent('.cbDay'),/No entries/);
    await page.reload();await page.click('.cabinBtn');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    assert.deepEqual((await stored(page)).trail.cabin,room);
    await page.click('.cbSheet .x');await page.click('.tab[data-tab=ledger]');await page.click('[data-week-letter]');
    assert.match(await page.textContent('.cbTotals'),/₹75/);
    assert.equal((await stored(page)).txns.length,1);
    assert.deepEqual(errors,[]);
  }finally{await ctx.close();}
});

test('Cozy Cabin invites an island friend and remembers the guest after a restart',async()=>{
  const {newForest}=await import('../../web/js/state.js');
  const now=Date.now(),s=newForest({starter:'pika',now});
  s.settings.sound=false;
  s.txns.push({id:'saved',type:'saving',category:'Savings',ts:now,amount:50});
  s.trail.friend.leaves=[0,0,0,1,1,2,2];
  s.trail.ferry={n:1,since:now,goal:10000,run:null,round:[[3,0]],first:[[3,0]],pin:3};
  const {ctx,page,errors}=await open(s);
  try{
    page.setDefaultTimeout(12000);
    await page.click('.cabinBtn');await page.click('[data-cb-guests]');
    assert.equal(await page.locator('[data-cb-invite]').count(),2);
    await page.click('[data-cb-invite="3"]');
    await page.reload();await page.click('.cabinBtn');
    assert.match(await page.textContent('.cbTalk'),/Peach/);
    const state=await stored(page);
    assert.deepEqual(state.trail.ferry,s.trail.ferry);
    assert.deepEqual(state.txns,s.txns);
    assert.deepEqual(errors,[]);
  }finally{await ctx.close();}
});

test('Pocket Gardens creates a goal, logs once, saves the meeting and keeps a guest through corrections',async()=>{
  const {ctx,page,errors}=await open();
  try{
    await page.setViewportSize({width:320,height:640});
    page.setDefaultTimeout(12000);
    await startOwnForest(page);
    const tap=key=>page.click('[data-pg-'+key+']');
    const ledger=()=>page.click('.tab[data-tab=ledger]');
    await ledger();await page.click('#ledger .pgEntry');await tap('new');
    await page.fill('[data-pg-name]','New bike');
    await page.fill('[data-pg-target]','-1');await tap('save');
    assert.match(await page.textContent('[data-pg-error]'),/positive/);
    await page.fill('[data-pg-target]','250');await tap('seed="1"');await tap('save');
    const bed=(await stored(page)).trail.garden.beds[0];
    await tap('log');
    await page.fill('#qin','250');
    assert.equal(await page.inputValue('[data-pocket]'),bed.id);
    await page.click('#qgo');
    await page.waitForSelector('#ledger [data-tx]');
    let s=await stored(page);
    assert.equal(s.txns.length,1);
    assert.equal(s.txns[0].pocket,bed.id);
    assert.equal(s.txns[0].type,'saving');
    await page.click('#ledger .pgEntry');await tap('bed');await tap('meet');await tap('choose="1"');
    assert.match(await page.textContent('.pgSheet h2'),/Lumi/);
    await page.reload();await page.click('.tab[data-tab=forest]');
    await page.click('.campBtn');await page.click('.companionSheet .cabinBtn');
    await page.click('[data-cb-guests]');await page.click('[data-cb-invite="11"]');
    await page.reload();await ledger();await page.click('#ledger [data-tx]');
    await page.fill('#eAmt','100');await page.click('#eSave');
    await page.click('#ledger .pgEntry');await tap('bed');
    assert.match(await page.textContent('.pgBalance'),/₹100 of ₹250/);
    assert.equal(await page.locator('[data-pg-meet]').count(),0);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await tap('edit');await tap('retire');await page.click('[data-c=yes]');
    s=await stored(page);
    assert.equal(s.trail.cabin.guest,11);
    assert.deepEqual(s.trail.garden.friends,[null,1,null]);
    assert.deepEqual(s.trail.garden.beds,[]);
    assert.equal(s.txns.length,1);assert.equal(s.txns[0].amount,100);
    assert.equal(s.txns[0].pocket,undefined);
    assert.deepEqual(errors,[]);
  }finally{await ctx.close();}
});

test('Pocket Gardens assigns a past saving and moves it to another flower without duplicating the entry',async()=>{
  const {newForest}=await import('../../web/js/state.js');
  const {plant}=await import('../../web/js/garden.js');
  const now=Date.now(),seed=newForest({now,starter:'marten'});
  seed.settings.sound=false;seed.currency='USD';
  seed.txns.push({id:'old',ts:now-20,amount:50.01,type:'saving',category:'Savings',note:'Tin'});
  const first=plant(seed,'Books','2',0).bed,second=plant(seed,'Skates','100',2).bed;
  const {ctx,page,errors}=await open(seed);
  try{
    page.setDefaultTimeout(10000);
    await page.click('#forest .pgEntry');
    await page.click('[data-pg-bed="'+first.id+'"]');
    await page.click('[data-pg-assign]');await page.click('[data-pg-txn="old"]');
    assert.match(await page.textContent('.pgMeta'),/Sprout/);
    await page.click('.pgSheet .x');
    await page.click('.tab[data-tab=ledger]');
    await page.click('#ledger [data-tx=old]');
    await page.selectOption('[data-pocket]',second.id);
    await page.click('#eSave');
    assert.deepEqual((await stored(page)).txns,[{...seed.txns[0],pocket:second.id}]);
    await page.click('#ledger [data-tx=old]');
    await page.click('.chip[data-c=Food]');
    assert.equal(await page.isVisible('[data-pocket]'),false);
    await page.click('#eSave');
    assert.equal((await stored(page)).txns[0].pocket,undefined);
    assert.deepEqual(errors,[]);
  }finally{await ctx.close();}
});
