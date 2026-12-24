// Retakes the Play Store images from the real app with sample data: npm run store:shots
// Writes store/screenshots/*.png (1080x1920) and store/graphics/feature-graphic-1024x500.png.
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
  S.seen.wide = true; tl.replaceState(S); document.querySelector('#radio').hidden = true;
};

const app = await start();
async function phone() { const p = await app.page({ seed: sample, view: { viewport: { width: 432, height: 768 }, deviceScaleFactor: 2.5 } }); await quiet(p); return p; }
const quiet = p => p.evaluate(() => { for (const q of ['#radio', '#toast']) document.querySelector(q).hidden = true; });
const run = (p, f, ...a) => p.evaluate(f, a);
const at = (p, hour, x, z, h, n = 60) => run(p, ([H, X, Z, A, N]) => { tl.world.hour(H); tl.world.debug.place(X, Z, A); tl.world.debug.step(N); }, hour, x, z, h, n);
const snap = async (p, n) => { await quiet(p); await p.waitForTimeout(700); await p.screenshot({ path: `${OUT}screenshots/${n}.png` }); console.log(n); };
const lit = p => p.evaluate(() => { const g = tl.S.goals[0]; g.base += 12000; g.lit = [Date.now() - 9 * 864e5, Date.now() - 2 * 864e5, 0, 0]; tl.S.regions = 3; tl.commit(); });

const jobs = {
  async one() {
    const p = await phone(); await at(p, 17.7, 0, 21, Math.PI); await snap(p, '01-valley');
    await p.click('#call'); for (let i = 0; i < 30 && !(await p.locator('#act:has-text("Light the")').count()); i++) await run(p, () => tl.world.debug.step(30));
    await p.evaluate(() => document.querySelector('#act').click()); await run(p, () => tl.world.debug.step(45)); await snap(p, '03-beacon');
    await p.waitForTimeout(400); await lit(p); await run(p, () => tl.world.debug.step(300)); await at(p, 9.5, 1, -25, Math.PI, 90); await snap(p, '04-lake');
  },
  async two() {
    const p = await phone(); await p.click('[data-step=log]'); await p.fill('#la', '240'); await p.fill('#ln', 'Coffee with Sam'); await p.click('#sheetT'); await snap(p, '05-log'); await p.keyboard.press('Escape');
    await lit(p); await p.click('#tabs [data-tab=goals]'); await snap(p, '06-goal'); await p.click('#tabs [data-tab=money]'); await snap(p, '07-money');
    await p.click('#tabs [data-tab=journal]'); await p.waitForSelector('.sp img'); await snap(p, '08-journal');
  },
  async lesson() {
    const p = await phone(); await p.evaluate(async () => (await import('/js/lesson.js')).openLesson('diversify')); await p.click('text=Play'); await p.click('[data-dn="0"]'); await p.click('[data-up="2"]'); await p.waitForTimeout(900); await snap(p, '02-lesson');
  },
  async feature() {
    const p = await app.page({ seed: sample, view: { viewport: { width: 1024, height: 500 }, deviceScaleFactor: 1 } });
    await lit(p); await run(p, () => tl.world.debug.step(300));
    await p.addStyleTag({ content: '#top,#dock,#tabs,#radio,#toast,#act,#goalbar{display:none!important}#valley{inset:0!important;max-width:none!important}body,main{max-width:none!important}.fg{position:fixed;inset:0;padding:48px 56px;background:linear-gradient(90deg,#17302be6,#17302b99 32%,#17302b00 56%);z-index:9;color:#fffdf6;font:700 66px/1 Barlow;text-shadow:0 2px 18px #17302b99}.fg p{font:600 25px/1.3 Barlow;margin:12px 0 0;max-width:330px}' });
    await run(p, () => { const d = document.createElement('div'); d.className = 'fg'; d.innerHTML = 'Timberline<p>Save for a goal. Learn one new thing about money a day.</p>'; document.body.append(d); dispatchEvent(new Event('resize')); });
    await at(p, 17.6, 1, 21, Math.PI, 60); await p.waitForTimeout(900); await p.screenshot({ path: `${OUT}graphics/feature-graphic-1024x500.png` }); console.log('feature');
  },
};
for (const k of only ? [only] : Object.keys(jobs)) await jobs[k]();
await app.stop();
