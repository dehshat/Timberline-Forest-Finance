// The 9.0 home, clicked through at 390x844: first world, money sheets, worlds, the valley and moving an old save over.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { seeded, start } from './server.mjs';

let app; before(async () => { app = await start(); }); after(() => app.stop());
const flat = { home: true, query: '&flat' };
const begin = async p => { await p.evaluate(async () => { const { forTheme } = await import('/js/engine/blueprint.js'), T = tl; T.do('settings', { currency: 'INR', budget: 3000000 }); T.do('createGoal', { name: 'Kyoto in spring', target: 15000000, saved: 6000000, by: null, world: forTheme('japan', 'Kyoto', 7) }); T.prefs.ready = true; T.prefs.focus = 'home'; T.save(); }); await p.reload(); await p.waitForFunction(() => window.tl?.booted); };
const none = p => assert.deepEqual(p.problems, []);
const text = p => p.evaluate(() => document.body.innerText);
const fits = async p => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'nothing runs off the side');

test('first run: a wish becomes a world', async () => {
  const p = await app.page({ home: true }); await p.waitForSelector('#w'); assert.match(await text(p), /What are you looking forward to\?/);
  await p.fill('#w', 'Two weeks in Japan'); await p.click('[data-a=go]'); await p.waitForSelector('#t'); await fits(p);
  await p.fill('#t', '150000'); await p.fill('#s', '15000'); await p.click('[data-a=ok]');
  await p.waitForFunction(() => tl.view.goals.length === 1 && !tl.prefs.job, null, { timeout: 60000 });
  const g = await p.evaluate(() => tl.view.goals[0]); assert.equal(g.saved, 1500000); assert.equal(g.world.theme, 'japan'); assert.equal(await p.evaluate(() => tl.world.focus), g.id); none(p);
});
test('every money sheet records what it says', async () => {
  const p = await app.page(flat); await begin(p); const add = async (what, amt, then) => { await p.click('#dock [data-a=add]'); await p.click(`dialog [data-a=${what}]`); await p.fill('#amt', amt); await fits(p); if (then) await then(); await p.click('[data-a=ok]'); await p.waitForFunction(() => !document.querySelector('#amt')); };
  await p.click('#dock [data-a=add]'); const acts = await p.$$eval('dialog [data-a]', a => a.map(x => x.dataset.a)); await p.keyboard.press('Escape'); assert.ok(acts.includes('SPEND') && acts.includes('SAVE'), acts.join());
  await add('SPEND', '499.50'); await add('SAVE', '5,000'); const v = await p.evaluate(() => tl.view); assert.equal(v.month.spent, 49950); assert.equal(v.goals[0].saved, 6500000);
  const back = await p.evaluate(() => { const T = tl, e = T.core.run('history', { limit: 1 })[0]; T.do('reverse', { id: e.id }); return T.view.goals[0].saved; }); assert.equal(back, 6000000); none(p);
});
test('a price is weighed against the goal and can be left to wait', async () => {
  const p = await app.page(flat); await begin(p); await p.click('#dock [data-a=add]'); await p.click('[data-a=check]'); await p.fill('#txt', 'Sony headphones M.R.P ₹9,999 now ₹4,999. Only 2 left!'); await p.click('[data-a=ok]');
  await p.waitForFunction(() => /Words doing the selling/.test(document.body.innerText)); assert.match(await text(p), /₹4,999/); none(p);
});
test('records survive closing the app, and unreadable ones are never replaced', async () => {
  const p = await app.page(flat); await begin(p); await p.reload(); await p.waitForFunction(() => window.tl?.booted); assert.equal(await p.evaluate(() => tl.view.goals.length), 1);
  await p.evaluate(() => localStorage.setItem('timberline.core.v1', '{broken')); await p.reload(); await p.waitForFunction(() => /need a look/.test(document.body.innerText)); assert.equal(await p.evaluate(() => localStorage.getItem('timberline.core.v1')), '{broken');
});
test('a version 6 save moves over once, and the old valley follows the new records', async () => {
  const p = await app.page({ seed: seeded }); await p.waitForTimeout(300); const old = await p.evaluate(() => { const { money } = tl; return tl.S.entries.length; }); const url = p.url();
  await p.goto(url.replace('valley.html', 'index.html') + '&flat'); await p.waitForFunction(() => window.tl?.booted); const v = await p.evaluate(() => tl.view); assert.equal(v.goals[0].name, 'Laptop'); assert.equal(v.goals[0].saved, 300000); assert.equal(v.budget, 300000); assert.match(await text(p), /valley has moved/);
  await p.evaluate(() => { tl.do('record', { kind: 'SAVE', amount: 100000, goal: tl.view.goals[0].id }); tl.do('record', { kind: 'SPEND', amount: 7000, cat: 'Food' }); }); await p.goto(url); await p.waitForFunction(() => window.tl?.S?.setup);
  const s = await p.evaluate(async () => { const m = await import('/js/money.js'); return { n: tl.S.entries.length, saved: m.savedFor(tl.S, tl.S.goals[0]), home: !document.querySelector('#homeward').hidden }; }); assert.equal(s.saved, 4000); assert.equal(s.n, old + 2); assert.ok(s.home);
  await p.evaluate(() => tl.show('money')); await p.click('#mlog'); await p.waitForURL(/index\.html/); none(p);
});
test('the world: walk, go inside, arrange, take a postcard', async () => {
  const p = await app.page({ home: true }); await begin(p); await p.click('#tools [data-a=walk]'); await p.waitForFunction(() => tl.world.mode === 'walk'); const a = await p.evaluate(() => ({ ...tl.world.me })); await p.evaluate(() => { tl.world.stick(0, -1); for (let i = 0; i < 20; i++) tl.world.step(0.05); tl.world.stick(0, 0); }); const b = await p.evaluate(() => ({ ...tl.world.me })); assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 0.5, 'the walker moved');
  await p.evaluate(() => tl.go('inside')); await p.waitForFunction(() => tl.world.focus === 'inside'); await p.evaluate(() => tl.go('home')); const id = await p.evaluate(() => tl.view.goals[0].id); await p.evaluate(g => tl.go('goal', g), id); await p.click('#tools [data-a=dec]'); await p.click('[data-add=waterfall]'); await p.click('[data-a=put]'); await p.click('#scene [data-a=x]'); assert.ok(await p.evaluate(() => JSON.stringify(tl.view.goals[0].world).includes('waterfall')));
  await p.click('#tools [data-a=card]'); await p.click('[data-l=moonlit]'); await p.click('[data-a=share]'); await p.waitForFunction(() => /Amounts are never on the picture/.test(document.body.innerText)); none(p);
});
