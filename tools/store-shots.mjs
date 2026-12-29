// Retakes the Play Store images from the real app with sample data: npm run store:shots
// Writes store/screenshots/*.png (1080x1920, captioned) and store/graphics/feature-graphic-1024x500.png.
import { fileURLToPath } from 'node:url';
import { start } from '../tests/e2e/server.mjs';

const OUT = fileURLToPath(new URL('../store/', import.meta.url)), only = process.argv[2];

const sample = async () => {
  const st = await import('/js/store.js'), u = await import('/js/util.js'), g0 = await import('/js/game.js'), R = await import('/js/rules.js'), t = u.dayOf(), S = st.fresh(Date.now() - 40 * 864e5);
  const g = st.newGoal({ name: 'Emergency fund', target: 50000, by: u.addDays(t, 120), base: 4000, createdAt: Date.now() - 40 * 864e5 });
  Object.assign(S, { goals: [g], goalId: g.id, budget: 15000, setup: true, tour: -1, regions: 1 });
  const cats = ['Food', 'Transit', 'Food', 'Shopping', 'Fun', 'Food', 'Health'], notes = ['Groceries', 'Metro card', 'Lunch', 'Socks', 'Movie', 'Chai', 'Pharmacy'];
  for (let i = 39; i > 0; i--) {
    const day = u.addDays(t, -i); st.addEntry(S, { type: 'spend', amount: 150 + (i * 97) % 280, cat: cats[i % 7], note: notes[i % 7], day });
    if (i % 7 === 0) st.addEntry(S, { type: 'save', amount: 1800 + i * 12, day, note: 'Weekly transfer' });
  }
  st.addWant(S, { name: 'Headphones', amount: 2499, days: 7 }); st.addWant(S, { name: 'Sneakers', amount: 3200, days: 30 });
  S.trees = tl.world.scatter(g0.seedsLeft(S) - 2).map(x => ({ ...x, day: S.startDay })); S.errands = 17; S.met = R.SPECIES.map(x => x.id);
  S.sightings = Object.fromEntries(['hare', 'fox', 'deer', 'owl'].map((k, i) => [k, { first: S.startDay, last: S.startDay, n: 4 - i }])); S.settings.detail = 'high';
  for (let i = 11; i > 0; i--) g0.finishLesson(S, g0.lessonFor(S, u.addDays(t, -i)).id, true, u.addDays(t, -i));
  for (const [i, [name, amount]] of [['Air fryer', 6999], ['Third pair of boots', 3499], ['Smart lamp', 1899], ['Desk toy', 749], ['Hoodie', 1299], ['Speaker', 2799], ['Backpack', 2199], ['Blender', 3299], ['Watch strap', 899], ['Mug set', 650], ['Tripod', 1150]].entries()) { const w = st.addWant(S, { name, amount, days: 0, pull: ['sale', 'ends', 'few'][i % 3] }); w.state = 'passed'; w.doneDay = u.addDays(t, -i * 3); }
  S.checks = { n: 24, saw: { oldprice: 9, charm: 7, lowstock: 5, countdown: 4, popular: 3 } }; S.story = { n: 7, day: u.addDays(t, -1) };
  S.seen.wide = S.seen.six = true; tl.replaceState(S); document.querySelector('#radio').hidden = true;
};

const app = await start();
async function phone() { const p = await app.page({ seed: sample, view: { viewport: { width: 432, height: 768 }, deviceScaleFactor: 2.5 } }); await quiet(p); return p; }
const quiet = p => p.evaluate(() => { for (const q of ['#radio', '#toast']) document.querySelector(q).hidden = true; });
const run = (p, f, ...a) => p.evaluate(f, a);
const at = (p, hour, x, z, h, n = 60) => run(p, ([H, X, Z, A, N]) => { tl.world.hour(H); tl.world.debug.place(X, Z, A); tl.world.debug.step(N); }, hour, x, z, h, n);
// Each shot sits in a phone frame under one plain line saying what it shows.
const CAPS = {
  '01-check': ['Check a price before you pay', 'Paste an offer. See what it costs in days.'], '02-tricks': ['Spot the words that sell', 'Every trick gets a name and an answer.'],
  '03-lantern': ['Leave it, light a lantern', 'One for each thing you talked yourself out of.'], '04-valley': ['Five minutes a day', 'One next step. Then it says you are done.'],
  '05-silas': ['Learn the tricks by playing', 'A new offer from Silas each day.'], '06-beacon': ['Save, and light the way up', 'Four beacons between you and your goal.'],
  '07-lesson': ['42 money ideas you play', 'The name comes after the game.'], '08-money': ['One number for today', 'No account. Nothing leaves your phone.'],
};
const snap = async (p, n, still) => {
  if (!still) await quiet(p); await p.waitForTimeout(700); const img = (await p.screenshot()).toString('base64'), f = await p.context().newPage(); await f.goto(p.url().replace(/(index|valley).*/, 'css/app.css')); await f.setContent('<link rel="stylesheet" href="/css/app.css"><body></body>'); await f.waitForTimeout(200);
  await f.evaluate(([img, a, b]) => { document.body.innerHTML = `<div style="position:fixed;inset:0;z-index:99;background:#17302b;color:#fffdf6;font-family:Barlow;text-align:center;overflow:hidden"><h1 style="font-size:31px;line-height:1.1;margin:34px 18px 8px">${a}</h1><p style="font-size:18px;margin:0;color:#c9d6cf">${b}</p><img style="display:block;width:356px;margin:26px auto 0;border-radius:30px;border:6px solid #0d1f1b" src="data:image/png;base64,${img}"></div>`; return Promise.all([document.fonts.load('700 31px Barlow'), document.fonts.load('400 18px Barlow'), document.querySelector('img').decode()]).then(() => 1); }, [img, ...CAPS[n]]);
  await f.waitForTimeout(200); await f.screenshot({ path: `${OUT}screenshots/${n}.png` }); await f.close(); console.log(n);
};
const lit = p => p.evaluate(() => { const g = tl.S.goals[0]; g.base += 12000; g.lit = [Date.now() - 9 * 864e5, Date.now() - 2 * 864e5, 0, 0]; tl.S.regions = 3; tl.commit(); });

const check = async (p, t) => { await p.click('#tabs [data-tab=check]'); await p.fill('#ot', t); await p.click('#lp >> text="Check it"'); await p.waitForTimeout(2400); };

const jobs = {
  async check() {
    const p = await phone(); await check(p, 'Trail boots, was ₹6,999, now ₹3,499. Bestseller. Hurry, only 2 left'); await snap(p, '01-check');
    await p.evaluate(() => document.querySelector('.said').scrollIntoView({ block: 'center' })); await p.click('.mk >> nth=3'); await p.evaluate(() => { const a = document.querySelector('#lp'); a.scrollTop = 9999; }); await snap(p, '02-tricks');
    await at(p, 18.2, 0, 21, Math.PI, 5); await p.click('text=Leave it'); await run(p, () => tl.world.debug.step(80)); await snap(p, '03-lantern');
  },
  async valley() {
    const p = await phone(); await at(p, 17.7, 0, 21, Math.PI); await snap(p, '04-valley');
    await p.evaluate(() => { const g = tl.S.goals[0]; g.base = 12000; tl.commit(); }); await p.click('#next[data-k=beacon]'); for (let i = 0; i < 40 && !(await p.locator('#act:has-text("Light the")').count()); i++) await run(p, () => tl.world.debug.step(30));
    await p.evaluate(() => document.querySelector('#act').click()); await run(p, () => tl.world.debug.step(45)); await snap(p, '06-beacon');
  },
  async games() {
    const p = await phone(); await p.evaluate(async () => { const G = await import('/js/games.js'); G.openGame('tricks', 'lowstock'); }); await p.waitForTimeout(900); await snap(p, '05-silas');
    await p.evaluate(() => TimberlineBridge.onBack()); await p.evaluate(async () => (await import('/js/lesson.js')).openLesson('diversify')); await p.click('text=Play'); await p.click('[data-dn="0"]'); await p.click('[data-up="2"]'); await p.waitForTimeout(900); await snap(p, '07-lesson');
    await p.evaluate(() => TimberlineBridge.onBack()); await p.click('#tabs [data-tab=money]'); await snap(p, '08-money');
  },
  async feature() {
    const p = await app.page({ seed: sample, view: { viewport: { width: 1024, height: 500 }, deviceScaleFactor: 1 } });
    await p.evaluate(() => { tl.S.story.n = 12; }); await run(p, () => tl.world.debug.step(300));
    await p.addStyleTag({ content: '#top,#dock,#tabs,#radio,#toast,#act,#goalbar,#stick,#lesson,#compass,.compass{display:none!important}#valley{inset:0!important;max-width:none!important}body,main{max-width:none!important}.fg{position:fixed;inset:0;padding:48px 56px;background:linear-gradient(90deg,#17302be6,#17302b99 32%,#17302b00 56%);z-index:9;color:#fffdf6;font:700 66px/1 Barlow;text-shadow:0 2px 18px #17302b99}.fg p{font:600 25px/1.3 Barlow;margin:12px 0 0;max-width:330px}' });
    await run(p, () => { const d = document.createElement('div'); d.className = 'fg'; d.innerHTML = 'Timberline<p>Check a price before you pay. See what it costs in days of your goal.</p>'; document.body.append(d); dispatchEvent(new Event('resize')); });
    await run(p, () => { tl.world.hour(18.3); const q = tl.world.debug.silas().position; tl.world.debug.place(q.x - 1.2, q.z + 2.6, Math.PI); tl.world.debug.step(8); }); await p.waitForTimeout(900); await p.screenshot({ path: `${OUT}graphics/feature-graphic-1024x500.png` }); console.log('feature');
  },
};
for (const k of only ? [only] : Object.keys(jobs)) await jobs[k]();
await app.stop();
